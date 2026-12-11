"use client";

import { useRef, useState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LoadingConfirmation, LoadingIndicator, OperationFailure } from "@/components/ui/loading-indicator";
import type { usePushDevice } from "./use-push-device";

type PushDevice = ReturnType<typeof usePushDevice>;

export function PushPermissionDialog({ accountId, device }: { accountId: string; device: PushDevice }) {
  const offered = ["prompt", "permitted", "install"].includes(device.browser) ||
    (device.browser === "blocked" && Boolean(device.error));
  if (!device.available || device.feedback === "deactivated" || !offered) return null;

  return <PermissionOffer key={device.loginAt} accountId={accountId} device={device} />;
}

function PermissionOffer({ accountId, device }: { accountId: string; device: PushDevice }) {
  const storageKey = `slopay:push-offer:${accountId}`;
  const login = device.loginAt ?? "current";
  const [dismissed, setDismissed] = useState(() => {
    try { return sessionStorage.getItem(storageKey) === login; }
    catch { return false; }
  });
  const skip = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const pending = device.pending === "activate";
  const complete = device.active && device.feedback === "activated";
  const install = device.browser === "install";
  const blocked = device.browser === "blocked";

  function dismiss() {
    if (pending) return;
    setDismissed(true);
    try { sessionStorage.setItem(storageKey, login); }
    catch { /* The current dialog still remembers the user's choice. */ }
  }

  return <Dialog open={!dismissed && (!device.active || complete)} onOpenChange={open => { if (!open) dismiss(); }}>
    <DialogContent className="w-[calc(100%-2rem)] max-w-md p-5 sm:p-6" aria-busy={pending}
      onOpenAutoFocus={event => {
        previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        event.preventDefault();
        skip.current?.focus();
      }}
      onCloseAutoFocus={event => {
        event.preventDefault();
        const target = previousFocus.current;
        if (target && target !== document.body && target.isConnected) target.focus({ preventScroll: true });
        else document.querySelector<HTMLElement>("[data-notification-trigger]")?.focus({ preventScroll: true });
      }}>
      <DialogHeader className="text-left">
        {complete ? <LoadingConfirmation size={40} animate /> : (
          <span className="mb-2 flex size-11 items-center justify-center rounded-lg bg-secondary text-foreground">
            <BellRing aria-hidden="true" className="size-5" />
          </span>
        )}
        <DialogTitle>{complete ? "Notificações ativadas" : "Receber notificações neste dispositivo?"}</DialogTitle>
        <DialogDescription className="text-pretty" aria-live="polite">
          {complete ? "Você pode desativar os avisos pelo sino de notificações."
            : install ? "Adicione o SloPay à Tela de Início e abra pelo ícone para poder ativar os avisos."
              : "Receba avisos do SloPay mesmo com o painel fechado, por até sete dias após seu último login neste dispositivo."}
        </DialogDescription>
      </DialogHeader>
      {device.error && <OperationFailure message={device.error} />}
      <DialogFooter className="gap-2 sm:space-x-0">
        <Button ref={skip} type="button" variant={complete ? "default" : "outline"} className="h-11" disabled={pending} onClick={dismiss}>
          {complete ? "Concluir" : install || blocked ? "Entendi" : "Agora não"}
        </Button>
        {!install && !blocked && !complete && (
          <Button type="button" className="h-11" disabled={pending} onClick={() => void device.run("activate")}>
            {pending && <LoadingIndicator />}
            {pending ? "Ativando…" : "Ativar notificações"}
          </Button>
        )}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
