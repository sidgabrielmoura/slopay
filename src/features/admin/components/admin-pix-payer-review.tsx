"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { BrazilianInput } from "@/components/ui/brazilian-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { isValidCPF } from "@/lib/validators";
import type { AdminCharge } from "../admin-pix-charges";
import { adminPixPayerReview, pixPayerReviewDraft, type PixPayerReviewDraft } from "../admin-pix-payer-review";
import { useAdminAccess } from "./admin-access-provider";

export function AdminPixPayerReview({ charge, canSubmit, onRecorded }: {
  charge: AdminCharge; canSubmit: boolean; onRecorded: () => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const { can } = useAdminAccess();
  const [open, setOpen] = useState(false);
  const [cpf, setCpf] = useState("");
  const [endToEndId, setEndToEndId] = useState("");
  const [checkedReceipt, setCheckedReceipt] = useState(false);
  const [draft, setDraft] = useState<PixPayerReviewDraft | null>(null);
  const saved = useRef(false);
  const [recordedLocally, setRecordedLocally] = useState(false);
  const cpfDigits = cpf.replace(/\D/g, "");
  const input = pixPayerReviewDraft.safeParse({ payerCpf: cpfDigits, endToEndId: endToEndId.trim(), checkedReceipt });
  const invalidCpf = cpfDigits.length === 11 && !isValidCPF(cpfDigits);
  const available = canSubmit && charge.payerReviewAvailable && can("admin.movements.payerreview");
  const recorded = recordedLocally || charge.payerReview === "RECORDED";

  function review(event: FormEvent) {
    event.preventDefault();
    if (available && input.success) setDraft(input.data);
  }

  function reset() {
    setOpen(false);
    setCpf("");
    setEndToEndId("");
    setCheckedReceipt(false);
  }

  let message = "Ainda não foi possível confirmar o CPF do pagador pelo provedor.";
  if (charge.payerReview === "MISMATCH") message = "O documento confirmado pelo provedor é diferente do CPF da cobrança.";
  else if (charge.payerReview === "WAIVED") message = "Verificação de CPF dispensada. Aguarde a conciliação do Pix com o provedor.";
  else if (recorded) message = charge.status === "REVIEW"
    ? "Conferência registrada. Aguarde a conciliação do Pix."
    : "Conferência manual registrada na trilha de auditoria.";

  return (
    <section className="grid min-w-0 gap-3" aria-labelledby={id + "-title"}>
      <div className="space-y-1">
        <h3 id={id + "-title"} className="text-sm font-semibold">Verificação do pagador</h3>
        <p className="text-pretty text-sm text-muted-foreground">{message}</p>
      </div>
      {available && (
        <div>
          <Button ref={trigger} type="button" variant="outline" size="sm" className="h-11"
            aria-expanded={open} aria-controls={open ? id + "-form" : undefined}
            onClick={() => open ? reset() : setOpen(true)}>
            {recorded ? "Revisar dados do comprovante" : "Confirmar CPF manualmente"}
          </Button>
          {open && (
            <form id={id + "-form"} onSubmit={review} className="mt-3 grid gap-4 rounded-lg border border-border p-3">
              <div className="grid gap-1.5">
                <label htmlFor={id + "-cpf"} className="text-sm font-medium">CPF do pagador no comprovante</label>
                <BrazilianInput id={id + "-cpf"} mask="CPF" value={cpf} onChange={event => setCpf(event.target.value)}
                  autoComplete="off" required aria-invalid={invalidCpf}
                  aria-describedby={invalidCpf ? id + "-cpf-error" : id + "-help"} />
                {invalidCpf && <p id={id + "-cpf-error"} className="text-xs text-destructive">Confira os dígitos do CPF.</p>}
              </div>
              <div className="grid gap-1.5">
                <label htmlFor={id + "-e2e"} className="text-sm font-medium">Identificador Pix (End-to-End)</label>
                <Input id={id + "-e2e"} value={endToEndId} onChange={event => setEndToEndId(event.target.value)} required
                  maxLength={32} pattern="E[A-Za-z0-9]{31}" autoComplete="off" spellCheck={false}
                  aria-describedby={id + "-help"} className="font-mono" />
              </div>
              <p id={id + "-help"} className="text-pretty text-xs text-muted-foreground">
                Use o comprovante oficial, com CPF completo. O identificador Pix tem 32 caracteres e começa com E.
              </p>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                <Checkbox required checked={checkedReceipt} onChange={event => setCheckedReceipt(event.target.checked)} />
                Conferi o pagamento e o valor no comprovante oficial.
              </label>
              <Button type="submit" disabled={!input.success || draft !== null} className="h-11 justify-self-start">Revisar confirmação</Button>
            </form>
          )}
        </div>
      )}
      {draft && <IntegrationConfirmationDialog scope={charge.id} title="Confirmar CPF do pagador"
        description="Confirme sua identidade para registrar a conferência deste Pix."
        completed="Conferência registrada" confirmationLabel="Confirmar CPF" preventOutsideClose
        options={() => adminPixPayerReview.options(charge.id, draft)} apply={proof => adminPixPayerReview.save(charge.id, draft, proof)}
        onSuccess={() => { saved.current = true; setRecordedLocally(true); }}
        restoreFocus={() => trigger.current?.focus()}
        onClose={() => {
          setDraft(null);
          if (saved.current) { saved.current = false; reset(); onRecorded(); }
        }}
        resultContent={<p className="text-sm text-muted-foreground">O Slopay ainda precisa conciliar o Pix com o provedor.</p>}>
        <dl className="grid gap-3 rounded-lg border border-border p-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Valor da cobrança</dt>
            <dd className="font-medium tabular-nums"><PanelAmount cents={charge.amountInCents} /></dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">CPF do comprovante</dt>
            <dd className="font-medium tabular-nums">•••.•••.•••-{draft.payerCpf.slice(-2)}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground">Identificador Pix</dt>
            <dd className="wrap-anywhere font-mono text-xs">{draft.endToEndId}</dd>
          </div>
        </dl>
      </IntegrationConfirmationDialog>}
    </section>
  );
}
