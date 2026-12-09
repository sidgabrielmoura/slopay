"use client";

import { useId, useRef, useState } from "react";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { MAX_PIX_AMOUNT_IN_CENTS } from "@/features/pix-receive/pix-receipt";
import { adminPixCostReview, pixCostReviewDraft, type PixCostReviewDraft } from "../admin-pix-cost-review";
import { useAdminAccess } from "./admin-access-provider";

export function AdminPixCostReview({ operationId, tariffInCents, costInCents, canSubmit, onRecorded }: {
  operationId: string; tariffInCents: number; costInCents?: number | null; canSubmit: boolean; onRecorded: () => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const { can } = useAdminAccess();
  const [cost, setCost] = useState(costInCents ?? 0);
  const [reason, setReason] = useState("");
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState<PixCostReviewDraft | null>(null);
  const input = pixCostReviewDraft.safeParse({ costInCents: costInCents ?? cost, reason });

  return <section aria-labelledby={`${id}-title`} className="grid gap-3">
    <h3 id={`${id}-title`} className="text-balance text-sm font-semibold">Conciliação do custo</h3>
    <p className="text-pretty text-sm text-muted-foreground">{saved
      ? "Conferência registrada. Aguarde a próxima conciliação."
      : "Confira o valor cobrado no extrato do provedor antes de prosseguir."}</p>
    {canSubmit && !saved && can("admin.movements.costreview") && <>
      <Button ref={trigger} type="button" variant="outline" className="h-11 justify-self-start" aria-expanded={open}
        aria-controls={open ? `${id}-form` : undefined} onClick={() => setOpen(!open)}>Conferir custo</Button>
      {open && <form id={`${id}-form`} className="grid gap-4 rounded-lg border border-border p-3" onSubmit={event => {
        event.preventDefault();
        if (input.success) setDraft(input.data);
      }}>
        <label className="grid gap-1.5 text-sm font-medium" htmlFor={`${id}-value`}>Custo confirmado
          <CurrencyInput id={`${id}-value`} valueInCents={costInCents ?? cost} onValueChange={setCost}
            maxInCents={MAX_PIX_AMOUNT_IN_CENTS} disabled={costInCents != null} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium" htmlFor={`${id}-reason`}>Justificativa
          <Input id={`${id}-reason`} value={reason} onChange={event => setReason(event.target.value)}
            minLength={8} maxLength={200} required />
        </label>
        <Button type="submit" disabled={!input.success} className="h-11 justify-self-start">Revisar conferência</Button>
      </form>}
    </>}
    {draft && <IntegrationConfirmationDialog scope={operationId} title="Registrar custo do provedor"
      description="A conferência libera a conciliação pelo valor já combinado com a empresa."
      completed="Conferência registrada" confirmationLabel="Registrar custo" preventOutsideClose
      options={() => adminPixCostReview.options(operationId, draft)} apply={proof => adminPixCostReview.save(operationId, draft, proof)}
      restoreFocus={() => trigger.current?.focus()} onSuccess={() => setSaved(true)} onClose={() => {
        setDraft(null);
        if (saved) { setOpen(false); onRecorded(); }
      }}>
      <dl className="grid gap-3 rounded-lg border border-border p-3 text-sm tabular-nums">
        <div className="flex justify-between gap-3"><dt>Tarifa do Slopay</dt><dd><PanelAmount cents={tariffInCents} /></dd></div>
        <div className="flex justify-between gap-3"><dt>Custo confirmado</dt><dd><PanelAmount cents={draft.costInCents} /></dd></div>
        <div className="flex justify-between gap-3 font-medium"><dt>Margem</dt><dd><PanelAmount cents={tariffInCents - draft.costInCents} /></dd></div>
        <div className="grid gap-1"><dt>Justificativa</dt><dd className="wrap-anywhere text-muted-foreground">{draft.reason}</dd></div>
      </dl>
    </IntegrationConfirmationDialog>}
  </section>;
}
