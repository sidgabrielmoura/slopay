"use client";

import { useId, useState } from "react";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GlideSelect } from "@/components/ui/glide-select";
import { LoadingConfirmation, OperationFailure } from "@/components/ui/loading-indicator";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { formatMovementDateTime } from "@/lib/dates";
import { walletProviderLabels } from "@/lib/payment-providers";
import {
  applyWithdrawalSimulation, simulationRefusalReasons, withdrawalSimulationDraft, withdrawalSimulationOptions,
  type WithdrawalReviewItem, type WithdrawalSimulationDraft, type WithdrawalSimulationResult,
} from "../admin-withdrawal-review";

export type SimulatedItem = WithdrawalReviewItem & { simulation: NonNullable<WithdrawalReviewItem["simulation"]> };

const attemptStatus = { FAILED: "Falha confirmada", UNCERTAIN: "Em conciliação", PAID: "Pagamento confirmado" } as const;
const actionLabels = { REROUTE: "Reencaminhar saque", REFUSE: "Recusar saque", RECONCILE: "Conciliar tentativa" } as const;
const refusalLabels = {
  NO_SAFE_ROUTE: "Nenhuma carteira apta",
  DESTINATION_INVALID: "Destino inválido",
  CANCELLED_BY_REQUEST: "Cancelamento solicitado",
} as const;

function SimulationResult({ result }: { result: WithdrawalSimulationResult }) {
  const { outcome } = result;
  if (outcome === "FAILED") {
    return <OperationFailure message="A carteira confirmou a falha. O saque segue pendente e pode ser revisado novamente." />;
  }
  if (outcome === "UNCERTAIN") {
    return <p role="status" className="text-pretty text-sm">A tentativa ficou inconclusiva. A reserva continua ativa até a conciliação.</p>;
  }
  const message = outcome === "PAID" ? "Pagamento simulado confirmado."
    : outcome === "REFUSED" ? "Saque simulado recusado. A reserva foi liberada."
      : "A conciliação confirmou a falha. A reserva foi mantida para uma nova decisão.";
  return <><LoadingConfirmation size={48} animate /><p role="status" className="text-pretty text-sm">{message}</p></>;
}

export function ReviewSimulationDialog({ item, onClose, restoreFocus, onDecided }: {
  item: SimulatedItem; onClose: () => void; restoreFocus: () => void; onDecided: () => void;
}) {
  const actionId = useId();
  const choiceId = useId();
  const [step, setStep] = useState<WithdrawalSimulationDraft | null>(null);
  const [action, setAction] = useState(item.simulation.state === "UNCERTAIN" ? "RECONCILE"
    : item.simulation.candidates.length ? "REROUTE" : "REFUSE");
  const [choice, setChoice] = useState("");
  const draft = withdrawalSimulationDraft.safeParse({
    id: item.id, version: item.simulation.version, action,
    ...(action === "REROUTE" ? { provider: choice } : action === "REFUSE" ? { reason: choice } : {}),
  });
  const actionOptions = item.simulation.state === "UNCERTAIN"
    ? [{ value: "RECONCILE", label: actionLabels.RECONCILE }]
    : [
        ...item.simulation.candidates.length ? [{ value: "REROUTE", label: actionLabels.REROUTE }] : [],
        { value: "REFUSE", label: actionLabels.REFUSE },
      ];
  const selection = action === "REROUTE"
    ? item.simulation.candidates.map(({ code, wallet }) => ({ value: code, label: wallet }))
    : simulationRefusalReasons.options.map(value => ({ value, label: refusalLabels[value] }));
  if (step) {
    return (
      <IntegrationConfirmationDialog scope={JSON.stringify(step)} title={actionLabels[step.action]} completed="Decisão registrada"
        description="Confirme sua identidade para aplicar a decisão neste saque simulado."
        options={() => withdrawalSimulationOptions(step)} apply={proof => applyWithdrawalSimulation(step, proof)}
        onSuccess={onDecided} onClose={onClose} restoreFocus={restoreFocus} preventOutsideClose
        renderResult={result => <SimulationResult result={result} />}>
        <div className="grid gap-1 rounded-lg border border-border p-3 text-sm">
          <p className="font-medium">{item.company}</p>
          <p><PanelAmount cents={item.amountInCents} /> · Destino {item.destination}</p>
          {step.action === "REROUTE" && <p>Carteira de destino {item.simulation.candidates.find(route => route.code === step.provider)?.wallet}</p>}
          {step.action === "REFUSE" && <p>{refusalLabels[step.reason]}. A reserva simulada será liberada.</p>}
        </div>
      </IntegrationConfirmationDialog>
    );
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-y-auto sm:max-w-lg"
        onCloseAutoFocus={event => { event.preventDefault(); restoreFocus(); }}>
        <DialogHeader className="text-left">
          <DialogTitle>Revisar saque simulado</DialogTitle>
          <DialogDescription>{item.company} · <PanelAmount cents={item.amountInCents} /> · Destino {item.destination}</DialogDescription>
        </DialogHeader>
        <form className="grid min-w-0 gap-4" onSubmit={event => { event.preventDefault(); if (draft.success) setStep(draft.data); }}>
          {actionOptions.length > 1 && <div className="grid gap-2">
            <label htmlFor={actionId} className="text-sm font-medium">Decisão</label>
            <GlideSelect id={actionId} options={actionOptions} size="lg" value={action}
              onChange={value => { setAction(value); setChoice(""); }} />
          </div>}
          {action !== "RECONCILE" ? (
            <div className="grid gap-2">
              <label htmlFor={choiceId} className="text-sm font-medium">{action === "REROUTE" ? "Carteira de destino" : "Motivo da recusa"}</label>
              <GlideSelect id={choiceId} options={selection} size="lg" value={choice} onChange={setChoice} />
            </div>
          ) : <p className="text-pretty text-sm text-muted-foreground">A conciliação consulta o resultado da tentativa simulada. A reserva fica ativa durante a verificação.</p>}
          <Button type="submit" disabled={!draft.success} className="justify-self-end">Revisar decisão</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function WithdrawalSimulationHistory({ attempts }: Pick<SimulatedItem["simulation"], "attempts">) {
  return (
    <section className="min-w-0 space-y-2">
      <h3 className="text-sm font-semibold">Histórico de tentativas</h3>
      {attempts.length ? <ul className="divide-y divide-border rounded-lg border border-border">
        {attempts.map(attempt => <li key={attempt.version} className="px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-sm font-medium">{walletProviderLabels[attempt.provider as keyof typeof walletProviderLabels] ?? attempt.provider}</p>
            <Badge variant={attempt.outcome === "PAID" ? "success" : "warning"} className="whitespace-normal">
              {attempt.resolvedAt ? "Falha confirmada na conciliação" : attemptStatus[attempt.outcome]}
            </Badge>
          </div>
          <p className="mt-1 text-xs tabular-nums text-muted-foreground">
            <time dateTime={attempt.resolvedAt ?? attempt.createdAt}>{formatMovementDateTime(attempt.resolvedAt ?? attempt.createdAt)}</time>
          </p>
        </li>)}
      </ul> : <p className="text-sm text-muted-foreground">Nenhuma tentativa registrada.</p>}
    </section>
  );
}
