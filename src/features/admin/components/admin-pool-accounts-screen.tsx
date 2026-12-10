"use client";

import { useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EllipsisVertical, Pause, Play, Plus, Trash2, Wallet } from "lucide-react";
import { z } from "zod";
import { FilterInput, FilterSelect, FilterSheet, applySearchFilters } from "@/components/shared/filter-sheet";
import { OperationalDataUnavailable } from "@/components/shared/operational-data-unavailable";
import { TablePagination } from "@/components/shared/table-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { HelpTooltip } from "@/components/ui/help-tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SkeletonReveal } from "@/components/ui/skeleton-reveal";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTime } from "@/lib/dates";
import { openingsPath } from "../account-openings";
import { walletsHref, type WalletView } from "../admin-balance-positions";
import {
  poolAccounts, poolModeLabels, poolOperationLabels, poolOwnerModeFilter, poolOwnerSearch, poolPage, type PoolAccount, type PoolOwner,
} from "../admin-pool-accounts";
import { AdminWalletRemovalDialog } from "./admin-wallet-removal-dialog";
import { retryAdminRead } from "../admin-query";
import { CompanyField, CompanyReadError, CompanyRowsSkeleton } from "./company-display";
import { AdminPanel, type AdminIdentity } from "./layout/admin-panel";
import {
  PagBankPayoutDialog, PoolOperationDialog, PoolPolicyDialog, PoolRegistrationDialog, PoolRoutingConfigConfirmation,
  PoolStatusDialog, PoolWebhookSecretDialog,
} from "./pool-account-dialogs";
import { livePoolControls } from "../admin-live-pool-accounts";
import { walletProviderLabels, type WalletProviderCode } from "@/lib/payment-providers";
import { mercadoPagoPublicUrlNotice } from "../admin-mercado-pago-credentials";
import { CopyableAddress } from "./copyable-address";
import { AdminLiveBalancePositions } from "./admin-live-balance-positions";
import { AdminPaymentProviders } from "./admin-payment-providers";
import { AdminBalancePositionsScreen } from "./admin-balance-positions-screen";
import { AdminOperationalAccountsScreen } from "./admin-operational-accounts-screen";
import { AdminApprovalRulesScreen } from "./admin-approval-rules-screen";
import { useAdminAccess } from "./admin-access-provider";

type Dialog = { type: "register"; providers: WalletProviderCode[] }
  | { type: "status" | "webhook-secret" | "pagbank-payout" | "operation-mode" | "delete"; account: PoolAccount }
  | { type: "default-routing"; account: PoolAccount; enabled: boolean }
  | { type: "policy"; owner: PoolOwner };
type OpenDialog = (trigger: HTMLButtonElement, dialog: Dialog) => void;
type OwnerMode = "ALL" | z.infer<typeof poolOwnerModeFilter>;
type OwnerFilter = { page: number; search: string; mode: OwnerMode; walletId: string };
const ownerModeOptions = [
  { value: "ALL", label: "Todas" }, { value: "RANDOM", label: "Sorteio padrão" },
  { value: "FIXED", label: "Fixo" }, { value: "RESTRICTED", label: "Restrito" },
];
const tableHead = "border-t border-border bg-muted/50 text-xs font-medium text-muted-foreground";

const walletViews = [
  { value: "saldos", label: "Saldos e configuração" },
  { value: "roteamento", label: "Roteamento" },
  { value: "provedores", label: "Provedores" },
] as const;
const sandboxViews = [
  { value: "bolsao", label: "Contas bolsão" },
  { value: "vinculos", label: "Vínculos" },
  { value: "validacao", label: "Validação de saques" },
] as const;

export function AdminWalletsScreen({ user, development }: { user: AdminIdentity; development: boolean }) {
  const client = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null);
  const origin = useRef<HTMLElement>(null);
  const params = useSearchParams();
  const tabs = development ? [...walletViews, ...sandboxViews] : walletViews;
  const view = tabs.find(tab => tab.value === params.get("aba"))?.value ?? "saldos";
  const pageNumber = poolPage.catch(1).parse(params.get("page"));
  const ownerMode: OwnerMode = poolOwnerModeFilter.safeParse(params.get("mode")).data ?? "ALL";
  const ownerFilter: OwnerFilter = { search: poolOwnerSearch.catch("").parse(params.get("search")), page: pageNumber, mode: ownerMode,
    walletId: ownerMode === "FIXED" || ownerMode === "RESTRICTED" ? z.uuid().catch("").parse(params.get("walletId")) : "" };

  function navigate(tab: WalletView, filters?: URLSearchParams) {
    window.history.replaceState(null, "", walletsHref(tab, filters));
  }

  function updateOwnerFilter(next: OwnerFilter) {
    const filters = new URLSearchParams();
    if (next.page > 1) filters.set("page", String(next.page));
    if (next.search) filters.set("search", next.search);
    if (next.mode !== "ALL") filters.set("mode", next.mode);
    if (next.walletId && next.mode !== "ALL" && next.mode !== "RANDOM") filters.set("walletId", next.walletId);
    navigate("roteamento", filters);
  }
  const [dialog, setDialog] = useState<Dialog | null>(null);

  function show(trigger: HTMLButtonElement, next: Dialog) {
    origin.current = trigger;
    setDialog(next);
  }

  const dialogCallbacks = {
    onClose: () => setDialog(null),
    restoreFocus: () => (origin.current?.isConnected ? origin.current : heading.current)?.focus(),
    onChange: () => { void client.invalidateQueries({ queryKey: ["admin-pool-accounts", user.id] }); },
  };

  return (
    <AdminPanel user={user}>
      <header className="grid min-w-0 gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 ref={heading} tabIndex={-1} className="text-balance text-2xl font-semibold outline-none sm:text-3xl">Carteiras</h1>
          {development && <Badge variant="secondary">Sandbox</Badge>}
        </div>
        <p className="text-pretty text-sm text-muted-foreground">Acompanhe saldos, habilite operações e defina o roteamento por titular.</p>
      </header>
      <Tabs value={view} activationMode="manual" onValueChange={value => {
        const tab = tabs.find(item => item.value === value);
        if (!tab || tab.value === view) return;
        const href = walletsHref(tab.value);
        if (href !== window.location.pathname + window.location.search) window.history.pushState(null, "", href);
      }} className="grid min-w-0 gap-4">
        <TabsList aria-label="Gestão de carteiras" className="flex h-auto w-fit max-w-full flex-wrap justify-start gap-1">
          {tabs.map(tab => <TabsTrigger key={tab.value} value={tab.value} className="min-h-11 whitespace-normal text-center">{tab.label}</TabsTrigger>)}
        </TabsList>
        <TabsContent value={view} className="mt-0 grid min-w-0 gap-4">
          {view === "saldos" && (development ? <AdminBalancePositionsScreen user={user} /> : <AdminLiveBalancePositions adminId={user.id} />)}
          {view === "roteamento" && <PoolOwnerList adminId={user.id} filter={ownerFilter} setFilter={updateOwnerFilter} show={show} development={development} />}
          {view === "provedores" && <AdminPaymentProviders adminId={user.id} page={pageNumber}
            onPage={page => navigate("provedores", new URLSearchParams(page > 1 ? { page: String(page) } : undefined))} />}
          {view === "bolsao" && <PoolAccountList adminId={user.id} page={pageNumber} show={show} development={development}
            setPage={page => navigate("bolsao", new URLSearchParams(page > 1 ? { page: String(page) } : undefined))} />}
          {view === "vinculos" && <AdminOperationalAccountsScreen user={user} />}
          {view === "validacao" && <AdminApprovalRulesScreen user={user} />}
        </TabsContent>
      </Tabs>
      {dialog?.type === "register" && <PoolRegistrationDialog registrationProviders={dialog.providers} {...dialogCallbacks} />}
      {dialog?.type === "status" && <PoolStatusDialog account={dialog.account} {...dialogCallbacks} />}
      {dialog?.type === "default-routing" && <PoolRoutingConfigConfirmation account={dialog.account}
        draft={{ defaultRoutingEnabled: dialog.enabled }} {...dialogCallbacks} />}
      {dialog?.type === "operation-mode" && <PoolOperationDialog account={dialog.account} {...dialogCallbacks} />}
      {dialog?.type === "webhook-secret" && <PoolWebhookSecretDialog account={dialog.account} {...dialogCallbacks} />}
      {development && dialog?.type === "pagbank-payout" && <PagBankPayoutDialog account={dialog.account} {...dialogCallbacks} />}
      {dialog?.type === "delete" && <AdminWalletRemovalDialog operation="sandbox-delete" wallet={dialog.account}
        onClose={dialogCallbacks.onClose} onSuccess={dialogCallbacks.onChange} restoreFocus={dialogCallbacks.restoreFocus} />}
      {dialog?.type === "policy" && <PoolPolicyDialog owner={dialog.owner} adminId={user.id} development={development} {...dialogCallbacks} />}
    </AdminPanel>
  );
}

function PoolAccountList({ adminId, page, setPage, show, development }: {
  adminId: string; page: number; setPage: (page: number) => void; show: OpenDialog; development: boolean;
}) {
  const { can } = useAdminAccess();
  const result = useQuery({
    queryKey: ["admin-pool-accounts", adminId, "accounts", page],
    queryFn: ({ signal }) => poolAccounts.list(page, signal),
    placeholderData: (previous, prior) => prior?.queryKey[1] === adminId ? previous : undefined,
    staleTime: 15_000, retry: retryAdminRead,
  });
  const data = result.data;
  const writable = development && data?.available === true && !result.isError && !result.isPlaceholderData;
  const canRegister = writable && can("admin.wallets.register");
  const canConfigure = can("admin.wallets.configure");
  const canDelete = can("admin.wallets.delete");

  function registration(event: MouseEvent<HTMLButtonElement>) {
    if (data) show(event.currentTarget, { type: "register", providers: data.registrationProviders });
  }

  return (
    <SkeletonReveal flow revealed={!result.isPending} skeleton={<CompanyRowsSkeleton />}>
      {data ? (
        <Card className="min-w-0 gap-0 overflow-hidden">
          <CardHeader className="items-start justify-between gap-3 p-5 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="min-w-0">
              <h2 className="text-balance text-lg font-semibold">Contas operacionais</h2>
              <p className="mt-1 text-pretty text-sm text-muted-foreground">
                {development
                  ? "Carteiras compartilhadas para operações Pix no Sandbox."
                  : "Acompanhe as contas que integram o roteamento do Slopay."}
              </p>
            </div>
            {canRegister && data.items.length > 0 && <Button type="button" className="h-11" onClick={registration}><Plus aria-hidden="true" />Cadastrar conta</Button>}
          </CardHeader>
          {result.isError && <p role="alert" className="px-5 pb-3 text-sm text-destructive">{result.error.message}</p>}
          {!data.available ? <PoolUnavailable /> : <>
            <div aria-busy={result.isPlaceholderData}>
              {data.items.length > 0 ? <AccountRows items={data.items} writable={writable} canConfigure={canConfigure} canDelete={canDelete} show={show} /> : (
                <Empty title="Nenhuma conta bolsão cadastrada" description="Cadastre a primeira carteira do Slopay para habilitar o roteamento."
                  className="min-h-52 animate-none rounded-none border-0 border-t"
                  icon={<Wallet aria-hidden="true" />}
                  action={canRegister && <Button type="button" className="h-11" onClick={registration}><Plus aria-hidden="true" />Cadastrar conta</Button>} />
              )}
            </div>
            <TablePagination {...data.pagination} busy={result.isPlaceholderData} label="Paginação das contas bolsão" onPageChange={setPage} />
          </>}
        </Card>
      ) : result.isError && <CompanyReadError title="Contas bolsão indisponíveis" retry={() => void result.refetch()} />}
    </SkeletonReveal>
  );
}

function AccountRows({ items, writable, canConfigure, canDelete, show }: {
  items: PoolAccount[]; writable: boolean; canConfigure: boolean; canDelete: boolean; show: OpenDialog;
}) {
  const actions = canConfigure || canDelete;
  const status = (entry: PoolAccount) => <Badge variant={entry.active ? "success" : "warning"}>{entry.active ? "Ativa" : "Pausada"}</Badge>;
  const identity = (entry: PoolAccount) => <div className="grid min-w-0 gap-1">
    <span className="wrap-anywhere font-medium">{entry.name}</span>
    <span className="text-xs tabular-nums text-muted-foreground">{walletProviderLabels[entry.providerCode ?? "ASAAS"]} · Carteira final {entry.walletId.slice(-8)}</span>
    <div className="flex flex-wrap gap-1.5">
      <Badge variant="secondary">{poolOperationLabels[entry.operationMode]}</Badge>
      {!entry.defaultRoutingEnabled && <Badge variant="outline">Vínculo obrigatório</Badge>}
    </div>
  </div>;
  const confirmation = (entry: PoolAccount) => entry.providerCode === "MERCADO_PAGO" && entry.webhookPath
    ? <div className="grid min-w-0 gap-1">
      <CopyableAddress id={`pool-webhook-${entry.id}`} value={entry.webhookPath} copiedMessage="Caminho do webhook copiado." compact />
      <span className="text-pretty text-xs">{mercadoPagoPublicUrlNotice}</span>
      {canConfigure && <Button type="button" variant="outline" className="h-11 w-fit" disabled={!writable}
        aria-label={`Assinatura do webhook de ${entry.name}`}
        onClick={(event) => show(event.currentTarget, { type: "webhook-secret", account: entry })}>Assinatura do webhook</Button>}
    </div>
    : entry.providerCode === "PAGBANK" ? <div className="grid min-w-0 gap-2">
      {entry.webhookPath && <code className="wrap-anywhere text-xs">{entry.webhookPath}</code>}
      <span className="text-xs">{entry.payoutConfigured ? "Credenciais de saque verificadas" : "Saques pendentes de configuração"}</span>
      {canConfigure && <Button type="button" variant="outline" className="h-11 w-fit" disabled={!writable}
        aria-label={`Configurar saques de ${entry.name}`}
        onClick={(event) => show(event.currentTarget, { type: "pagbank-payout", account: entry })}>Configurar saques</Button>}
    </div> : entry.providerCode === "WOOVI" && entry.webhookPath
    ? <CopyableAddress id={`pool-webhook-${entry.id}`} value={entry.webhookPath} copiedMessage="Caminho do webhook copiado." compact />
    : entry.webhookPath
    ? <code className="wrap-anywhere text-xs">{entry.webhookPath}</code>
    : <span className="text-xs">Consulta ao provedor</span>;
  return (
    <>
      <table className="hidden w-full table-fixed text-left text-sm lg:table">
        <caption className="sr-only">Contas bolsão cadastradas</caption>
        <thead className={tableHead}>
          <tr>
            <th scope="col" className="w-[26%] px-5 py-3">Conta</th>
            <th scope="col" className="w-[33%] px-3 py-3">Confirmação</th>
            <th scope="col" className="w-[14%] px-3 py-3">Verificada em</th>
            <th scope="col" className="w-[12%] px-3 py-3">Situação</th>
            {actions && <th scope="col" className="px-5 py-3 text-right">Ações</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((entry) => <tr key={entry.id} className="hover:bg-muted/30">
            <td className="px-5 py-3">{identity(entry)}</td>
            <td className="px-3 py-3 text-muted-foreground">{confirmation(entry)}</td>
            <td className="px-3 py-3 tabular-nums text-muted-foreground">{formatDateTime(entry.verifiedAt, "date-only")}</td>
            <td className="px-3 py-3">{status(entry)}</td>
            {actions && <td className="px-5 py-3 text-right"><PoolAccountActions account={entry} writable={writable} show={show}
              canConfigure={canConfigure} canDelete={canDelete} /></td>}
          </tr>)}
        </tbody>
      </table>
      <ul aria-label="Contas bolsão cadastradas" className="divide-y divide-border border-t border-border lg:hidden">
        {items.map((entry) => <li key={entry.id} className="grid min-w-0 gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">{identity(entry)}{status(entry)}</div>
          <dl>
            <CompanyField label="Confirmação">{confirmation(entry)}</CompanyField>
          </dl>
          {actions && <div className="justify-self-end"><PoolAccountActions account={entry} writable={writable} show={show}
            canConfigure={canConfigure} canDelete={canDelete} /></div>}
        </li>)}
      </ul>
    </>
  );
}

function PoolAccountActions({ account, writable, show, canConfigure, canDelete }: {
  account: PoolAccount; writable: boolean; show: OpenDialog; canConfigure: boolean; canDelete: boolean;
}) {
  const switchId = useId();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const openingDialog = useRef(false);

  function confirm(dialog: Dialog) {
    if (!anchor.current) return;
    openingDialog.current = true;
    setOpen(false);
    show(anchor.current, dialog);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button ref={anchor} type="button" variant="ghost" size="icon" className="size-11"
          disabled={!writable} aria-label={`Ações de ${account.name}`}>
          <EllipsisVertical aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} collisionPadding={12} aria-label={`Configuração de ${account.name}`}
        className="grid max-w-[calc(100vw-1.5rem)] gap-2 rounded-lg p-2 motion-reduce:animate-none"
        onCloseAutoFocus={(event) => {
          if (openingDialog.current) { event.preventDefault(); openingDialog.current = false; }
        }}>
        {canConfigure && <><div className="flex min-h-11 items-center gap-1 rounded-md px-2">
          <label htmlFor={switchId} className="flex min-h-11 items-center text-sm font-medium">Sorteio padrão</label>
          <HelpTooltip label="Como funciona o sorteio padrão">
            Com o sorteio padrão desligado, esta carteira só pode operar para os titulares que a selecionaram em Conta fixa ou Sorteio restrito.
          </HelpTooltip>
          <Switch id={switchId} className="ml-auto motion-reduce:transition-none motion-reduce:[&>span]:transition-none"
            checked={account.defaultRoutingEnabled} disabled={!writable}
            onCheckedChange={(enabled) => confirm({ type: "default-routing", account, enabled })} />
        </div>
        <Button type="button" variant="ghost" className="h-11 justify-start" disabled={!writable}
          onClick={() => confirm({ type: "operation-mode", account })}>Configurar operações</Button>
        <div className="border-t border-border" />
        <Button type="button" variant="ghost" className="h-11 justify-start" disabled={!writable}
          onClick={() => confirm({ type: "status", account })}>
          {account.active ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {account.active ? "Pausar carteira" : "Reativar carteira"}
        </Button></>}
        {canDelete && <>
          {canConfigure && <div className="border-t border-border" />}
          <Button type="button" variant="ghost" className="h-11 justify-start text-destructive" disabled={!writable}
            onClick={() => confirm({ type: "delete", account })}>
            <Trash2 aria-hidden="true" />Excluir carteira
          </Button>
        </>}
      </PopoverContent>
    </Popover>
  );
}

function PoolOwnerList({ adminId, filter, setFilter, show, development }: {
  adminId: string; filter: OwnerFilter; setFilter: (filter: OwnerFilter) => void; show: OpenDialog; development: boolean;
}) {
  const { can } = useAdminAccess();
  const filterKey = [filter.search, filter.mode, filter.walletId].join("|");
  const result = useQuery({
    queryKey: ["admin-pool-accounts", adminId, "owners", development, filterKey, filter.page],
    queryFn: ({ signal }) => (development ? poolAccounts : livePoolControls).owners({
      page: filter.page, search: filter.search,
      ...(filter.mode !== "ALL" && { mode: filter.mode }), ...(filter.walletId && { walletId: filter.walletId }),
    }, signal),
    placeholderData: (previous, prior) => prior?.queryKey[1] === adminId && prior.queryKey[4] === filterKey ? previous : undefined,
    staleTime: 15_000, retry: retryAdminRead,
  });
  const data = result.data;
  const writable = data?.available === true && !result.isError && !result.isPlaceholderData;
  const wallets = useQuery({
    queryKey: ["admin-pool-accounts", adminId, "eligible", development],
    queryFn: ({ signal }) => (development ? poolAccounts : livePoolControls).eligible(signal),
    enabled: data?.available === true, staleTime: 30_000, retry: retryAdminRead,
  });
  const walletOptions = [{ value: "ALL", label: "Todas as carteiras" },
    ...(wallets.data?.items ?? []).map(item => ({ value: item.id, label: item.name,
      tag: item.providerCode ? walletProviderLabels[item.providerCode] : undefined }))];

  const defaults: OwnerFilter = { search: "", page: 1, mode: "ALL", walletId: "" };
  const filtered = Boolean(filter.search) || filter.mode !== "ALL";
  const clearSearch = () => setFilter(defaults);

  return (
    <SkeletonReveal flow revealed={!result.isPending} skeleton={<CompanyRowsSkeleton />}>
      {data ? (
        <Card className="min-w-0 gap-0 overflow-hidden">
          <CardHeader className="min-w-0 flex-wrap items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-balance text-lg font-semibold">Roteamento por titular</h2>
              <p className="mt-1 text-pretty text-sm text-muted-foreground">
                Por padrão, um sorteio escolhe entre todas as contas elegíveis para cada nova operação.
              </p>
            </div>
            {data.available && <FilterSheet value={filter} defaults={defaults} active={filtered}
              onApply={draft => applySearchFilters(draft, poolOwnerSearch, setFilter)}>
              {(draft, setDraft) => <>
                <FilterInput label="Titular" placeholder="Nome ou e-mail" maxLength={120} value={draft.search}
                  onChange={event => setDraft({ ...draft, search: event.target.value })} />
                <FilterSelect label="Regra" options={ownerModeOptions} value={draft.mode}
                  onChange={value => {
                    const mode = (poolOwnerModeFilter.safeParse(value).data ?? "ALL") as OwnerMode;
                    setDraft({ ...draft, mode, walletId: mode === "FIXED" || mode === "RESTRICTED" ? draft.walletId : "" });
                  }} />
                {(draft.mode === "FIXED" || draft.mode === "RESTRICTED") && <FilterSelect label="Carteira" options={walletOptions}
                  value={draft.walletId || "ALL"} disabled={wallets.isPending || wallets.isError}
                  onChange={walletId => setDraft({ ...draft, walletId: walletId === "ALL" ? "" : walletId })} />}
              </>}
            </FilterSheet>}
          </CardHeader>
          {result.isError && <p role="alert" className="px-5 pb-3 text-sm text-destructive">{result.error.message}</p>}
          {!data.available ? <PoolUnavailable /> : <>
            <div aria-busy={result.isPlaceholderData}>
              {data.items.length > 0 ? <OwnerRows items={data.items} writable={writable} canRoute={can("admin.wallets.route")} show={show} /> : <Empty
                title={filtered ? "Nenhum titular encontrado" : "Nenhum titular elegível"}
                description={filtered ? "Revise a busca, a regra ou a carteira escolhida." : "Titulares aprovados aparecem aqui."}
                className="min-h-52 animate-none rounded-none border-0 border-t"
                action={filtered ? <Button type="button" variant="outline" className="h-11" onClick={clearSearch}>Limpar filtros</Button>
                  : <Button asChild variant="outline" className="h-11"><Link href={openingsPath}>Ver abertura de contas</Link></Button>} />}
            </div>
            <TablePagination {...data.pagination} busy={result.isPlaceholderData} label="Paginação dos titulares"
              onPageChange={(page) => setFilter({ ...filter, page })} />
          </>}
        </Card>
      ) : result.isError && <CompanyReadError title="Roteamento indisponível" retry={() => void result.refetch()} />}
    </SkeletonReveal>
  );
}

function OwnerRows({ items, writable, canRoute, show }: {
  items: PoolOwner[]; writable: boolean; canRoute: boolean; show: OpenDialog;
}) {
  const count = (ids: string[]) => `${ids.length} ${ids.length === 1 ? "conta selecionada" : "contas selecionadas"}`;
  const policy = (owner: PoolOwner): ReactNode => owner.withdrawalMode ? (
    <div className="grid min-w-0 gap-1.5">
      <Badge variant="secondary" className="w-fit">Responsabilidades divididas</Badge>
      <span className="text-xs tabular-nums text-muted-foreground">Pix: {poolModeLabels[owner.mode]} · {count(owner.accountIds)}</span>
      <span className="text-xs tabular-nums text-muted-foreground">
        Saque: {poolModeLabels[owner.withdrawalMode]} · {count(owner.withdrawalAccountIds ?? [])}
      </span>
    </div>
  ) : (
    <div className="grid min-w-0 gap-1">
      <Badge variant="secondary" className="w-fit">{poolModeLabels[owner.mode]}</Badge>
      <span className="text-xs tabular-nums text-muted-foreground">
        {owner.mode === "RANDOM" ? "Todas as contas elegíveis" : count(owner.accountIds)}
      </span>
    </div>
  );
  const identity = (owner: PoolOwner) => (
    <div className="grid min-w-0 gap-1">
      <span className="wrap-anywhere font-medium">{owner.name}</span>
      <span className="wrap-anywhere text-xs text-muted-foreground">{owner.email}</span>
    </div>
  );
  const action = (owner: PoolOwner) => <Button type="button" variant="outline" className="h-11"
    aria-label={`Alterar roteamento de ${owner.name}`} disabled={!writable}
    onClick={(event) => show(event.currentTarget, { type: "policy", owner })}>Alterar regra</Button>;
  return (
    <>
      <table className="hidden w-full table-fixed text-left text-sm md:table">
        <caption className="sr-only">Regras de roteamento dos titulares</caption>
        <thead className={tableHead}>
          <tr>
            <th scope="col" className="w-[44%] px-5 py-3">Titular</th>
            <th scope="col" className="w-[34%] px-3 py-3">Regra</th>
            {canRoute && <th scope="col" className="px-5 py-3 text-right">Ações</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((owner) => <tr key={owner.id} className="hover:bg-muted/30">
            <td className="px-5 py-3">{identity(owner)}</td>
            <td className="px-3 py-3">{policy(owner)}</td>
            {canRoute && <td className="px-5 py-3 text-right">{action(owner)}</td>}
          </tr>)}
        </tbody>
      </table>
      <ul aria-label="Regras de roteamento dos titulares" className="divide-y divide-border border-t border-border md:hidden">
        {items.map((owner) => <li key={owner.id} className="grid min-w-0 gap-3 p-4 sm:p-5">
          {identity(owner)}{policy(owner)}{canRoute && <div className="justify-self-start">{action(owner)}</div>}
        </li>)}
      </ul>
    </>
  );
}

function PoolUnavailable() {
  return <OperationalDataUnavailable title="Contas bolsão indisponíveis" description="O roteamento de operações ainda não está habilitado neste ambiente." />;
}
