"use client";

import { useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { Button } from "@/components/ui/button";
import { GlideSelect } from "@/components/ui/glide-select";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { parseWalletProvider, walletProviderLabels } from "@/lib/payment-providers";
import { adminPixDispatchReview, dispatchReviewDraft, type DispatchReviewDraft } from "../admin-pix-dispatch-review";
import { retryAdminRead } from "../admin-query";
import { useAdminAccess } from "./admin-access-provider";

export function AdminPixDispatchReview({ operationId, onDecided }: { operationId: string; onDecided: () => void }) {
  const { can } = useAdminAccess();
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<DispatchReviewDraft["action"]>();
  const [walletId, setWalletId] = useState<string>();
  const [reason, setReason] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [draft, setDraft] = useState<DispatchReviewDraft>();
  const trigger = useRef<HTMLButtonElement>(null);
  const saved = useRef(false);
  const id = useId();
  const permitted = can("admin.approvals.dispatch");
  const result = useQuery({ queryKey: ["admin-pix-dispatch-review", operationId], enabled: open && permitted,
    queryFn: ({ signal }) => adminPixDispatchReview.choices(operationId, signal), retry: retryAdminRead });
  const choices = result.data;
  const wallet = choices?.wallets.find(item => item.id === walletId);
  const input = dispatchReviewDraft.safeParse({ action, walletId: action === "REROUTE" ? wallet?.id : undefined, reason });
  const cancel = draft?.action === "CANCEL";
  const reasonLength = reason.trim().length;
  const formError = !action ? "Escolha uma decisão."
    : action === "REROUTE" && !wallet ? "Escolha a nova carteira."
    : reasonLength < 8 ? "Escreva uma justificativa com pelo menos 8 caracteres."
    : !input.success ? "Revise a justificativa: use até 200 caracteres, sem quebras de linha." : null;
  if (!permitted) return null;

  return <section className="grid gap-3" aria-label="Revisão antes do envio">
    <Button ref={trigger} type="button" variant="outline" className="h-11 justify-self-start" aria-expanded={open}
      aria-controls={open ? `${id}-form` : undefined} onClick={() => setOpen(!open)}>Resolver antes do envio</Button>
    {open && <div id={`${id}-form`}>
      {result.isPending ? <Skeleton className="h-28" /> : result.isError ? <div className="grid gap-2 text-sm">
        <p role="alert" className="text-pretty text-muted-foreground">{result.error.message}</p>
        <Button variant="outline" className="h-11 justify-self-start" onClick={() => void result.refetch()}>Atualizar operação</Button>
      </div> : choices && <form className="grid gap-4 rounded-lg border border-border p-3" onSubmit={event => {
        event.preventDefault();
        setAttempted(true);
        if (!formError && input.success) setDraft(input.data);
      }}>
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-action`} className="text-sm font-medium">Decisão</label>
          <GlideSelect id={`${id}-action`} aria-label="Decisão" size="lg" value={action}
            options={[...(choices.wallets.length ? [{ value: "REROUTE", label: "Reencaminhar para outra carteira" }] : []),
              { value: "CANCEL", label: "Cancelar operação" }]}
            onChange={value => setAction(value === "REROUTE" ? "REROUTE" : "CANCEL")} />
          {!choices.wallets.length && <p className="text-pretty text-xs text-muted-foreground">
            Nenhuma carteira elegível para reencaminhar agora. O cancelamento continua disponível.
          </p>}
        </div>
        {action === "REROUTE" && <div className="grid gap-1.5">
          <label htmlFor={`${id}-wallet`} className="text-sm font-medium">Nova carteira</label>
          <GlideSelect id={`${id}-wallet`} aria-label="Nova carteira" size="lg" value={walletId} onChange={setWalletId}
            options={choices.wallets.map(item => {
              const provider = parseWalletProvider(item.providerCode);
              return { value: item.id, label: provider ? `${item.name} · ${walletProviderLabels[provider]}` : item.name };
            })} />
        </div>}
        <label className="grid gap-1.5 text-sm font-medium" htmlFor={`${id}-reason`}>Justificativa
          <Input id={`${id}-reason`} value={reason} onChange={event => setReason(event.target.value)} maxLength={200} required
            aria-invalid={attempted && reasonLength < 8 || undefined} aria-describedby={`${id}-reason-help${attempted && formError ? ` ${id}-error` : ""}`} />
          <span id={`${id}-reason-help`} className="text-xs font-normal tabular-nums text-muted-foreground">De 8 a 200 caracteres · {reasonLength}/200</span>
        </label>
        {attempted && formError && <p id={`${id}-error`} role="alert" className="text-pretty text-sm text-destructive">{formError}</p>}
        <Button className="h-11 justify-self-start" type="submit">Revisar decisão</Button>
      </form>}
    </div>}
    {draft && choices && <IntegrationConfirmationDialog scope={operationId}
      title={cancel ? "Cancelar operação Pix" : "Reencaminhar operação Pix"}
      description={cancel ? choices.kind === "WITHDRAWAL" ? "A decisão encerra o saque e libera a reserva." : "A cobrança será encerrada antes da emissão do QR Code."
        : "O sistema vai processar a operação pela carteira escolhida com a tarifa já cotada."}
      confirmationLabel={cancel ? "Confirmar cancelamento" : "Confirmar reencaminhamento"}
      completed={cancel ? "Operação cancelada" : "Operação reencaminhada"} preventOutsideClose
      options={() => adminPixDispatchReview.options(operationId, draft)} apply={proof => adminPixDispatchReview.decide(operationId, draft, proof)}
      restoreFocus={() => trigger.current?.focus()} onSuccess={() => { saved.current = true; }} onClose={() => {
        setDraft(undefined);
        if (saved.current) { saved.current = false; setOpen(false); onDecided(); }
      }}>
      <dl className="grid gap-3 rounded-lg border border-border p-3 text-sm tabular-nums">
        <div className="flex justify-between gap-3"><dt>Valor da operação</dt><dd><PanelAmount cents={choices.amountInCents} /></dd></div>
        <div className="flex justify-between gap-3"><dt>Tarifa cotada</dt><dd><PanelAmount cents={choices.tariffInCents} /></dd></div>
        {!cancel && wallet && <div className="grid gap-1"><dt>Nova carteira</dt><dd className="wrap-anywhere">{wallet.name}</dd></div>}
        <div className="grid gap-1"><dt>Justificativa</dt><dd className="wrap-anywhere text-muted-foreground">{draft.reason}</dd></div>
      </dl>
    </IntegrationConfirmationDialog>}
  </section>;
}
