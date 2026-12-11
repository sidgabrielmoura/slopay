"use client";

import { useId } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingIndicator, OperationFailure } from "@/components/ui/loading-indicator";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { usePushDevice } from "./use-push-device";

export function PushDeviceControls({ device, compact = false }: {
  device: ReturnType<typeof usePushDevice>;
  compact?: boolean;
}) {
  const { configured, browser, available, active, error, feedback, pending, checking, statusError, retry, run } = device;
  const switchId = useId();
  const descriptionId = useId();
  const enabled = active && browser === "permitted";
  const canToggle = available && ["prompt", "permitted"].includes(browser);
  const instruction = !configured ? "Indisponíveis no momento."
    : checking ? "Consultando…"
      : browser === "install" ? "No iPhone ou iPad, adicione o Slopay à Tela de Início e abra pelo ícone."
        : browser === "unsupported" ? "Este navegador não oferece suporte às notificações."
          : statusError ? "Não foi possível consultar este dispositivo."
            : browser === "blocked" ? "Libere as notificações nos ajustes do navegador."
              : !available ? "Indisponíveis no momento."
                : pending === "activate" ? "Ativando…" : pending === "deactivate" ? "Desativando…"
                  : enabled ? "Ativadas" : "Avisos mesmo com o painel fechado.";

  return (
    <div className={cn("border-t border-border", compact ? "shrink-0 bg-muted/30 px-4 py-2" : "pt-3")} aria-busy={Boolean(pending)}>
      <div className="flex items-center gap-2.5">
        <BellRing aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1 py-1">
          <label htmlFor={canToggle ? switchId : undefined} className="block text-sm font-medium">No dispositivo</label>
          <p id={descriptionId} role="status" className="text-pretty text-xs text-muted-foreground">{instruction}</p>
        </div>
        {enabled && device.testAvailable && (
          <Button type="button" size="sm" variant="ghost" className="h-11 shrink-0 px-2 text-xs text-muted-foreground" disabled={Boolean(pending)} onClick={() => void run("test")}>
            {pending === "test" && <LoadingIndicator />}
            Testar
          </Button>
        )}
        {statusError && <Button type="button" size="sm" variant="outline" className="h-11" onClick={() => void retry()}>Tentar novamente</Button>}
        {canToggle && <Switch id={switchId} aria-label="Notificações neste dispositivo" aria-describedby={descriptionId}
          checked={enabled} disabled={Boolean(pending)}
          onCheckedChange={checked => void run(checked ? "activate" : "deactivate")} />}
      </div>
      {error && <div className="mt-2"><OperationFailure message={error} /></div>}
      {feedback === "tested" && <p role="status" className="text-pretty pb-1 text-xs text-muted-foreground">
        Teste solicitado. Confira a central de notificações do computador.
      </p>}
    </div>
  );
}
