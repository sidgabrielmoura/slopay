"use client";

import { useId, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowDownUp, Ellipsis, KeyRound, LockKeyhole, Pause, Percent, Play, Plus, RefreshCw, Settings2, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { FilterInput, FilterSelect, FilterSheet, applySearchFilters } from "@/components/shared/filter-sheet";
import { TablePagination } from "@/components/shared/table-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { HelpTooltip } from "@/components/ui/help-tooltip";
import { OperationFailure } from "@/components/ui/loading-indicator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SkeletonReveal } from "@/components/ui/skeleton-reveal";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToastNotice } from "@/components/ui/toast-notice";
import { ApiError } from "@/lib/api-client";
import { formatDateTime } from "@/lib/dates";
import { approvalRulesParams, approvalRulesQueryFrom, ruleStatusFilter, ruleStatusLabels, type ApprovalRulesQuery } from "../admin-approval-rules";
import { walletsHref } from "../admin-balance-positions";
import { livePoolControls, liveWalletPositions, type LiveWalletPosition, type LiveWalletRoutingSettings } from "../admin-live-pool-accounts";
import { poolOperationLabels } from "../admin-pool-accounts";
import { isExpiredOperationConfirmation } from "@/features/auth/components/passkey-confirmation";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { walletProviderLabels, type WalletProviderCode } from "@/lib/payment-providers";
import { operationalSearch } from "../admin-operational-accounts";
import { pixTransactionsPath } from "../admin-pix-transactions";
import { retryAdminRead } from "../admin-query";
import { adminPixFeesPath } from "../admin-pix-fees";
import { CompanyReadError, CompanyRowsSkeleton } from "./company-display";
import { LiveWalletDialog } from "./admin-live-pool-accounts";
import { LiveWalletControlsDialog } from "./live-wallet-controls-dialog";
import { LiveWalletSplitSettings } from "./admin-pix-split-settings";
import { useLivePixSplit } from "@/providers/app-providers";
import { AdminWalletRemovalDialog } from "./admin-wallet-removal-dialog";
import { useAdminAccess } from "./admin-access-provider";

const statuses = ruleStatusFilter.options.map(value => ({
  value, label: value === "ALL" ? "Todas as situações" : ruleStatusLabels[value].label,
}));

/** Each provider names its credential differently; a new provider must add its label here. */
const credentialRotationLabels: Record<WalletProviderCode, string> = {
  ASAAS: "Trocar chave", EFI: "Trocar credenciais", INTER: "Trocar credenciais", MERCADO_PAGO: "Trocar token", PAGBANK: "Trocar token", WOOVI: "Trocar AppID",
};

const balanceColumns = [
  { key: "bookedCents", label: "Saldo dos clientes" },
  { key: "reservedCents", label: "Reservado" },
  { key: "platformRevenueCents", label: "Tarifas Slopay" },
  { key: "providerCents", label: "Saldo do provedor" },
  { key: "differenceCents", label: "Diferença" },
] as const;

function Balance({ value }: { value: string | null }) {
  return value === null ? <span className="text-muted-foreground">Sem consulta</span>
    : <PanelAmount cents={BigInt(value)} />;
}

type WalletChange = { type: "configure" | "rotate" | "close" | "delete" | "split"; wallet: LiveWalletPosition }
  | { type: "routing-settings"; wallet: LiveWalletPosition; draft: LiveWalletRoutingSettings };
type WalletAction = { type: "register" } | WalletChange;

function WalletPositionRow({ item, writable, canRotate, refreshingId, refreshBalance, openAction }: {
  item: LiveWalletPosition;
  writable: boolean;
  canRotate: boolean;
  refreshingId?: string;
  refreshBalance: (id: string) => void;
  openAction: (action: WalletChange, trigger: HTMLButtonElement) => void;
}) {
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const switchId = useId();
  const [open, setOpen] = useState(false);
  const { can } = useAdminAccess();
  const liveSplit = useLivePixSplit();
  const pagBank = item.providerCode === "PAGBANK";
  const registrationOnly = pagBank && item.pagBankReceivingSupported !== true;
  const canRefresh = !item.closedAt && !pagBank && item.providerCode !== "MERCADO_PAGO" && can("admin.wallets.refresh");
  const canConfigure = !item.closedAt && !registrationOnly && can("admin.wallets.configure");
  const canRotateKey = !item.closedAt && canRotate && can("admin.wallets.rotate");
  const canClose = !item.closedAt && !pagBank && item.providerCode !== "MERCADO_PAGO" && can("admin.wallets.close");
  const canDelete = Boolean(item.closedAt) && can("admin.wallets.delete");
  const nextDialog = useRef<WalletChange | null>(null);
  const withdrawalStatus = item.withdrawalStatus && ruleStatusLabels[item.withdrawalStatus];
  const canChangeRouting = canConfigure && item.defaultRoutingEnabled !== undefined && item.paused !== undefined;
  const operations = item.receives ? (item.withdraws ? poolOperationLabels.BOTH : poolOperationLabels.PIX)
    : item.withdraws ? poolOperationLabels.WITHDRAWAL : null;
  const actionClass = "h-11 w-full justify-start px-2 font-normal";

  function review(action: WalletChange) {
    nextDialog.current = action;
    setOpen(false);
  }

  function routing(setting: LiveWalletRoutingSettings["setting"], enabled: boolean) {
    review({ type: "routing-settings", wallet: item, draft: { poolId: item.id, setting, enabled } });
  }

  return (
    <TableRow>
      <th scope="row" className="px-4 py-3 text-left font-semibold">
        <div className="grid justify-items-start gap-1">
          <span>{item.name}</span>
          {!item.closedAt && operations && <Badge variant="secondary">{operations}</Badge>}
          {!item.closedAt && !registrationOnly && item.defaultRoutingEnabled === false && <Badge variant="outline">Vínculo obrigatório</Badge>}
        </div>
      </th>
      <TableCell className="py-3 text-muted-foreground">{walletProviderLabels[item.providerCode]}</TableCell>
      <TableCell className="py-3 font-mono text-xs text-muted-foreground">{item.walletId.slice(-8)}</TableCell>
      <TableCell className="py-3 text-muted-foreground">
        {item.verifiedAt ? <time dateTime={item.verifiedAt}>{formatDateTime(item.verifiedAt, "date-only")}</time> : "—"}
      </TableCell>
      <TableCell className="py-3">
        <div className="flex items-center gap-1.5">
          {item.closedAt ? <Badge variant="secondary">Encerrada</Badge>
            : registrationOnly ? <Badge variant="secondary">Somente cadastro</Badge>
            : item.paused ? <Badge variant="warning">Pausada</Badge>
              : pagBank ? <Badge variant={item.receives ? "success" : "secondary"}>{item.receives ? "Recebimentos ativos" : "Recebimentos desativados"}</Badge>
              : withdrawalStatus ? <Badge variant={withdrawalStatus.variant}>{withdrawalStatus.label}</Badge>
                : <span className="text-muted-foreground">—</span>}
        </div>
      </TableCell>
      {balanceColumns.map(({ key }) => (
        <TableCell key={key} className="py-3 text-right font-medium"><Balance value={item[key]} /></TableCell>
      ))}
      <TableCell className="py-3 text-muted-foreground">
        <span role="status">
          {refreshingId === item.id ? "Consultando saldo…" : item.checkedAt
            ? <time dateTime={item.checkedAt}>{formatDateTime(item.checkedAt)}</time> : "—"}
        </span>
      </TableCell>
      <TableCell className="sticky right-0 z-10 bg-card px-2 py-2 text-right">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button ref={menuTrigger} type="button" variant="ghost" size="icon"
              className="size-11 text-muted-foreground data-[state=open]:bg-accent"
              aria-label={`Ações da carteira ${item.name}`}>
              <Ellipsis aria-hidden="true" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" collisionPadding={12} aria-label={`Ações da carteira ${item.name}`}
            className="grid max-h-(--radix-popover-content-available-height) max-w-(--radix-popover-content-available-width) gap-1 overflow-y-auto overscroll-contain rounded-lg p-1.5 motion-reduce:animate-none"
            onCloseAutoFocus={event => {
              const action = nextDialog.current;
              nextDialog.current = null;
              if (!action || !menuTrigger.current) return;
              event.preventDefault();
              openAction(action, menuTrigger.current);
            }}>
            {canChangeRouting && <div className="flex min-h-11 items-center gap-1 px-2">
              <label htmlFor={switchId} className="flex min-h-11 items-center text-sm font-medium">Sorteio padrão</label>
              <HelpTooltip label="Como funciona o sorteio padrão">
                Com o sorteio padrão desligado, esta carteira só pode operar para os titulares que a selecionaram em Conta fixa ou Sorteio restrito.
              </HelpTooltip>
              <Switch id={switchId} checked={item.defaultRoutingEnabled} disabled={!writable}
                className="ml-auto motion-reduce:transition-none motion-reduce:[&>span]:transition-none"
                onCheckedChange={enabled => routing("DEFAULT_ROUTING", enabled)} />
            </div>}
            {canRefresh && <Button type="button" variant="ghost" className={actionClass} disabled={!writable || refreshingId !== undefined}
              onClick={() => { setOpen(false); refreshBalance(item.id); }}>
              <RefreshCw aria-hidden="true" />Consultar saldo
            </Button>}
            {canConfigure && <Button type="button" variant="ghost" className={actionClass} disabled={!writable}
              onClick={() => review({ type: "configure", wallet: item })}>
              <Settings2 aria-hidden="true" />Configurar
            </Button>}
            {canConfigure && liveSplit && <Button type="button" variant="ghost" className={actionClass} disabled={!writable}
              onClick={() => review({ type: "split", wallet: item })}>
              <Settings2 aria-hidden="true" />Split Pix
            </Button>}
            {canChangeRouting && <Button type="button" variant="ghost" className={actionClass} disabled={!writable}
              onClick={() => routing("PAUSED", !item.paused)}>
              {item.paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
              {item.paused ? "Reativar carteira" : "Pausar carteira"}
            </Button>}
            {canRotateKey && <Button type="button" variant="ghost" className={actionClass} disabled={!writable}
              onClick={() => review({ type: "rotate", wallet: item })}>
              <KeyRound aria-hidden="true" />{credentialRotationLabels[item.providerCode]}
            </Button>}
            {canClose && <Button type="button" variant="ghost" className={actionClass + " text-destructive"} disabled={!writable}
              onClick={() => review({ type: "close", wallet: item })}>
              <LockKeyhole aria-hidden="true" />Encerrar carteira
            </Button>}
            {canDelete && <Button type="button" variant="ghost" className={actionClass + " text-destructive"} disabled={!writable}
              onClick={() => review({ type: "delete", wallet: item })}>
              <Trash2 aria-hidden="true" />Excluir permanentemente
            </Button>}
            {(canRefresh || canConfigure || canRotateKey || canClose || canDelete) &&
              (can("admin.movements.read") || (!registrationOnly && can("admin.fees.read"))) && <div className="border-t border-border" />}
              {can("admin.movements.read") && <Button asChild variant="ghost" className={actionClass}>
                <Link href={pixTransactionsPath + "?" + new URLSearchParams({ accountId: item.id })} prefetch={false}>
                  <ArrowDownUp aria-hidden="true" />Ver movimentações
                </Link>
              </Button>}
              {!registrationOnly && can("admin.fees.read") && <Button asChild variant="ghost" className={actionClass}>
                <Link href={adminPixFeesPath + "/" + item.id} prefetch={false}>
                  <Percent aria-hidden="true" />Ver tarifas
                </Link>
              </Button>}
          </PopoverContent>
        </Popover>
      </TableCell>
    </TableRow>
  );
}

function LiveWalletRoutingDialog({ name, draft, onClose, restoreFocus, onChange }: {
  name: string;
  draft: LiveWalletRoutingSettings;
  onClose: () => void;
  restoreFocus: () => void;
  onChange: () => void;
}) {
  const [failure, setFailure] = useState("");
  const pause = draft.setting === "PAUSED";
  const title = pause ? (draft.enabled ? "Pausar carteira" : "Reativar carteira")
    : (draft.enabled ? "Incluir no sorteio padrão" : "Retirar do sorteio padrão");
  const description = pause
    ? (draft.enabled ? "A carteira deixa de receber novas operações. O Slopay continua acompanhando as que já foram enviadas."
      : "A carteira volta a receber operações conforme suas permissões e regras de roteamento.")
    : (draft.enabled ? "A carteira poderá participar do sorteio padrão quando estiver apta a operar."
      : "A carteira só poderá receber novas operações de titulares que a selecionaram em Conta fixa ou Sorteio restrito.");

  return <IntegrationConfirmationDialog
    scope={`live-wallet-routing:${draft.poolId}:${draft.setting}:${draft.enabled}`}
    title={title} description={description} completed="Carteira atualizada" retryExpiredConfirmation
    options={() => livePoolControls.settingsOptions(draft)}
    apply={async (proof, prepared) => {
      setFailure("");
      try {
        const authorization = prepared ?? await livePoolControls.settingsOptions(draft);
        return await livePoolControls.settingsApply(draft, authorization.confirmation, proof);
      } catch (error) {
        if (!("sessionConfirmation" in proof && isExpiredOperationConfirmation(error)) &&
            (!(error instanceof ApiError) || !["INTEGRATION_CODE_REJECTED", "INTEGRATION_PASSKEY_REJECTED"].includes(error.code ?? ""))) {
          setFailure(error instanceof ApiError ? error.message : "Não foi possível atualizar a carteira.");
        }
        throw error;
      }
    }}
    onClose={onClose} restoreFocus={restoreFocus} onSuccess={onChange}>
    <p className="wrap-anywhere rounded-lg border border-border bg-muted/40 p-4 text-sm font-medium">{name}</p>
    {failure && <OperationFailure message={failure} />}
  </IntegrationConfirmationDialog>;
}

export function AdminLiveBalancePositions({ adminId }: { adminId: string }) {
  const { can } = useAdminAccess();
  const query = approvalRulesQueryFrom(useSearchParams());
  const client = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null);
  const origin = useRef<HTMLButtonElement>(null);
  const [action, setAction] = useState<WalletAction | null>(null);
  const filtered = Boolean(query.search || query.status !== "ALL");
  const key = ["admin-live-wallet-positions", adminId] as const;
  const filterKey = approvalRulesParams({ ...query, page: 1 }).toString();
  const result = useQuery({
    queryKey: [...key, filterKey, query.page],
    queryFn: ({ signal }) => liveWalletPositions.list(query, signal),
    placeholderData: (previous, prior) => prior?.queryKey[1] === adminId && prior.queryKey[2] === filterKey ? previous : undefined,
    staleTime: 15_000, retry: retryAdminRead,
  });
  const denied = result.error instanceof ApiError && [401, 403].includes(result.error.status);
  const data = denied ? undefined : result.data;
  const writable = !result.isError && !result.isPlaceholderData;
  const refresh = useMutation({
    mutationFn: liveWalletPositions.refresh,
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    onError: error => toast.error(error.message),
  });

  function navigate(next: ApprovalRulesQuery) {
    window.history.replaceState(null, "", walletsHref("saldos", approvalRulesParams(next)));
  }

  const defaults: ApprovalRulesQuery = { status: "ALL", search: "", page: 1 };
  const clear = () => navigate(defaults);

  function open(next: WalletAction, trigger: HTMLButtonElement) {
    origin.current = trigger;
    setAction(next);
  }

  function changed() {
    void client.invalidateQueries({ queryKey: key });
    void client.invalidateQueries({ queryKey: ["admin-pool-accounts", adminId] });
  }

  const restoreFocus = () => (origin.current?.isConnected ? origin.current : heading.current)?.focus({ preventScroll: true });

  return (
    <Card className="min-w-0 gap-0 py-0" aria-labelledby="admin-wallet-positions">
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:px-5">
        <div className="min-w-0 space-y-1">
          <h2 id="admin-wallet-positions" ref={heading} tabIndex={-1} className="text-balance text-lg font-semibold outline-none">Saldos e configuração</h2>
          <p className="text-pretty text-sm text-muted-foreground">A diferença compara o saldo no provedor com a soma dos saldos dos clientes e das tarifas Slopay.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <FilterSheet value={query} defaults={defaults} active={filtered}
            onApply={draft => applySearchFilters(draft, operationalSearch, navigate)}>
            {(draft, setDraft) => <>
              <FilterInput label="Buscar carteira" placeholder="Nome ou ID da carteira" maxLength={120} value={draft.search}
                onChange={event => setDraft({ ...draft, search: event.target.value })} />
              <FilterSelect label="Validação de saques" options={statuses} value={draft.status}
                onChange={value => setDraft({ ...draft, status: ruleStatusFilter.parse(value) })} />
            </>}
          </FilterSheet>
          {data?.available && can("admin.wallets.register") && <Button type="button" className="min-h-11" disabled={!writable}
            onClick={event => open({ type: "register" }, event.currentTarget)}><Plus aria-hidden="true" />Cadastrar carteira</Button>}
        </div>
      </header>
      <ToastNotice message={result.error?.message} />
      <SkeletonReveal flow revealed={!result.isPending} skeleton={<CompanyRowsSkeleton />}>
        {data ? (
          <>
            {data.items.length ? (
              <Table className="w-max min-w-full whitespace-nowrap tabular-nums" aria-label="Carteiras operacionais"
                scrollLabel="Rolagem horizontal dos saldos das carteiras">
                <TableHeader className="bg-secondary/20">
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col">Carteira</TableHead>
                    <TableHead scope="col">Provedor</TableHead>
                    <TableHead scope="col">Final da carteira</TableHead>
                    <TableHead scope="col">Verificada em</TableHead>
                    <TableHead scope="col">Situação</TableHead>
                    {balanceColumns.map(({ key, label }) => <TableHead key={key} scope="col" className="text-right">{label}</TableHead>)}
                    <TableHead scope="col">Última consulta</TableHead>
                    <TableHead scope="col" className="sticky right-0 z-10 bg-card"><span className="sr-only">Ações</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map(item => (
                    <WalletPositionRow key={item.id} item={item} writable={writable} canRotate={data.canRotate}
                      refreshingId={refresh.isPending ? refresh.variables : undefined}
                      refreshBalance={refresh.mutate} openAction={open} />
                  ))}
                </TableBody>
              </Table>
            ) : <Empty icon={<Wallet aria-hidden="true" />} className="min-h-44 animate-none rounded-none border-0"
              title={filtered ? "Nenhuma carteira encontrada" : "Nenhuma carteira cadastrada"}
              description={filtered ? "Consulte com outros filtros." : data.available ? "Use Cadastrar carteira para adicionar uma conta." : "O cadastro de carteiras está indisponível neste ambiente."}
              action={filtered && <Button type="button" variant="outline" className="h-11" onClick={clear}>Limpar filtros</Button>} />}
            <TablePagination {...data.pagination} busy={result.isPlaceholderData || result.isFetching}
              label="Paginação das carteiras" onPageChange={page => navigate({ ...query, page })} />
          </>
        ) : result.isError && <CompanyReadError title="Carteiras indisponíveis" retry={() => void result.refetch()} />}
      </SkeletonReveal>
      {action?.type === "configure" && <LiveWalletControlsDialog poolId={action.wallet.id} name={action.wallet.name} adminId={adminId}
        onClose={() => setAction(null)} restoreFocus={restoreFocus} onChange={changed} />}
      {action?.type === "split" && <LiveWalletSplitSettings wallet={action.wallet}
        onClose={() => setAction(null)} restoreFocus={restoreFocus} onChange={changed} />}
      {action?.type === "routing-settings" && <LiveWalletRoutingDialog name={action.wallet.name} draft={action.draft}
        onClose={() => setAction(null)} restoreFocus={restoreFocus} onChange={changed} />}
      {(action?.type === "close" || action?.type === "delete") && <AdminWalletRemovalDialog operation={action.type} wallet={action.wallet}
        onClose={() => setAction(null)} restoreFocus={restoreFocus} onSuccess={changed} />}
      {(action?.type === "register" || action?.type === "rotate") && (
        <LiveWalletDialog wallet={action.type === "rotate" ? action.wallet : null} registrationProviders={data?.registrationProviders ?? []}
          onClose={() => setAction(null)} restoreFocus={restoreFocus} onCreated={changed} />
      )}
    </Card>
  );
}
