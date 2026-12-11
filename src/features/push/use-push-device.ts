"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { z } from "zod";
import { ApiError } from "@/lib/api-client";
import { browserPushDevice, firebaseMessaging, pushBrowserState, registerPushInstallation, showForegroundPush } from "./firebase-browser";
import { firebaseWebPush } from "./firebase-web-config";
import { merchantNotificationKey, pushKindSchema } from "./merchant-notification-contract";
import { pushDeviceResponse, pushTestResponse, type pushDeviceInput } from "./push-contract";

async function requestPush<T>(path: "device" | "test", input: object, output: z.ZodType<T>, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(12_000);
  const response = await fetch("/api/push/" + path, {
    method: "POST", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event("slopay:session-check"));
    const message = result && typeof result === "object" && "message" in result && typeof result.message === "string"
      ? result.message : "Não foi possível atualizar as notificações.";
    throw new ApiError(message, response.status);
  }
  return output.parse(result);
}

function manage(input: z.infer<typeof pushDeviceInput>, signal?: AbortSignal) {
  return requestPush("device", input, pushDeviceResponse, signal);
}

export function usePushDevice(accountId?: string, audience: "merchant" | "admin" = "merchant") {
  const queryClient = useQueryClient();
  const supportedProject = firebaseWebPush?.options.projectId;
  const deviceKey = ["push-device", accountId] as const;
  const [browser, setBrowser] = useState<ReturnType<typeof pushBrowserState> | "checking">("checking");
  const [pending, setPending] = useState<"activate" | "deactivate" | "test">();
  const [error, setError] = useState<string>();
  const [feedback, setFeedback] = useState<"activated" | "deactivated" | "tested">();

  useEffect(() => {
    if (!accountId || !supportedProject) return;
    const refresh = () => setBrowser(pushBrowserState());
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [accountId, supportedProject]);

  const status = useQuery({
    queryKey: deviceKey,
    enabled: Boolean(accountId && supportedProject && browser !== "checking" && browser !== "unsupported"),
    queryFn: ({ signal }) => manage({ action: "status", accountId: accountId!, deviceId: browserPushDevice() }, signal),
    staleTime: 30_000,
    retry: false,
  });
  const available = Boolean(supportedProject && status.data?.projectId === supportedProject);
  const active = available && status.data?.active === true;

  useEffect(() => {
    if (!active || browser !== "permitted" || !accountId || !supportedProject) return;
    const controller = new AbortController();
    const { signal } = controller;
    const unsubscribe: Array<() => void> = [];
    void (async () => {
      const deviceId = browserPushDevice();
      if (!deviceId) return;
      const { sdk, messaging, vapidKey } = await firebaseMessaging();
      if (signal.aborted) return;
      unsubscribe.push(sdk.onRegistered(messaging, installationId => {
        void manage({ action: "refresh", accountId, deviceId, projectId: supportedProject, installationId }, signal)
          .then(result => queryClient.setQueryData<z.infer<typeof pushDeviceResponse>>(["push-device", accountId], previous => ({ ...previous, ...result })))
          .catch(() => undefined);
      }));
      unsubscribe.push(sdk.onMessage(messaging, payload => {
        const { kind, eventKey } = payload.data ?? {};
        const { title, body } = payload.notification ?? {};
        if (!eventKey || !/^[a-f0-9]{64}$/.test(eventKey) || !title || !body || document.visibilityState !== "visible") return;
        if (kind === "ADMIN_ACTIVITY") {
          if (audience === "admin") {
            void queryClient.invalidateQueries({ queryKey: ["admin-notifications", accountId] }, { cancelRefetch: false });
          } else return;
        }
        if (kind === "ADMIN_ACTIVITY" || kind === "TEST") {
          void showForegroundPush(eventKey, title.slice(0, 100), body.slice(0, 240), kind === "ADMIN_ACTIVITY" ? "/admin" : "/")
            .catch(() => {
              if (kind === "TEST") setError("O navegador recebeu o teste, mas não conseguiu exibir a notificação no sistema.");
            });
          return;
        }
        const event = pushKindSchema.safeParse(kind);
        if (!event.success || audience === "admin") return;
        toast(title.slice(0, 100), { id: eventKey, description: body.slice(0, 240) });
        void queryClient.invalidateQueries({ queryKey: merchantNotificationKey(accountId) }, { cancelRefetch: false });
        if (event.data.startsWith("SPLIT_INVITE_")) {
          void queryClient.invalidateQueries({ queryKey: ["pix-split"] });
        }
        if (event.data.startsWith("OPENING_")) {
          void queryClient.invalidateQueries({ queryKey: ["account-opening-application", accountId] });
        }
      }));
      await sdk.register(messaging, { vapidKey });
    })().catch(() => undefined);
    return () => {
      controller.abort();
      unsubscribe.forEach(stop => stop());
    };
  }, [accountId, active, audience, browser, supportedProject, queryClient]);

  async function run(action: NonNullable<typeof pending>) {
    if (!accountId || !supportedProject || !available || pending ||
        (action === "test" && !status.data?.testAvailable)) return;
    setPending(action);
    setError(undefined);
    setFeedback(undefined);
    try {
      if (action === "activate") {
        const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
        setBrowser(pushBrowserState());
        if (permission !== "granted") {
          setError(permission === "denied" ? "Permita notificações para o SloPay nos ajustes do navegador."
            : "A autorização foi fechada. Tente ativar novamente.");
          return;
        }
        const deviceId = browserPushDevice(true)!;
        const installationId = await registerPushInstallation();
        const result = await manage({ action, accountId, deviceId, projectId: supportedProject, installationId });
        queryClient.setQueryData(deviceKey, { ...status.data, ...result });
        setFeedback("activated");
        return;
      }
      const deviceId = browserPushDevice();
      if (!deviceId) return;
      if (action === "test") {
        await requestPush("test", { accountId, deviceId }, pushTestResponse);
        setFeedback("tested");
        return;
      }
      const result = await manage({ action, accountId, deviceId });
      queryClient.setQueryData(deviceKey, { ...status.data, ...result });
      setFeedback("deactivated");
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message
        : action === "test" ? "Não foi possível solicitar o teste. Tente novamente."
          : "Não foi possível atualizar este dispositivo. Tente novamente.");
    } finally {
      setPending(undefined);
    }
  }

  return {
    configured: Boolean(supportedProject), browser, available, active, error, feedback, pending,
    loginAt: status.data?.loginAt,
    checking: browser === "checking" || status.isPending && status.fetchStatus === "fetching",
    statusError: status.isError, retry: status.refetch, testAvailable: status.data?.testAvailable === true, run,
  };
}
