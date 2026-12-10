"use client";

import { useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { Button } from "@/components/ui/button";
import { GlideSelect } from "@/components/ui/glide-select";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { formatMovementDateTime } from "@/lib/dates";
import { parseWalletProvider, walletProviderLabels } from "@/lib/payment-providers";
import { formatCNPJ } from "@/lib/validators";
import {
  adminPixDispatchReview, dispatchReviewDraft, dispatchReviewReasons, type DispatchReviewChoices, type DispatchReviewDraft,
} from "../admin-pix-dispatch-review";
import { retryAdminRead } from "../admin-query";
import { useAdminAccess } from "./admin-access-provider";
import { CompanyField } from "./company-display";
import { CopyableAddress } from "./copyable-address";

type Action = DispatchReviewDraft["action"];
type ManualPayout = NonNullable<DispatchReviewChoices["manualPayout"]>;
const keyLabels: Record<string, string> = { CPF: "CPF", CNPJ: "CNPJ", EMAIL: "E-mail", PHONE: "Telefone", EVP: "Chave aleatória" };

const confirmations: Record<Action, { title: string; description: string; label: string; completed: string }> = {
  REROUTE: { title: "Reencaminhar operação Pix", description: "O sistema vai processar a operação pela carteira escolhida com a tarifa já cotada.",
    label: "Confirmar reencaminhamento", completed: "Operação reencaminhada" },
  CANCEL: { title: "Cancelar operação Pix", description: "A cobrança será encerrada antes da emissão do QR Code.",
    label: "Confirmar cancelamento", completed: "Operação cancelada" },
  RETRY: { title: "Liberar envio do saque", description: "O saque volta a ser enviado pela mesma carteira, com a autorização já registrada.",
    label: "Confirmar liberação", completed: "Envio liberado" },
  MANUAL_PAID: { title: "Marcar saque como pago", description: "Confirme somente depois de concluir o Pix pela conta da Slopay. O cliente verá o saque como concluído.",
    label: "Confirmar pagamento", completed: "Saque marcado como pago" },
};
const withdrawalCancel = { title: "Recusar saque", description: "A decisão encerra o saque e libera a reserva.",
  label: "Confirmar recusa", completed: "Saque recusado" };

function actionsFor(choices: DispatchReviewChoices) {
  const withdrawal = choices.kind === "WITHDRAWAL";
  return [
    ...(withdrawal && choices.retryAvailable ? [{ value: "RETRY" as const, label: "Liberar envio" }] : []),
    ...(choices.wallets.length ? [{ value: "REROUTE" as const, label: "Reencaminhar" }] : []),
    ...(withdrawal && choices.manualPayout ? [{ value: "MANUAL_PAID" as const, label: "Pagar manualmente" }] : []),
    { value: "CANCEL" as const, label: withdrawal ? "Recusar" : "Cancelar operação" },
  ];
}

function requesterLabel({ requester }: ManualPayout) {
  const name = requester.name ?? (requester.kind === "API_KEY" ? "Chave de API" : "Usuário");
  const label = requester.kind === "API_KEY" ? `Chave de API · ${name}` : name;
  return requester.email ? `${label} · ${requester.email}` : label;
}

function ManualPayoutDetails({ id, payout }: { id: string; payout: ManualPayout }) {
  return <dl className="grid min-w-0 gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
    <div className="grid min-w-0 gap-1.5">
      <dt className="text-sm text-muted-foreground">Chave Pix de destino</dt>
      <dd><CopyableAddress id={`${id}-key`} value={payout.pixKey} copiedMessage="Chave Pix copiada." compact /></dd>
    </div>
    <CompanyField label="Tipo de chave">{keyLabels[payout.pixKeyType] ?? payout.pixKeyType}</CompanyField>
    <CompanyField label="Valor a pagar"><span className="tabular-nums"><PanelAmount cents={payout.amountInCents} /></span></CompanyField>
    <CompanyField label="Empresa">
      <span className="wrap-anywhere">{payout.company.name}</span>
      {payout.company.legalName && payout.company.legalName !== payout.company.name &&
        <span className="block wrap-anywhere text-muted-foreground">{payout.company.legalName}</span>}
      {payout.company.cnpj && <span className="block tabular-nums text-muted-foreground">{formatCNPJ(payout.company.cnpj)}</span>}
    </CompanyField>
    <CompanyField label="Solicitante"><span className="wrap-anywhere">{requesterLabel(payout)}</span></CompanyField>
    <CompanyField label="Solicitado em"><span className="tabular-nums">{formatMovementDateTime(payout.requestedAt)}</span></CompanyField>
  </dl>;
}

export function AdminPixDispatchReview({ operationId, onDecided }: { operationId: string; onDecided: () => void }) {
  const { can } = useAdminAccess();
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<Action>();
  const [walletId, setWalletId] = useState<string>();
  const [endToEnd, setEndToEnd] = useState("");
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
  const withdrawal = choices?.kind === "WITHDRAWAL";
  const manualPayout = withdrawal ? choices?.manualPayout ?? undefined : undefined;
  const actions = choices ? actionsFor(choices) : [];
  const chosen = actions.some(item => item.value === action) ? action : undefined;
  const wallet = choices?.wallets.find(item => item.id === walletId);
  const endToEndId = endToEnd.trim();
  const input = dispatchReviewDraft.safeParse({ action: chosen, reason,
    walletId: chosen === "REROUTE" ? wallet?.id : undefined,
    endToEndId: chosen === "MANUAL_PAID" && endToEndId ? endToEndId : undefined });
  const endToEndInvalid = chosen === "MANUAL_PAID" && Boolean(endToEndId) && !/^E[0-9A-Za-z]{31}$/.test(endToEndId);
  const reasonLength = reason.trim().length;
  const formError = !chosen ? "Escolha uma decisão."
    : chosen === "REROUTE" && !wallet ? "Escolha a nova carteira."
    : endToEndInvalid ? "Confira o End-to-End: ele começa com E e tem 32 caracteres, só letras e números."
    : reasonLength < 8 ? "Escreva uma justificativa com pelo menos 8 caracteres."
    : !input.success ? "Revise a justificativa: use até 200 caracteres, sem quebras de linha." : null;
  if (!permitted) return null;
  const confirmation = draft && (draft.action === "CANCEL" && withdrawal ? withdrawalCancel : confirmations[draft.action]);
  const reasonText = choices?.reason ? dispatchReviewReasons[choices.reason] : undefined;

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
        {reasonText && <p className="text-pretty text-sm"><span className="font-medium">Motivo da retenção:</span> {reasonText}</p>}
        <div role="group" aria-labelledby={`${id}-action`} className="grid gap-1.5">
          <span id={`${id}-action`} className="text-sm font-medium">Decisão</span>
          <div className="flex flex-wrap gap-2">
            {actions.map(item => <Button key={item.value} type="button" className="h-11" aria-pressed={chosen === item.value}
              variant={chosen === item.value ? "default" : "outline"} onClick={() => setAction(item.value)}>{item.label}</Button>)}
          </div>
          {!choices.wallets.length && !withdrawal && <p className="text-pretty text-xs text-muted-foreground">
            Nenhuma carteira elegível para reencaminhar agora. O cancelamento continua disponível.
          </p>}
          {withdrawal && !choices.retryAvailable && <p className="text-pretty text-xs text-muted-foreground">
            A autorização do saque não permite liberar o envio pela mesma carteira.
          </p>}
        </div>
        {chosen === "REROUTE" && <div className="grid gap-1.5">
          <label htmlFor={`${id}-wallet`} className="text-sm font-medium">Nova carteira</label>
          <GlideSelect id={`${id}-wallet`} aria-label="Nova carteira" size="lg" value={walletId} onChange={setWalletId}
            options={choices.wallets.map(item => {
              const provider = parseWalletProvider(item.providerCode);
              return { value: item.id, label: provider ? `${item.name} · ${walletProviderLabels[provider]}` : item.name };
            })} />
        </div>}
        {chosen === "MANUAL_PAID" && manualPayout && <>
          <ManualPayoutDetails id={id} payout={manualPayout} />
          <label className="grid gap-1.5 text-sm font-medium" htmlFor={`${id}-e2e`}>End-to-End (opcional)
            <Input id={`${id}-e2e`} value={endToEnd} onChange={event => setEndToEnd(event.target.value)} maxLength={32}
              autoComplete="off" spellCheck={false} className="h-11 font-mono"
              aria-invalid={attempted && endToEndInvalid || undefined} aria-describedby={`${id}-e2e-help`} />
            <span id={`${id}-e2e-help`} className="text-xs font-normal text-muted-foreground">Identificador do Pix pago pela conta da Slopay.</span>
          </label>
        </>}
        <label className="grid gap-1.5 text-sm font-medium" htmlFor={`${id}-reason`}>Justificativa
          <Input id={`${id}-reason`} value={reason} onChange={event => setReason(event.target.value)} maxLength={200} required
            aria-invalid={attempted && reasonLength < 8 || undefined} aria-describedby={`${id}-reason-help${attempted && formError ? ` ${id}-error` : ""}`} />
          <span id={`${id}-reason-help`} className="text-xs font-normal tabular-nums text-muted-foreground">De 8 a 200 caracteres · {reasonLength}/200</span>
        </label>
        {attempted && formError && <p id={`${id}-error`} role="alert" className="text-pretty text-sm text-destructive">{formError}</p>}
        <Button className="h-11 justify-self-start" type="submit">{chosen === "MANUAL_PAID" ? "Marcar como pago" : "Revisar decisão"}</Button>
      </form>}
    </div>}
    {draft && choices && confirmation && <IntegrationConfirmationDialog scope={operationId}
      title={confirmation.title} description={confirmation.description}
      confirmationLabel={confirmation.label} completed={confirmation.completed} preventOutsideClose
      options={() => adminPixDispatchReview.options(operationId, draft)} apply={proof => adminPixDispatchReview.decide(operationId, draft, proof)}
      restoreFocus={() => trigger.current?.focus()} onSuccess={() => { saved.current = true; }} onClose={() => {
        setDraft(undefined);
        if (saved.current) { saved.current = false; setOpen(false); onDecided(); }
      }}>
      <dl className="grid gap-3 rounded-lg border border-border p-3 text-sm tabular-nums">
        <div className="flex justify-between gap-3"><dt>Valor da operação</dt><dd><PanelAmount cents={choices.amountInCents} /></dd></div>
        {choices.tariffInCents !== null && <div className="flex justify-between gap-3"><dt>Tarifa cotada</dt>
          <dd><PanelAmount cents={choices.tariffInCents} /></dd></div>}
        {draft.action === "REROUTE" && wallet && <div className="grid gap-1"><dt>Nova carteira</dt><dd className="wrap-anywhere">{wallet.name}</dd></div>}
        {draft.action === "MANUAL_PAID" && manualPayout && <div className="grid gap-1"><dt>Chave Pix de destino</dt>
          <dd className="wrap-anywhere">{manualPayout.pixKey}</dd></div>}
        {draft.action === "MANUAL_PAID" && <div className="grid gap-1"><dt>End-to-End</dt>
          <dd className="wrap-anywhere font-mono">{draft.endToEndId ?? "Não informado"}</dd></div>}
        <div className="grid gap-1"><dt>Justificativa</dt><dd className="wrap-anywhere text-muted-foreground">{draft.reason}</dd></div>
      </dl>
    </IntegrationConfirmationDialog>}
  </section>;
}
