"use client";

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
import { accountWithdrawalLimitsKey, automaticLimitMax, automaticWithdrawalLimits, exceedsPlatformLimits,
  type CompanyLimitDraft } from "@/features/account/automatic-withdrawal-limits";
import { EffectiveLimit, PlatformCeilingHint, PlatformCeilingNote, effectiveLimit, platformCeilingError } from "@/features/account/components/platform-limits-note";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { ApiError } from "@/lib/api-client";
import { retryAdminRead } from "../admin-query";
import { CompanyReadError } from "./company-display";

export function AdminCompanyWithdrawalLimits({ adminId, companyId, ownerId, canEdit }: {
  adminId: string; companyId: string; ownerId: string; canEdit: boolean;
}) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const saved = useRef(false);
  const client = useQueryClient();
  const [draft, setDraft] = useState<CompanyLimitDraft | null>(null);
  const [review, setReview] = useState<{ next: CompanyLimitDraft; key: string } | null>(null);
  const queryKey = ["admin-company-withdrawal-limits", adminId, companyId];
  const query = useQuery({ queryKey, queryFn: ({ signal }) => automaticWithdrawalLimits.company(companyId, signal),
    staleTime: 15_000, retry: retryAdminRead });
  const view = query.isSuccess ? query.data : undefined;
  const limits = view?.limits;
  const ceiling = view?.platformLimits;
  const editable = canEdit && view?.canUpdate;
  const error = !draft ? null
    : limits?.id !== draft.currentId ? "Os limites vigentes mudaram. Cancele a edição e revise os novos valores."
    : draft.dailyCents < 100 || draft.perWithdrawalCents < 100 ? "Informe pelo menos R$ 1,00 para cada limite."
    : draft.perWithdrawalCents > draft.dailyCents ? "O limite por saque deve caber no limite diário."
    : exceedsPlatformLimits(draft, ceiling) ? platformCeilingError : null;
  const changed = draft && (draft.dailyCents !== limits?.dailyCents || draft.perWithdrawalCents !== limits?.perWithdrawalCents);

  function refresh() {
    void client.invalidateQueries({ queryKey });
    void client.invalidateQueries({ queryKey: ["admin-automatic-withdrawal-limits", adminId] });
    void client.invalidateQueries({ queryKey: accountWithdrawalLimitsKey(ownerId) });
    void client.invalidateQueries({ queryKey: ["admin-company-audit", adminId, companyId] });
    void client.invalidateQueries({ queryKey: ["admin-audit", adminId] });
  }

  return (
    <Card role="region" aria-labelledby={id} className="min-w-0">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted">
            <ArrowUpRight className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <h2 id={id} ref={heading} tabIndex={-1} className="text-balance text-lg font-semibold">Saque Pix automático</h2>
            <p className="text-pretty text-sm text-muted-foreground">Tetos por dia e por saque feito pela API.</p>
          </div>
        </div>
        {view && <div className="flex flex-wrap items-center gap-2">
          {view.environment === "sandbox" && <Badge variant="secondary">Sandbox</Badge>}
          <Badge variant="secondary">{view.limits.id ? "Limites personalizados" : "Limites padrão"}</Badge>
        </div>}
      </header>
      {query.isPending && <span role="status" className="sr-only">Carregando limites da empresa</span>}
      <SkeletonReveal flow revealed={!query.isPending} skeleton={
        <div className="grid grid-cols-2 gap-4 p-4 sm:p-5" aria-hidden="true">
          <Skeleton className="h-12 max-w-36 animate-none" /><Skeleton className="h-12 max-w-36 animate-none" />
        </div>
      }>
        {view ? (
          <>
            <dl className="grid grid-cols-2 gap-4 p-4 sm:p-5">
              <div><dt className="text-sm text-muted-foreground">Limite diário</dt>
                <EffectiveLimit limits={view.limits} ceiling={ceiling} field="dailyCents" className="mt-1 text-xl font-semibold tabular-nums" /></div>
              <div><dt className="text-sm text-muted-foreground">Limite por saque</dt>
                <EffectiveLimit limits={view.limits} ceiling={ceiling} field="perWithdrawalCents" className="mt-1 text-xl font-semibold tabular-nums" /></div>
            </dl>
            {ceiling && <PlatformCeilingNote ceiling={ceiling} className="-mt-2 px-4 pb-4 text-pretty text-sm tabular-nums text-muted-foreground sm:px-5" />}
            {view.pending && (
              <div className="space-y-1 border-t border-border px-4 py-3 sm:px-5">
                <p className="text-sm font-medium">Solicitação do titular em análise</p>
                <p className="text-pretty text-sm text-muted-foreground tabular-nums">
                  <PanelAmount cents={view.pending.dailyCents} /> por dia e <PanelAmount cents={view.pending.perWithdrawalCents} /> por saque.
                </p>
              </div>
            )}
            {editable && (draft ? (
              <form onSubmit={event => {
                event.preventDefault();
                if (!error && changed) setReview({ next: draft, key: crypto.randomUUID() });
              }} className="grid min-w-0 gap-4 border-t border-border p-4 sm:p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <label htmlFor={id + "-daily"} className="text-sm font-medium">Novo limite diário</label>
                    <CurrencyInput id={id + "-daily"} valueInCents={draft.dailyCents} maxInCents={ceiling?.dailyCents ?? automaticLimitMax} required autoFocus
                      aria-invalid={draft.dailyCents < 100 || undefined}
                      aria-describedby={[error && id + "-error", ceiling && id + "-ceiling"].filter(Boolean).join(" ") || undefined}
                      onValueChange={dailyCents => setDraft({ ...draft, dailyCents })} />
                  </div>
                  <div className="grid gap-1.5">
                    <label htmlFor={id + "-withdrawal"} className="text-sm font-medium">Novo limite por saque</label>
                    <CurrencyInput id={id + "-withdrawal"} valueInCents={draft.perWithdrawalCents} maxInCents={ceiling?.perWithdrawalCents ?? automaticLimitMax} required
                      aria-invalid={draft.perWithdrawalCents < 100 || draft.perWithdrawalCents > draft.dailyCents || undefined}
                      aria-describedby={[error && id + "-error", ceiling && id + "-ceiling"].filter(Boolean).join(" ") || undefined}
                      onValueChange={perWithdrawalCents => setDraft({ ...draft, perWithdrawalCents })} />
                  </div>
                </div>
                {ceiling && <PlatformCeilingHint id={id + "-ceiling"} ceiling={ceiling} />}
                {error && <p id={id + "-error"} role="status" className="text-sm text-destructive">{error}</p>}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button type="button" variant="ghost" className="h-11" onClick={() => { setDraft(null); heading.current?.focus(); }}>Cancelar</Button>
                  <Button ref={reviewButton} type="submit" className="h-11" disabled={Boolean(error) || !changed}>Revisar alteração</Button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4 sm:p-5">
                <p className="text-pretty text-sm text-muted-foreground">Alterações feitas aqui passam a valer após a confirmação.</p>
                <Button type="button" variant="outline" className="h-11"
                  onClick={() => setDraft({ dailyCents: effectiveLimit(view.limits, ceiling, "dailyCents").cents,
                    perWithdrawalCents: effectiveLimit(view.limits, ceiling, "perWithdrawalCents").cents, currentId: view.limits.id })}>Alterar limites</Button>
              </div>
            ))}
          </>
        ) : query.isError && <CompanyReadError title="Limites de saque indisponíveis" retry={() => void query.refetch()} />}
      </SkeletonReveal>
      {review && <IntegrationConfirmationDialog scope={review.key} title="Confirmar novos limites"
        description="Confira os valores e confirme sua identidade para aplicar os novos limites à empresa."
        completed="Limites atualizados" options={() => automaticWithdrawalLimits.companyOptions(companyId, review.next, review.key)}
        apply={async proof => {
          try {
            return await automaticWithdrawalLimits.saveCompany(companyId, review.next, proof, review.key);
          } catch (failure) {
            if (failure instanceof ApiError && failure.status === 409) void client.invalidateQueries({ queryKey });
            throw failure;
          }
        }}
        onSuccess={() => { saved.current = true; }}
        restoreFocus={() => (saved.current ? heading.current : reviewButton.current)?.focus()}
        onClose={() => {
          setReview(null);
          if (saved.current) { saved.current = false; setDraft(null); refresh(); }
        }} preventOutsideClose>
        <dl className="grid grid-cols-2 gap-4 rounded-lg border border-border bg-background p-4 text-sm">
          <div><dt className="text-muted-foreground">Novo limite diário</dt>
            <dd className="mt-1 font-semibold tabular-nums"><PanelAmount cents={review.next.dailyCents} /></dd></div>
          <div><dt className="text-muted-foreground">Novo limite por saque</dt>
            <dd className="mt-1 font-semibold tabular-nums"><PanelAmount cents={review.next.perWithdrawalCents} /></dd></div>
        </dl>
      </IntegrationConfirmationDialog>}
    </Card>
  );
}
