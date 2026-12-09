"use client";

import { useCallback, useRef } from "react";
import { ApiError } from "@/lib/api-client";
import {
  turnstileChallengeMessage, turnstileScriptUrl, turnstileSiteKey, type TurnstileAction,
} from "@/lib/turnstile";

type TurnstileOptions = {
  sitekey: string;
  action: TurnstileAction;
  appearance: "execute" | "interaction-only";
  execution: "execute";
  language: "pt-br";
  size: "compact" | "flexible";
  theme: "auto";
  retry: "never";
  "response-field": false;
  "refresh-expired": "never";
  "refresh-timeout": "never";
  callback: (token: string) => void;
  "error-callback": (code: string) => true;
  "expired-callback": () => void;
  "timeout-callback": () => void;
  "unsupported-callback": () => void;
};

type TurnstileApi = {
  render(element: HTMLElement, options: TurnstileOptions): string | undefined;
  execute(widgetId: string): void;
  remove(widgetId: string): void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    slopayTurnstileReady?: () => void;
  }
}

const scriptTimeoutMs = 10_000;
const challengeTimeoutMs = 120_000;
let loader: Promise<TurnstileApi> | null = null;

const unavailable = () => new ApiError(
  "Não foi possível carregar a verificação de segurança no navegador. Recarregue a página ou tente em outro navegador.",
  503, "TURNSTILE_WIDGET_UNAVAILABLE",
);
const rejected = () => new ApiError(turnstileChallengeMessage, 403, "TURNSTILE_REJECTED");

function loadTurnstile() {
  loader ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    const cleanUp = () => {
      window.clearTimeout(timeout);
      delete window.slopayTurnstileReady;
      script.onerror = null;
    };
    const fail = () => {
      cleanUp();
      loader = null;
      script.remove();
      reject(unavailable());
    };
    const timeout = window.setTimeout(fail, scriptTimeoutMs);
    window.slopayTurnstileReady = () => {
      if (!window.turnstile) {
        fail();
        return;
      }
      cleanUp();
      resolve(window.turnstile);
    };
    const nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce;
    if (nonce) script.nonce = nonce;
    script.src = turnstileScriptUrl + "?render=explicit&onload=slopayTurnstileReady";
    script.async = true;
    script.onerror = fail;
    document.head.append(script);
  });
  return loader;
}

async function executeChallenge(api: TurnstileApi, element: HTMLDivElement, sitekey: string,
  action: TurnstileAction, signal: AbortSignal) {
  signal.throwIfAborted();
  let id: string | undefined;
  let timeout: number | undefined;
  let onAbort: (() => void) | undefined;
  const remove = () => {
    if (!id) return;
    const widgetId = id;
    id = undefined;
    api.remove(widgetId);
  };
  try {
    const token = await new Promise<string>((resolve, reject) => {
      const fail = () => reject(rejected());
      onAbort = () => reject(signal.reason);
      signal.addEventListener("abort", onAbort, { once: true });
      timeout = window.setTimeout(fail, challengeTimeoutMs);
      try {
        id = api.render(element, {
          sitekey, action, appearance: action === "login" ? "execute" : "interaction-only",
          execution: "execute", language: "pt-br", theme: "auto",
          size: (element.parentElement?.clientWidth ?? 320) < 320 ? "compact" : "flexible",
          retry: "never", "response-field": false, "refresh-expired": "never", "refresh-timeout": "never",
          callback: resolve,
          "error-callback": (code) => {
            if (code === "200500") reject(unavailable());
            else fail();
            return true;
          },
          "expired-callback": fail,
          "timeout-callback": fail,
          "unsupported-callback": () => reject(unavailable()),
        });
        if (id) api.execute(id);
        else reject(unavailable());
      } catch {
        reject(unavailable());
      }
    });
    return { token, remove };
  } catch (error) {
    remove();
    throw error;
  } finally {
    window.clearTimeout(timeout);
    if (onAbort) signal.removeEventListener("abort", onAbort);
  }
}

/**
 * Starts a fresh challenge on submission and leaves enforcement to the backend.
 * The guard can still accept requests during an outage if the operator disables it.
 */
export function useTurnstile(action: TurnstileAction) {
  const container = useRef<HTMLDivElement | null>(null);
  const active = useRef<AbortController | null>(null);
  const attach = useCallback((element: HTMLDivElement | null) => {
    container.current = element;
    return () => {
      container.current = null;
      active.current?.abort();
    };
  }, []);

  const withToken = useCallback(async <T,>(submit: (token?: string) => Promise<T>): Promise<T> => {
    if (!turnstileSiteKey) return submit();
    const element = container.current;
    if (!element || active.current) throw unavailable();
    const attempt = new AbortController();
    active.current = attempt;
    let challenge: Awaited<ReturnType<typeof executeChallenge>> | undefined;
    let challengeError: ApiError | undefined;
    const removeWidget = () => challenge?.remove();
    attempt.signal.addEventListener("abort", removeWidget, { once: true });
    try {
      try {
        challenge = await executeChallenge(await loadTurnstile(), element, turnstileSiteKey, action, attempt.signal);
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        challengeError = error;
      }
      if (action !== "login") removeWidget();
      attempt.signal.throwIfAborted();
      return await submit(challenge?.token);
    } catch (error) {
      if (challengeError && error instanceof ApiError && error.code === "TURNSTILE_REQUIRED") throw challengeError;
      throw error;
    } finally {
      attempt.signal.removeEventListener("abort", removeWidget);
      removeWidget();
      active.current = null;
    }
  }, [action]);

  const widget = turnstileSiteKey ? <div ref={attach} className="flex min-w-0 justify-center empty:hidden" /> : null;
  return { widget, withToken };
}
