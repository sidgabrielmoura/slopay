"use client";

import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingConfirmation, LoadingIndicator, OperationFailure } from "@/components/ui/loading-indicator";
import { cn } from "@/lib/utils";
import type { usePushDevice } from "./use-push-device";

export function PushDeviceControls({ device, className }: {
  device: ReturnType<typeof usePushDevice>;
  className?: string;
}) {
  const { configured, browser, available, active, error, feedback, pending, checking, statusError, retry, run } = device;
  const instruction = !configured ? "Notificações no dispositivo indisponíveis."
    : checking ? "Consultando este dispositivo…"
      : browser === "install" ? "No iPhone ou iPad, adicione o Slopay à Tela de Início e abra pelo ícone para ativar."
        : browser === "unsupported" ? "Este navegador não oferece suporte às notificações."
          : statusError ? "Não foi possível consultar este dispositivo."
            : browser === "blocked" ? "Permita notificações para o Slopay nos ajustes do navegador ou do dispositivo."
              : !available ? "Notificações no dispositivo indisponíveis."
                : active && browser === "permitted" ? "Notificações ativas neste dispositivo." : "Receba avisos mesmo com o painel fechado.";
  const canActivate = available && (browser === "prompt" || !active && browser === "permitted");
  const canDeactivate = available && active;

  return (
    <div className={cn("space-y-2 border-t border-border pt-3", className)} aria-busy={Boolean(pending)}>
      <div role="status" className="flex items-center gap-2.5 text-sm text-muted-foreground">
        {active && browser === "permitted" ? <LoadingConfirmation size={20} animate={feedback === "activated"} />
          : <BellRing aria-hidden="true" className="size-4 shrink-0" />}
        <p className="text-pretty">{instruction}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canActivate && (
          <Button type="button" size="sm" className="h-11" disabled={Boolean(pending)} onClick={() => void run("activate")}>
            {pending === "activate" && <LoadingIndicator />}
            Ativar notificações
          </Button>
        )}
        {canDeactivate && (
          <Button type="button" size="sm" variant="outline" className="h-11" disabled={Boolean(pending)} onClick={() => void run("deactivate")}>
            {pending === "deactivate" && <LoadingIndicator />}
            Desativar neste dispositivo
          </Button>
        )}
        {active && browser === "permitted" && device.testAvailable && (
          <Button type="button" size="sm" variant="outline" className="h-11" disabled={Boolean(pending)} onClick={() => void run("test")}>
            {pending === "test" && <LoadingIndicator />}
            Enviar teste
          </Button>
        )}
        {statusError && <Button type="button" size="sm" variant="outline" className="h-11" onClick={() => void retry()}>Tentar novamente</Button>}
      </div>
      {error && <OperationFailure message={error} />}
      {feedback === "tested" && <p role="status" className="text-pretty text-xs text-muted-foreground">
        Teste solicitado. Minimize o Slopay para verificar a entrega em segundo plano.
      </p>}
    </div>
  );
}
