"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonReveal } from "@/components/ui/skeleton-reveal";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { formatDateTime } from "@/lib/dates";
import { accountWithdrawalLimitsKey, automaticLimitMax, automaticWithdrawalLimits, exceedsPlatformLimits,
  type LimitDraft, type WithdrawalLimitState } from "../automatic-withdrawal-limits";
import { EffectiveLimit, PlatformCeilingHint, PlatformCeilingNote, effectiveLimit, platformCeilingError } from "./platform-limits-note";

export function AutomaticWithdrawalLimitCard({ merchantId, readOnly = false }: { merchantId: string; readOnly?: boolean }) {
  const title = useId();
  const client = useQueryClient();
  const queryKey = accountWithdrawalLimitsKey(merchantId);
  const result = useQuery({ queryKey, queryFn: ({ signal }) => automaticWithdrawalLimits.read(signal), retry: false });

  return (
    <Card className="min-w-0" aria-labelledby={title}>
      <header className="flex items-start gap-3 border-b border-border px-4 py-4 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary"><ArrowUpRight className="size-5" aria-hidden="true" /></span>
        <div className="min-w-0 space-y-1">
          <h2 id={title} className="text-balance text-lg font-semibold">Saque Pix automático</h2>
          <p className="text-pretty text-sm text-muted-foreground">Saques pela API para qualquer chave Pix válida. Acima dos limites, o titular autoriza cada saque.</p>
        </div>
      </header>
      {result.isPending && <span role="status" className="sr-only">Carregando limites de saque automático</span>}
      <SkeletonReveal flow revealed={!result.isPending} skeleton={
        <div className="grid grid-cols-2 gap-4 px-4 py-5 sm:px-5" aria-hidden="true">
          <div className="grid gap-3"><Skeleton className="h-3 w-24 animate-none" /><Skeleton className="h-6 w-28 animate-none" /></div>
          <div className="grid gap-3"><Skeleton className="h-3 w-24 animate-none" /><Skeleton className="h-6 w-28 animate-none" /></div>
        </div>
      }>
        {result.data ? <LimitSettings key={JSON.stringify([result.data.limits, readOnly])} view={result.data} readOnly={readOnly}
          refresh={() => void client.invalidateQueries({ queryKey })} /> : result.isError && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm sm:px-5">
            <p>Consulta dos limites indisponível.</p>
            <Button type="button" variant="outline" className="h-11" disabled={result.isFetching} onClick={() => void result.refetch()}>Tentar novamente</Button>
          </div>
        )}
      </SkeletonReveal>
    </Card>
  );
}

function LimitSettings({ view, refresh, readOnly }: { view: WithdrawalLimitState; refresh: () => void; readOnly: boolean }) {
  const id = useId();
  const section = useRef<HTMLHeadingElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const saved = useRef(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<LimitDraft>(view.limits);
  const [review, setReview] = useState<{ draft: LimitDraft; key: string } | null>(null);
  const { limits, pending, lastDecision, usedCents, automaticAvailable, environment, platformLimits: ceiling } = view;
  const exceedsDaily = draft.perWithdrawalCents > draft.dailyCents;
  const belowMinimum = draft.dailyCents < 100 || draft.perWithdrawalCents < 100;
  const error = belowMinimum ? "Informe pelo menos R$ 1,00 em cada limite."
    : exceedsDaily ? "O limite por saque deve caber no limite diário."
    : exceedsPlatformLimits(draft, ceiling) ? platformCeilingError : null;
  const same = draft.dailyCents === limits.dailyCents && draft.perWithdrawalCents === limits.perWithdrawalCents;

  return (
    <>
      <div className="space-y-3 px-4 py-5 sm:px-5">
        <h3 ref={section} tabIndex={-1} className="sr-only">Limites vigentes</h3>
        <dl className="grid grid-cols-2 gap-4">
          <div><dt className="text-sm text-muted-foreground">Limite diário</dt>
            <EffectiveLimit limits={limits} ceiling={ceiling} field="dailyCents" className="mt-1 text-lg font-semibold tabular-nums" /></div>
          <div><dt className="text-sm text-muted-foreground">Limite por saque</dt>
            <EffectiveLimit limits={limits} ceiling={ceiling} field="perWithdrawalCents" className="mt-1 text-lg font-semibold tabular-nums" /></div>
        </dl>
        {ceiling && <PlatformCeilingNote ceiling={ceiling} />}
        <p className="text-pretty text-sm text-muted-foreground">
          {automaticAvailable && <>Usado hoje <span className="font-medium tabular-nums text-foreground"><PanelAmount cents={usedCents} /></span>. </>}
          O limite inclui a tarifa prevista e renova à meia-noite de Brasília.
        </p>
      </div>

      {pending ? (
        <div className="grid gap-2 border-t border-border px-4 py-4 sm:px-5" role="status">
          <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold">Alteração de limites</h3><Badge variant="info">Em análise</Badge></div>
          <p className="text-pretty text-sm tabular-nums text-muted-foreground">
            Solicitado <PanelAmount cents={pending.dailyCents} /> por dia e <PanelAmount cents={pending.perWithdrawalCents} /> por saque.
          </p>
        </div>
      ) : editing && !readOnly ? (
        <form onSubmit={event => { event.preventDefault(); if (!error && !same) setReview({ draft, key: crypto.randomUUID() }); }}
          className="grid gap-4 border-t border-border px-4 py-4 sm:px-5">
          <h3 className="text-sm font-semibold">Solicitar novos limites</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5"><label htmlFor={`${id}-daily`} className="text-sm font-medium">Novo limite diário</label>
              <CurrencyInput id={`${id}-daily`} valueInCents={draft.dailyCents} maxInCents={ceiling?.dailyCents ?? automaticLimitMax} required autoFocus
                aria-invalid={draft.dailyCents < 100 || undefined} aria-describedby={[error && `${id}-error`, ceiling && `${id}-ceiling`].filter(Boolean).join(" ") || undefined}
                onValueChange={dailyCents => setDraft(current => ({ ...current, dailyCents }))} /></div>
            <div className="grid gap-1.5"><label htmlFor={`${id}-withdrawal`} className="text-sm font-medium">Novo limite por saque</label>
              <CurrencyInput id={`${id}-withdrawal`} valueInCents={draft.perWithdrawalCents} maxInCents={ceiling?.perWithdrawalCents ?? automaticLimitMax} required
                aria-invalid={exceedsDaily || draft.perWithdrawalCents < 100 || undefined} aria-describedby={[error && `${id}-error`, ceiling && `${id}-ceiling`].filter(Boolean).join(" ") || undefined}
                onValueChange={perWithdrawalCents => setDraft(current => ({ ...current, perWithdrawalCents }))} /></div>
          </div>
          {ceiling && <PlatformCeilingHint id={`${id}-ceiling`} ceiling={ceiling} />}
          {error && <p id={`${id}-error`} role="status" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="ghost" className="h-11" onClick={() => { setEditing(false); section.current?.focus(); }}>Cancelar</Button>
            <Button ref={reviewButton} type="submit" className="h-11" disabled={Boolean(error) || same}>Revisar solicitação</Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-4 sm:px-5">
          <p className="text-pretty text-sm text-muted-foreground">
            {lastDecision?.decidedAt ? <>Última solicitação {lastDecision.status === "APPROVED" ? "aprovada" : "recusada"} em{" "}
              <time dateTime={lastDecision.decidedAt}>{formatDateTime(lastDecision.decidedAt, "short")}</time>.</> :
              readOnly ? "O titular pode solicitar a alteração dos limites." : "Alterações precisam de aprovação do Superadmin."}
          </p>
          {!readOnly && <Button type="button" variant="outline" className="h-11" onClick={() => {
            setDraft({ dailyCents: effectiveLimit(limits, ceiling, "dailyCents").cents,
              perWithdrawalCents: effectiveLimit(limits, ceiling, "perWithdrawalCents").cents });
            setEditing(true);
          }}>Solicitar alteração</Button>}
        </div>
      )}

      <div className="space-y-2 border-t border-border px-4 py-4 text-sm sm:px-5">
        {automaticAvailable ? (
            <p className="text-pretty text-muted-foreground">{environment === "sandbox" ? "Use uma carteira com validação de saques habilitada e cadastre os" : "Cadastre os"}{" "}
              <Link href="/integracoes/seguranca" className="font-medium text-foreground underline underline-offset-4">IPs autorizados</Link>. Emita uma{" "}
              <Link href="/integracoes/chaves-api" className="font-medium text-foreground underline underline-offset-4">chave de API</Link> com vencimento e permissão de saque automático.</p>
          ) : <p className="text-pretty text-sm text-muted-foreground">O envio automático está desativado neste ambiente. Os saques pela API seguem para autorização.</p>}
      </div>

      {review && <IntegrationConfirmationDialog scope={review.key} title="Confirmar solicitação de limites"
        description="Confirme sua identidade para enviar a alteração para análise." completed="Solicitação enviada"
        options={() => automaticWithdrawalLimits.options(review.draft, review.key)} apply={proof => automaticWithdrawalLimits.submit(review.draft, proof, review.key)}
        onSuccess={() => { saved.current = true; }} onClose={() => {
          setReview(null);
          if (saved.current) { saved.current = false; setEditing(false); refresh(); }
        }} restoreFocus={() => saved.current ? section.current?.focus() : reviewButton.current?.focus()} preventOutsideClose
        resultContent={<p className="text-sm text-muted-foreground">Os limites vigentes continuam valendo enquanto a solicitação está em análise.</p>}>
        <dl className="grid grid-cols-2 gap-4 rounded-lg border border-border bg-background p-4 text-sm">
          <div><dt className="text-muted-foreground">Novo limite diário</dt><dd className="mt-1 font-semibold tabular-nums"><PanelAmount cents={review.draft.dailyCents} /></dd></div>
          <div><dt className="text-muted-foreground">Novo limite por saque</dt><dd className="mt-1 font-semibold tabular-nums"><PanelAmount cents={review.draft.perWithdrawalCents} /></dd></div>
        </dl>
      </IntegrationConfirmationDialog>}
    </>
  );
}
