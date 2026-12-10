"use client";

import { useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { FilterInput, FilterSelect, FilterSheet, applySearchFilters } from "@/components/shared/filter-sheet";
import { TablePagination } from "@/components/shared/table-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonReveal } from "@/components/ui/skeleton-reveal";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ApiError } from "@/lib/api-client";
import { formatMovementDateTime } from "@/lib/dates";
import { walletProviderCodes, walletProviderLabels } from "@/lib/payment-providers";
import { adminApprovalSearch } from "../admin-withdrawal-approvals";
import { pixTransactionsPath } from "../admin-pix-transactions";
import { retryAdminRead } from "../admin-query";
import {
  listWithdrawalReview, withdrawalReviewHref, withdrawalReviewQuery, withdrawalReviewQueryFrom,
  withdrawalReviewReasonFilter, withdrawalReviewReasonLabels, type WithdrawalReviewItem, type WithdrawalReviewQuery,
} from "../admin-withdrawal-review";
import { CompanyField } from "./company-display";
import { AdminPixDispatchReview } from "./admin-pix-dispatch-review";
import { ReviewSimulationDialog, WithdrawalSimulationHistory, type SimulatedItem } from "./admin-withdrawal-review-simulation";

const defaults = withdrawalReviewQuery.parse({});
const providers = [{ value: "ALL", label: "Todos os provedores" },
  ...walletProviderCodes.map(value => ({ value, label: walletProviderLabels[value] }))];
const reasons = withdrawalReviewReasonFilter.options.map(value => ({
  value, label: value === "ALL" ? "Todos os motivos" : withdrawalReviewReasonLabels[value],
}));

type ReviewDialog = { kind: "details"; item: WithdrawalReviewItem } | { kind: "review"; item: SimulatedItem };
type OpenReviewDetails = (item: WithdrawalReviewItem, trigger: HTMLButtonElement) => void;

const customerStatuses = { PENDING: "Pendente", COMPLETED: "Concluído", REJECTED: "Recusado" } as const;

function withdrawalTitle(item: WithdrawalReviewItem) {
  return item.simulation ? item.company.replace(/^Simulação · /, "") : item.company;
}

function ReviewStatus({ item }: { item: WithdrawalReviewItem }) {
  const state = item.simulation?.state;
  const lastAttempt = item.simulation?.attempts[0];
  if (state === "PAID") return <Badge variant="success">Concluído</Badge>;
  if (state === "REFUSED") return <Badge variant="secondary">Recusado</Badge>;

  const failed = state === "READY" && (lastAttempt?.outcome === "FAILED" || lastAttempt?.resolvedAt);
  return (
    <Badge variant="warning" className="max-w-full whitespace-normal">
      {failed ? "Falha no provedor" : withdrawalReviewReasonLabels[item.reason]}
    </Badge>
  );
}

function ReviewValue({ item }: { item: WithdrawalReviewItem }) {
  return (
    <div className="space-y-0.5 text-right tabular-nums">
      <p className="whitespace-nowrap font-semibold"><PanelAmount cents={item.amountInCents} /></p>
      {item.reservedInCents > 0 && (
        <p className="text-xs text-muted-foreground"><PanelAmount cents={item.reservedInCents} /> reservados</p>
      )}
    </div>
  );
}

function ReviewDetailsButton({ item, open }: {
  item: WithdrawalReviewItem; open: OpenReviewDetails;
}) {
  return (
    <Button type="button" variant="ghost" size="sm" className="min-h-11 gap-1 text-muted-foreground xl:size-11 xl:p-0"
      aria-label={"Detalhes de " + withdrawalTitle(item)} aria-haspopup="dialog" title="Detalhes do saque"
      onClick={event => open(item, event.currentTarget)}>
      <span className="xl:hidden">Detalhes</span>
      <ChevronRight aria-hidden="true" className="size-4" />
    </Button>
  );
}

function ReviewRows({ items, open }: {
  items: WithdrawalReviewItem[]; open: OpenReviewDetails;
}) {
  return (
    <>
      <div className="hidden min-w-0 xl:block">
        <Table aria-labelledby="withdrawal-review-queue" className="table-fixed">
          <colgroup>
            <col /><col className="w-[15%]" /><col className="w-[21%]" />
            <col className="w-[13%]" /><col className="w-[15%]" /><col className="w-16" />
          </colgroup>
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col" className="h-10 pl-5 tracking-normal">Saque</TableHead>
              <TableHead scope="col" className="h-10 tracking-normal">Provedor</TableHead>
              <TableHead scope="col" className="h-10 tracking-normal">Situação</TableHead>
              <TableHead scope="col" className="h-10 tracking-normal">Criado em</TableHead>
              <TableHead scope="col" className="h-10 text-right tracking-normal">Valor</TableHead>
              <TableHead scope="col" className="h-10"><span className="sr-only">Detalhes</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map(item => (
              <TableRow key={item.id}>
                <TableCell className="py-3 pl-5">
                  <p className="truncate font-medium" title={withdrawalTitle(item)}>{withdrawalTitle(item)}</p>
                </TableCell>
                <TableCell className="py-3">
                  <p className="truncate" title={item.providerName}>{item.providerName}</p>
                  {!item.simulation && item.wallet !== item.providerName && (
                    <p className="mt-0.5 truncate text-xs text-muted-foreground" title={item.wallet}>{item.wallet}</p>
                  )}
                </TableCell>
                <TableCell className="py-3"><ReviewStatus item={item} /></TableCell>
                <TableCell className="py-3">
                  <time dateTime={item.createdAt} title={formatMovementDateTime(item.createdAt)}
                    className="text-xs tabular-nums text-muted-foreground">{formatMovementDateTime(item.createdAt)}</time>
                </TableCell>
                <TableCell className="py-3"><ReviewValue item={item} /></TableCell>
                <TableCell className="px-1.5 py-2 text-right"><ReviewDetailsButton item={item} open={open} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul aria-labelledby="withdrawal-review-queue" className="min-w-0 divide-y divide-border xl:hidden">
        {items.map(item => (
          <li key={item.id} className="grid min-w-0 gap-2 px-4 py-3 sm:px-5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <div className="min-w-0 space-y-0.5">
                <p className="wrap-anywhere text-sm font-medium">{withdrawalTitle(item)}</p>
                <p className="break-words text-xs text-muted-foreground">{item.providerName}</p>
              </div>
              <ReviewValue item={item} />
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <ReviewStatus item={item} />
                <time dateTime={item.createdAt} className="text-xs tabular-nums text-muted-foreground">
                  {formatMovementDateTime(item.createdAt)}
                </time>
              </div>
              <ReviewDetailsButton item={item} open={open} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function ReviewDetailsDialog({ item, canReview, onReview, onClose, onDecided, restoreFocus }: {
  item: WithdrawalReviewItem; canReview: boolean; onReview: (item: SimulatedItem) => void;
  onClose: () => void; onDecided: () => void; restoreFocus: () => void;
}) {
  const advancing = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const simulation = item.simulation;
  const actionable = canReview && simulation && (simulation.state === "READY" || simulation.state === "UNCERTAIN");
  const movement = new URLSearchParams({ period: "ALL", detail: item.batchId ? "BATCH" : "WITHDRAW", transaction: item.id });
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] gap-5 overflow-y-auto sm:max-w-lg"
        onOpenAutoFocus={event => { event.preventDefault(); title.current?.focus(); }}
        onCloseAutoFocus={event => { event.preventDefault(); if (!advancing.current) restoreFocus(); }}>
        <DialogHeader className="min-w-0 pr-5 text-left">
          <DialogTitle ref={title} tabIndex={-1} className="wrap-anywhere text-balance">{withdrawalTitle(item)}</DialogTitle>
          <DialogDescription>{simulation ? "Detalhes do saque simulado" : "Detalhes do saque em revisão"}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-3">
          <ReviewStatus item={item} />
          {simulation && <p className="text-xs text-muted-foreground">Status para o cliente · {customerStatuses[simulation.customerStatus]}</p>}
        </div>
        {simulation?.state === "BANK_APPROVAL" && (
          <p className="text-pretty text-sm text-muted-foreground">Reenvio e recusa bloqueados enquanto a tentativa puder ser aprovada no banco.</p>
        )}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <CompanyField label="Valor do saque" className="tabular-nums"><PanelAmount cents={item.amountInCents} /></CompanyField>
          <CompanyField label="Saldo reservado" className="tabular-nums"><PanelAmount cents={item.reservedInCents} /></CompanyField>
          <CompanyField label="Provedor">{item.providerName}</CompanyField>
          <CompanyField label="Carteira">{item.wallet}</CompanyField>
          <CompanyField label="Criado em" className="tabular-nums"><time dateTime={item.createdAt}>{formatMovementDateTime(item.createdAt)}</time></CompanyField>
          <CompanyField label="Atualizado em" className="tabular-nums"><time dateTime={item.updatedAt}>{formatMovementDateTime(item.updatedAt)}</time></CompanyField>
          {item.destination && <CompanyField label="Destino">{item.destination}</CompanyField>}
          {item.batchId && <CompanyField label="Lote" className="col-span-2"><span className="font-mono text-xs">{item.batchId}</span></CompanyField>}
          <CompanyField label="Identificador" className="col-span-2"><span className="font-mono text-xs">{item.id}</span></CompanyField>
        </dl>
        {simulation && <WithdrawalSimulationHistory attempts={simulation.attempts} />}
        {!simulation && item.preDispatchReview && <AdminPixDispatchReview operationId={item.id} onDecided={onDecided} />}
        {(!simulation || actionable) && (
          <DialogFooter className="border-t border-border pt-4">
            {actionable ? (
              <Button type="button" className="min-h-11" onClick={() => {
                advancing.current = true;
                onReview({ ...item, simulation });
              }}>
                {simulation.state === "UNCERTAIN" ? "Conciliar tentativa" : "Revisar saque"}
              </Button>
            ) : (
              <Button asChild variant="outline" className="min-h-11">
                <Link href={pixTransactionsPath + "?" + movement} prefetch={false}>Ver movimentação</Link>
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function AdminWithdrawalReviewQueue({ accountId }: { accountId: string }) {
  const [dialog, setDialog] = useState<ReviewDialog | null>(null);
  const dialogTrigger = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const query = withdrawalReviewQueryFrom(useSearchParams());
  const filterKey = withdrawalReviewHref({ ...query, page: 1 });
  const result = useQuery({
    queryKey: ["admin-withdrawal-review", accountId, filterKey, query.page],
    queryFn: ({ signal }) => listWithdrawalReview(query, signal),
    placeholderData: (previous, request) =>
      request?.queryKey[1] === accountId && request.queryKey[2] === filterKey ? previous : undefined,
    staleTime: 15_000, refetchInterval: 30_000, retry: retryAdminRead,
  });
  const denied = result.error instanceof ApiError && [401, 403].includes(result.error.status);
  const data = denied ? undefined : result.data;
  const filtered = Boolean(query.search || query.provider || query.reason !== "ALL");

  function navigate(next: WithdrawalReviewQuery) {
    window.history.replaceState(null, "", withdrawalReviewHref(next));
  }

  function openDetails(item: WithdrawalReviewItem, trigger: HTMLButtonElement) {
    dialogTrigger.current = trigger;
    setDialog({ kind: "details", item });
  }

  function restoreFocus() {
    const trigger = dialogTrigger.current;
    if (trigger?.isConnected && trigger.getClientRects().length) trigger.focus();
    else heading.current?.focus();
  }

  return (
    <Card className="min-w-0" aria-labelledby="withdrawal-review-queue">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border px-4 py-4 sm:px-5">
        <div className="min-w-0 space-y-1">
          <h2 id="withdrawal-review-queue" ref={heading} tabIndex={-1} className="text-balance text-lg font-semibold">Saques em revisão</h2>
          <p className="text-pretty text-sm text-muted-foreground">{data?.environment === "sandbox"
            ? "Casos simulados, dos mais antigos aos mais recentes."
            : "Saques com saldo reservado, dos mais antigos aos mais recentes."}</p>
        </div>
        {data && (
          <FilterSheet value={query} defaults={defaults} active={filtered}
            onApply={draft => applySearchFilters(draft, adminApprovalSearch, navigate)}>
            {(draft, setDraft) => <>
              <FilterInput label="Buscar saque" placeholder="Empresa, carteira ou ID" maxLength={120} value={draft.search}
                onChange={event => setDraft({ ...draft, search: event.target.value })} />
              <FilterSelect label="Provedor" options={providers} value={draft.provider || "ALL"}
                onChange={provider => setDraft({ ...draft, provider: provider === "ALL" ? "" : provider })} />
              <FilterSelect label="Motivo da revisão" options={reasons} value={draft.reason}
                onChange={reason => setDraft({ ...draft, reason: withdrawalReviewReasonFilter.parse(reason) })} />
            </>}
          </FilterSheet>
        )}
      </header>
      {result.isLoading && <p role="status" className="sr-only">Carregando saques em revisão</p>}
      <SkeletonReveal flow revealed={!result.isLoading} skeleton={
        <div className="divide-y divide-border">{[1, 2, 3].map(row => (
          <div key={row} className="flex min-h-24 items-center justify-between gap-3 px-4 sm:px-5 xl:min-h-14">
            <Skeleton className="h-4 w-2/5 animate-none xl:w-1/5" />
            <Skeleton className="hidden h-4 w-1/5 animate-none xl:block" />
            <Skeleton className="h-4 w-1/5 animate-none xl:w-1/6" />
          </div>
        ))}</div>
      }>
        {result.isError && (
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-5 text-center">
            <p role="status" className="text-pretty text-sm text-muted-foreground">Não foi possível atualizar a fila de revisão.</p>
            <Button type="button" variant="outline" size="sm" className="min-h-11"
              onClick={() => void result.refetch()}>Tentar novamente</Button>
          </div>
        )}
        {data?.items.length ? (
          <>
            <ReviewRows items={data.items} open={openDetails} />
            <TablePagination {...data.pagination} label="Paginação de saques em revisão"
              busy={result.isPlaceholderData} onPageChange={page => navigate({ ...query, page })} />
          </>
        ) : data && !result.isError && (
          <div className="grid min-h-44 content-center justify-items-center gap-3 px-5 py-6 text-center">
            <h3 className="text-base font-semibold">{data.environment === "sandbox" && !filtered ? "Nenhum caso simulado cadastrado" : "Nenhum saque encontrado"}</h3>
            {filtered && (
              <Button type="button" variant="outline" onClick={() => navigate(defaults)}>Limpar filtros</Button>
            )}
          </div>
        )}
      </SkeletonReveal>
      {dialog?.kind === "details" && <ReviewDetailsDialog item={dialog.item}
        canReview={data?.environment === "sandbox" && data.canReview === true}
        onDecided={() => { setDialog(null); void result.refetch(); }}
        onReview={item => setDialog({ kind: "review", item })} restoreFocus={restoreFocus} onClose={() => setDialog(null)} />}
      {dialog?.kind === "review" && <ReviewSimulationDialog item={dialog.item} restoreFocus={restoreFocus}
        onClose={() => setDialog(null)} onDecided={() => void result.refetch()} />}
    </Card>
  );
}
