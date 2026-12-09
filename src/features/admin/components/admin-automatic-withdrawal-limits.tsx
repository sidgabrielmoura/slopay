"use client";

import { useId, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ClipboardList } from "lucide-react";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { TablePagination } from "@/components/shared/table-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonReveal } from "@/components/ui/skeleton-reveal";
import { automaticWithdrawalLimits, exceedsPlatformLimits, type LimitDecision, type LimitQueueItem } from "@/features/account/automatic-withdrawal-limits";
import { PlatformCeilingNote } from "@/features/account/components/platform-limits-note";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { ApiError } from "@/lib/api-client";
import { formatDateTime } from "@/lib/dates";
import { retryAdminRead } from "../admin-query";

const rowLayout = "grid min-w-0 gap-x-5 gap-y-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-center";

export function AdminAutomaticWithdrawalLimits({ adminId }: { adminId: string }) {
  const title = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const changed = useRef(false);
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [choice, setChoice] = useState<{ item: LimitQueueItem; decision: LimitDecision } | null>(null);
  const queryKey = ["admin-automatic-withdrawal-limits", adminId];
  const result = useQuery({ queryKey: [...queryKey, page], queryFn: ({ signal }) => automaticWithdrawalLimits.queue(page, signal),
    placeholderData: keepPreviousData, retry: retryAdminRead });
  const denied = result.error instanceof ApiError && [401, 403].includes(result.error.status);
  const data = denied ? undefined : result.data;
  const loading = result.isPending;
  const approval = choice?.decision === "APPROVED";
  const ceiling = data?.platformLimits;

  return (
    <Card role="region" className="min-w-0" aria-labelledby={title}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
        <div className="space-y-1">
          <h2 id={title} ref={heading} tabIndex={-1} className="text-balance text-lg font-semibold">Solicitações de limite</h2>
          <p className="text-pretty text-sm text-muted-foreground">Compare os limites de saque automático vigentes com os valores pedidos pelas empresas.</p>
          {ceiling && <PlatformCeilingNote ceiling={ceiling} />}
        </div>
        {data && data.pagination.total > 0 && (
          <Badge variant="secondary" className="tabular-nums">{data.pagination.total} em análise</Badge>
        )}
      </header>
      {loading && <span role="status" className="sr-only">Carregando solicitações de limite</span>}
      <SkeletonReveal flow revealed={!loading} skeleton={
        <div className="divide-y divide-border" aria-hidden="true">{[0, 1, 2].map(row => <div key={row} className={rowLayout}>
          <Skeleton className="h-4 w-4/5 animate-none" /><Skeleton className="h-4 w-4/5 animate-none" />
          <Skeleton className="h-4 w-4/5 animate-none" /><Skeleton className="h-11 w-24 animate-none" />
        </div>)}</div>
      }>
        {data?.items.length ? (
          <>
            <div aria-hidden="true" className={`${rowLayout} hidden border-b border-border bg-muted/30 text-sm text-muted-foreground lg:grid`}>
              <span>Empresa</span><span>Limite diário</span><span>Limite por saque</span><span className="w-24 text-right">Ações</span>
            </div>
            <ul className="divide-y divide-border" aria-label="Solicitações de limites" aria-busy={result.isPlaceholderData}>
              {data.items.map(item => {
                const aboveCeiling = exceedsPlatformLimits(item, ceiling);
                return <li key={item.id} className={`${rowLayout} grid-cols-2`}>
                <div className="col-span-2 min-w-0 lg:col-span-1">
                  <h3 className="wrap-anywhere text-sm font-semibold">{item.companyName}</h3>
                  <time className="mt-1 block text-xs tabular-nums text-muted-foreground" dateTime={item.createdAt}>{formatDateTime(item.createdAt, "short")}</time>
                  {aboveCeiling && <Badge variant="warning" className="mt-2 max-w-full whitespace-normal">Acima do teto geral — só pode ser recusado</Badge>}
                </div>
                <LimitComparison label="Limite diário" current={item.current.dailyCents} requested={item.dailyCents} />
                <LimitComparison label="Limite por saque" current={item.current.perWithdrawalCents} requested={item.perWithdrawalCents} />
                <div className="col-span-2 justify-self-end lg:col-span-1">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" variant="outline" className="h-11" disabled={result.isPlaceholderData}
                        aria-label={`Revisar solicitação de ${item.companyName}`} onFocus={event => { trigger.current = event.currentTarget; }}>
                        Revisar <ChevronDown aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem disabled={aboveCeiling} onSelect={() => setChoice({ item, decision: "APPROVED" })}>Aprovar novos limites</DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive" onSelect={() => setChoice({ item, decision: "REJECTED" })}>Recusar solicitação</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>;
              })}
            </ul>
            <TablePagination {...data.pagination} busy={result.isPlaceholderData} label="Paginação das solicitações de limite" onPageChange={setPage} />
          </>
        ) : data ? (
          <div className="grid justify-items-center gap-2 px-4 py-7 text-center sm:px-5">
            <span className="grid size-10 place-items-center rounded-lg bg-muted"><ClipboardList className="size-5" aria-hidden="true" /></span>
            <p className="font-medium">Nenhuma solicitação pendente</p>
            <p className="text-pretty text-sm text-muted-foreground">Os pedidos de alteração enviados pelas empresas aparecem aqui.</p>
          </div>
        ) : result.isError && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm sm:px-5">
            <p>Consulta das solicitações indisponível.</p>
            <Button type="button" variant="outline" className="h-11" disabled={result.isFetching} onClick={() => void result.refetch()}>Tentar novamente</Button>
          </div>
        )}
      </SkeletonReveal>
      {choice && <IntegrationConfirmationDialog scope={`${choice.item.id}:${choice.decision}`}
        title={approval ? "Aprovar novos limites" : "Recusar solicitação"}
        description={approval ? "Os valores solicitados passam a valer após a confirmação." : "Os limites vigentes continuarão valendo para a empresa."}
        completed={approval ? "Limites aprovados" : "Solicitação recusada"}
        options={() => automaticWithdrawalLimits.decisionOptions(choice.item.id, choice.decision)}
        apply={proof => automaticWithdrawalLimits.decide(choice.item.id, choice.decision, proof)}
        onSuccess={() => { changed.current = true; }} restoreFocus={() => changed.current ? heading.current?.focus() : trigger.current?.focus()}
        onClose={() => {
          setChoice(null);
          if (changed.current) {
            changed.current = false;
            void client.invalidateQueries({ queryKey });
            void client.invalidateQueries({ queryKey: ["admin-company-withdrawal-limits", adminId] });
          }
        }}
        preventOutsideClose>
        <div className="space-y-3 rounded-lg border border-border bg-background p-4">
          <p className="wrap-anywhere text-sm font-semibold">{choice.item.companyName}</p>
          <div className="grid grid-cols-2 gap-4">
            <LimitComparison label="Limite diário" current={choice.item.current.dailyCents} requested={choice.item.dailyCents} showLabel />
            <LimitComparison label="Limite por saque" current={choice.item.current.perWithdrawalCents} requested={choice.item.perWithdrawalCents} showLabel />
          </div>
        </div>
      </IntegrationConfirmationDialog>}
    </Card>
  );
}

function LimitComparison({ label, current, requested, showLabel }: { label: string; current: number; requested: number; showLabel?: boolean }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className={showLabel ? "text-sm font-medium" : "text-sm font-medium lg:sr-only"}>{label}</p>
      <dl aria-label={label} className="space-y-0.5 text-sm tabular-nums">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <dt className="text-xs text-muted-foreground">Vigente</dt>
          <dd className="text-muted-foreground"><PanelAmount cents={current} /></dd>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <dt className="text-xs text-muted-foreground">Solicitado</dt>
          <dd className="font-semibold"><PanelAmount cents={requested} /></dd>
        </div>
      </dl>
    </div>
  );
}
