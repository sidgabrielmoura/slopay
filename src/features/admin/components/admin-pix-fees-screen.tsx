"use client";

import { describeWalletRate } from "../admin-wallet-pix-pricing";

import { useDevelopmentFeatures } from "@/providers/app-providers";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { FilterInput, FilterSelect, FilterSheet, applySearchFilters } from "@/components/shared/filter-sheet";
import { TablePagination } from "@/components/shared/table-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonReveal } from "@/components/ui/skeleton-reveal";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { providerLimitsHelp, walletProviderLabels, type WalletProviderCode } from "@/lib/payment-providers";
import { ApiError } from "@/lib/api-client";
import { formatDateTime } from "@/lib/dates";
import { formatCNPJ } from "@/lib/validators";
import { pixTransactionsPath } from "../admin-pix-transactions";
import { operationalAccountsPath, operationalSearch } from "../admin-operational-accounts";
import {
  adminPixFees, adminPixFeesListKey, adminPixFeesPath, adminPixFeesQuery, adminPixFeeWalletsHref, pixFeeCoverage, pixFeesParams,
  pixFeesQueryFrom, type PixFeeLimits, type PixFeeWallet, type PixFeesQuery,
} from "../admin-pix-fees";
import { retryAdminRead } from "../admin-query";
import { AdminPanel, type AdminIdentity } from "./layout/admin-panel";
import { AdminAutomaticWithdrawalLimits } from "./admin-automatic-withdrawal-limits";
import { AdminPixPricingCard } from "./admin-pix-pricing-card";
import { AdminPixMargin } from "./admin-pix-margin";
import { AdminCheckoutPricingCard } from "./admin-checkout-pricing-card";
import { useAdminAccess } from "./admin-access-provider";

const defaultQuery = adminPixFeesQuery.parse({});
const count = new Intl.NumberFormat("pt-BR");
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 4 });
const coverageOptions = [
  { value: "ALL", label: "Todas as carteiras" },
  { value: "RECORDED", label: "Com tarifas registradas" },
  { value: "MISSING", label: "Aguardando consulta" },
];
const pricingTabs = [
  { value: "taxas", label: "Tarifas Pix" },
  { value: "checkout", label: "Checkout" },
] as const;
const consultationTabs = [
  { value: "carteiras", label: "Carteiras" },
  { value: "limites", label: "Limites" },
] as const;
const tabClass = "min-h-11 rounded-none border-b-2 border-transparent px-1.5 transition-colors focus-visible:ring-inset data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none motion-reduce:transition-none sm:px-3";

function FeeFilters({ query, onChange }: { query: PixFeesQuery; onChange: (next: PixFeesQuery) => void }) {
  const filtered = Boolean(query.search) || query.coverage !== defaultQuery.coverage;

  return (
    <FilterSheet value={query} defaults={defaultQuery} active={filtered}
      onApply={draft => applySearchFilters(draft, operationalSearch, onChange)}>
      {(draft, setDraft) => <>
        <FilterInput label="Buscar carteira" placeholder="Nome ou ID da carteira" maxLength={120} value={draft.search}
          onChange={event => setDraft({ ...draft, search: event.target.value })} />
        <FilterSelect label="Situação da consulta" options={coverageOptions} value={draft.coverage}
          onChange={value => setDraft({ ...draft, coverage: pixFeeCoverage.parse(value) })} />
      </>}
    </FilterSheet>
  );
}

function AppliedLimits({ limits, loading, retry }: { limits?: PixFeeLimits; loading: boolean; retry: () => void }) {
  const cell = "min-w-0 space-y-1 bg-card px-4 py-4 sm:px-5";
  const grid = "grid min-w-0 gap-px overflow-hidden bg-border sm:grid-cols-2 xl:grid-cols-3";
  const batch = limits?.pilotBatchLimits;
  const development = useDevelopmentFeatures();
  return (
    <Card role="region" aria-labelledby="pix-fee-limits" className="min-w-0">
      <header className="space-y-1 border-b border-border px-4 py-4 sm:px-5">
        <h2 id="pix-fee-limits" className="text-balance text-lg font-semibold">Limites gerais do Pix</h2>
        <p className="text-pretty text-sm text-muted-foreground">Valores e condições aplicados pelo Slopay às operações Pix.</p>
      </header>
      <SkeletonReveal flow revealed={!loading} skeleton={
        <div className={grid}>{[1, 2, 3].map((index) => (
          <div className={cell} key={index}>
            <Skeleton className="mb-2 h-4 w-32 max-w-full animate-none" /><Skeleton className="h-6 w-24 animate-none" />
          </div>
        ))}</div>
      }>
        {limits ? <><dl className={grid}>
          <div className={cell}>
            <dt className="text-sm text-muted-foreground">Mínimo por cobrança Pix</dt>
            <dd className="text-xl font-semibold tabular-nums"><PanelAmount cents={limits.minimumChargeInCents} /></dd>
          </div>
          <div className={cell}>
            <dt className="text-sm text-muted-foreground">Disponibilidade para saque</dt>
            <dd className="text-lg font-semibold">Saldo da carteira</dd>
            <dd className="text-pretty text-xs text-muted-foreground">O valor e a tarifa precisam caber no saldo.</dd>
          </div>
          <div className={cell}>
            <dt className="text-sm text-muted-foreground">Limite de itens por lote</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {batch ? count.format(batch.minimum) + " a " + count.format(batch.maximum) + " Pix por lote" : "Indisponível"}
            </dd>
          </div>
          {!development && ([
            ["Máximo por cobrança Pix", limits.maxChargeInCents],
            ["Teto por saque ou lote", limits.maxWithdrawalInCents],
            ["Teto diário por titular", limits.maxDailyWithdrawalInCents],
          ] as const).map(([label, value]) => (
            <div className={cell} key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{value ? <PanelAmount cents={value} /> : "Indisponível"}</dd>
            </div>
          ))}
        </dl>
        {!development && <p className="text-pretty border-t border-border px-4 py-3 text-sm text-muted-foreground sm:px-5">
          Vale para todos os saques, pelo painel ou pela API. O saque automático de cada empresa tem limites próprios dentro deste teto.
        </p>}</> : (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
            <p className="text-sm text-muted-foreground">Não foi possível consultar os limites gerais.</p>
            <Button type="button" variant="outline" className="h-11" onClick={retry}>Tentar novamente</Button>
          </div>
        )}
      </SkeletonReveal>
      <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border px-4 py-2 sm:px-5">
        <p className="text-pretty text-sm text-muted-foreground">Consulte os limites por horário e transação diretamente no provedor.</p>
        <div className="flex flex-wrap items-center gap-1">
          {Object.entries(providerLimitsHelp).map(([code, href]) => (
            <Button key={code} asChild variant="ghost" className="h-11">
              <a href={href} target="_blank" rel="noreferrer">
                Limites no {walletProviderLabels[code as WalletProviderCode]} <ArrowUpRight aria-hidden="true" />
              </a>
            </Button>
          ))}
        </div>
      </footer>
    </Card>
  );
}

function WalletIdentity({ item }: { item: PixFeeWallet }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <p className="wrap-anywhere font-medium">{item.companyName}</p>
      <p className="text-xs text-muted-foreground tabular-nums">{item.cnpj ? formatCNPJ(item.cnpj) + " · " : ""}Final {item.walletSuffix}</p>
    </div>
  );
}

function BaseFee({ item, direction }: { item: PixFeeWallet; direction: "receive" | "withdraw" }) {
  const fixed = direction === "receive" ? item.fees?.receipt?.fixedInCents : item.fees?.transfer?.feeInCents;
  const rate = direction === "receive" ? item.fees?.receipt?.percentage : null;
  const showRate = rate != null && (rate > 0 || fixed == null);
  if (fixed == null && !showRate) return <span className="text-muted-foreground" aria-label="Tarifa base indisponível">—</span>;
  return (
    <span className="flex flex-wrap gap-x-2 font-medium tabular-nums">
      {fixed != null && <span><PanelAmount cents={fixed} /></span>}
      {showRate && <span className={fixed == null ? undefined : "text-muted-foreground"}>{percent.format(rate / 100)}</span>}
    </span>
  );
}

function FeeCheckedAt({ checkedAt }: { checkedAt: PixFeeWallet["checkedAt"] }) {
  return checkedAt ? (
    <time className="text-sm text-muted-foreground tabular-nums" dateTime={checkedAt}>{formatDateTime(checkedAt)}</time>
  ) : <Badge variant="secondary">Sem consulta</Badge>;
}

function OpenFeeWallet({ item, query }: { item: PixFeeWallet; query: PixFeesQuery }) {
  return (
    <Button asChild variant="ghost" size="icon" className="size-11 shrink-0">
      <Link prefetch={false} href={adminPixFeesPath + "/" + item.id + pixFeesParams(query)} aria-label={"Ver tarifas de " + item.companyName}>
        <ChevronRight aria-hidden="true" />
      </Link>
    </Button>
  );
}

function FeeRows({ items, query }: { items: PixFeeWallet[]; query: PixFeesQuery }) {
  const showWalletPricing = items.some(item => item.slopayWalletPricing !== undefined);
  return (
    <>
      <div className="hidden xl:block">
        <Table className="table-fixed">
          <caption className="sr-only">Tarifas por carteira</caption>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[25%] pl-5">Carteira</TableHead>
              <TableHead>Custo de recebimento</TableHead>
              <TableHead>Custo de saque</TableHead>
              {showWalletPricing && <TableHead>Tarifa SloPay</TableHead>}
              <TableHead>Última consulta</TableHead>
              <TableHead className="w-16"><span className="sr-only">Detalhes</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{items.map((item) => (
            <TableRow key={item.id}>
              <TableCell className="whitespace-normal py-3 pl-5"><WalletIdentity item={item} /></TableCell>
              <TableCell className="whitespace-normal"><BaseFee item={item} direction="receive" /></TableCell>
              <TableCell className="whitespace-normal"><BaseFee item={item} direction="withdraw" /></TableCell>
              {showWalletPricing && <TableCell className="whitespace-normal tabular-nums">
                {item.slopayWalletPricing ? describeWalletRate(item.slopayWalletPricing) : "—"}
              </TableCell>}
              <TableCell className="whitespace-normal"><FeeCheckedAt checkedAt={item.checkedAt} /></TableCell>
              <TableCell><OpenFeeWallet item={item} query={query} /></TableCell>
            </TableRow>
          ))}</TableBody>
        </Table>
      </div>
      <ul aria-label="Tarifas por carteira" className="min-w-0 divide-y divide-border xl:hidden">
        {items.map((item) => (
          <li key={item.id} className="grid gap-3 px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <WalletIdentity item={item} /><OpenFeeWallet item={item} query={query} />
            </div>
            <dl className="grid min-w-0 grid-cols-2 gap-3 text-sm">
              <div><dt className="mb-0.5 text-xs text-muted-foreground">Custo de recebimento</dt><dd><BaseFee item={item} direction="receive" /></dd></div>
              <div><dt className="mb-0.5 text-xs text-muted-foreground">Custo de saque</dt><dd><BaseFee item={item} direction="withdraw" /></dd></div>
              {item.slopayWalletPricing && <div className="tabular-nums">
                <dt className="mb-0.5 text-xs text-muted-foreground">Tarifa SloPay</dt>
                <dd>{describeWalletRate(item.slopayWalletPricing)}</dd>
              </div>}
              <div className={item.slopayWalletPricing ? undefined : "col-span-2"}>
                <dt className="text-xs text-muted-foreground">Última consulta</dt><dd><FeeCheckedAt checkedAt={item.checkedAt} /></dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

export function AdminPixFeesScreen({ user }: { user: AdminIdentity }) {
  const { can } = useAdminAccess();
  const development = useDevelopmentFeatures();
  const params = useSearchParams();
  const maySetPricing = can("admin.pricing.global");
  const tabs = [
    ...(maySetPricing ? pricingTabs : []),
    ...consultationTabs,
    ...(!development ? [{ value: "margem", label: "Margem Pix" }] as const : []),
  ];
  const requestedTab = tabs.find(({ value }) => value === params.get("aba"));
  const query = pixFeesQueryFrom(params);
  const filters = pixFeesParams({ ...query, page: 1 });
  const filtered = Boolean(filters);
  const tab = requestedTab?.value ?? (filtered || query.page > 1 ? "carteiras" : tabs[0].value);
  const result = useQuery({
    queryKey: [...adminPixFeesListKey(user.id), filters, query.page],
    queryFn: ({ signal }) => adminPixFees.list(query, signal),
    placeholderData: (previous, prior) => prior?.queryKey[1] === user.id && prior.queryKey[2] === filters ? previous : undefined,
    enabled: tab === "carteiras" || tab === "limites",
    staleTime: 15_000, retry: retryAdminRead,
  });
  const denied = result.error instanceof ApiError && [401, 403].includes(result.error.status);
  const data = denied ? undefined : result.data;
  const loading = result.isLoading || result.isPlaceholderData;

  function navigate(next: PixFeesQuery) {
    window.history.replaceState(null, "", adminPixFeeWalletsHref(next));
  }

  function changeTab(value: string) {
    const next = new URLSearchParams(params.toString());
    next.set("aba", value);
    window.history.pushState(null, "", adminPixFeesPath + "?" + next.toString());
  }

  return (
    <AdminPanel user={user}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-balance text-2xl font-semibold sm:text-3xl">Taxas e limites</h1>
            {development && <Badge variant="secondary">Sandbox</Badge>}
          </div>
          <p className="text-pretty text-sm text-muted-foreground">Gerencie as tarifas da plataforma, as condições do checkout e os limites Pix.</p>
        </div>
        <Button asChild variant="outline" className="h-11">
          <Link href={pixTransactionsPath + "?view=statement&type=FEE_DEBIT"} prefetch={false}>Extrato de tarifas <ArrowUpRight aria-hidden="true" /></Link>
        </Button>
      </header>
      <Tabs value={tab} onValueChange={changeTab} className="min-w-0">
        <div className="border-b border-border">
          <TabsList aria-label="Taxas e limites" className="flex h-auto w-fit max-w-full flex-wrap justify-start gap-x-1 rounded-none bg-transparent p-0 sm:gap-x-2">
            {tabs.map(({ value, label }) => <TabsTrigger key={value} value={value} className={tabClass}>{label}</TabsTrigger>)}
          </TabsList>
        </div>
        {maySetPricing && <>
          <TabsContent value="taxas" forceMount hidden={tab !== "taxas"} className="mt-5">
            <AdminPixPricingCard adminId={user.id} />
          </TabsContent>
          <TabsContent value="checkout" forceMount hidden={tab !== "checkout"} className="mt-5">
            <AdminCheckoutPricingCard adminId={user.id} />
          </TabsContent>
        </>}
        <TabsContent value="limites" className="mt-5 space-y-4">
          {can("admin.fees.withdrawallimits") && <AdminAutomaticWithdrawalLimits key={user.id} adminId={user.id} />}
          <AppliedLimits limits={data?.limits} loading={result.isLoading} retry={() => void result.refetch()} />
        </TabsContent>
        {!development && <TabsContent value="margem" className="mt-5"><AdminPixMargin adminId={user.id} /></TabsContent>}
        <TabsContent value="carteiras" className="mt-5">
          <Card role="region" className="min-w-0" aria-labelledby="pix-fees-wallets">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-4 sm:px-5">
              <div className="min-w-0 flex-1 basis-64 space-y-1">
                <h2 id="pix-fees-wallets" className="text-balance text-lg font-semibold">Tarifas por carteira</h2>
                <p className="text-pretty text-sm text-muted-foreground">Consulte os custos do provedor e a regra de recebimento cobrada pelo SloPay.</p>
              </div>
              <FeeFilters query={query} onChange={navigate} />
            </header>
            {data && data.summary.total > 0 && (
              <p className="border-b border-border px-4 py-2.5 text-xs text-muted-foreground tabular-nums sm:px-5">
                {count.format(data.summary.checked)} de {count.format(data.summary.total)} carteiras com tarifas registradas
              </p>
            )}
            {loading && <span role="status" className="sr-only">Carregando tarifas das carteiras</span>}
            <SkeletonReveal flow revealed={!loading} skeleton={
              <div className="divide-y divide-border">{[1, 2, 3, 4].map((index) => (
                <div key={index} className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-5">
                  <Skeleton className="h-4 w-2/5 animate-none" /><Skeleton className="h-4 w-1/5 animate-none" />
                </div>
              ))}</div>
            }>
              {data?.items.length ? <FeeRows items={data.items} query={{ ...query, page: data.pagination.page }} /> : data ? (
                <div className="grid min-h-40 content-center justify-items-center gap-3 px-4 py-6 text-center">
                  <h3 className="text-balance text-base font-semibold">{filtered ? "Nenhuma carteira para os filtros selecionados" : "Nenhuma carteira vinculada"}</h3>
                  {filtered ? (
                    <Button type="button" variant="outline" className="h-11" onClick={() => navigate(defaultQuery)}>Mostrar todas as carteiras</Button>
                  ) : (
                    <Button asChild variant="outline" className="h-11"><Link href={operationalAccountsPath} prefetch={false}>Ver contas operacionais</Link></Button>
                  )}
                </div>
              ) : result.isError && (
                <div className="grid min-h-40 content-center justify-items-center gap-3 px-4 py-6 text-center">
                  <h3 className="text-balance text-base font-semibold">Consulta de tarifas indisponível</h3>
                  <Button type="button" variant="outline" className="h-11" onClick={() => void result.refetch()}>Tentar novamente</Button>
                </div>
              )}
            </SkeletonReveal>
            {data && data.pagination.total > 0 && <TablePagination {...data.pagination} busy={loading}
              label="Paginação das tarifas" onPageChange={(page) => navigate({ ...query, page })} />}
          </Card>
        </TabsContent>
      </Tabs>
    </AdminPanel>
  );
}
