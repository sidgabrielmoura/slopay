"use client";

import { ChevronDown, Copy, Shuffle } from "lucide-react";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { HelpTooltip } from "@/components/ui/help-tooltip";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { OperationFailure } from "@/components/ui/loading-indicator";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastNotice } from "@/components/ui/toast-notice";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { isExpiredOperationConfirmation } from "@/features/auth/components/passkey-confirmation";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { ApiError } from "@/lib/api-client";
import { formatCentsToBrl } from "@/lib/money";
import { contractFeeProviders, mtlsWebhookProviders, providerIn, walletProviderLabels, type WalletProviderCode } from "@/lib/payment-providers";
import { cn } from "@/lib/utils";
import { efiErrorMessages } from "../admin-efi-credentials";
import { interErrorMessages } from "../admin-inter-credentials";
import { wooviErrorMessages } from "../admin-woovi-credentials";
import { CopyableAddress } from "./copyable-address";
import { livePoolControls, liveWalletControlDraft, type LiveWalletControlDraft, type walletControlsSchema } from "../admin-live-pool-accounts";

type Props = { poolId: string; name: string; adminId: string; onClose: () => void; restoreFocus: () => void; onChange: () => void };
type Controls = z.infer<typeof walletControlsSchema>;
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 });

/** Contract receipt fees: neutral fields first, the older efiReceipt* fields as fallback. */
function contractFees(data: Controls) {
  return {
    fixed: data.contractReceiptFixedFeeCents ?? data.efiReceiptFixedFeeCents ?? null,
    bps: data.contractReceiptFeeBps ?? data.efiReceiptFeeBps ?? null,
  };
}

/** The published backend only knows efiReceipt*, so Efí keeps them; newer providers use the neutral fields. */
function contractFeeFields(provider: WalletProviderCode, fixed: number, bps: number) {
  return provider === "EFI" ? { efiReceiptFixedFeeCents: fixed, efiReceiptFeeBps: bps }
    : { contractReceiptFixedFeeCents: fixed, contractReceiptFeeBps: bps };
}

export function LiveWalletControlsDialog(props: Props) {
  const { adminId, poolId, name, onClose, restoreFocus, onChange } = props;
  const [open, setOpen] = useState(true);
  const [review, setReview] = useState<LiveWalletControlDraft | null>(null);
  const [failure, setFailure] = useState("");
  const draft = useRef<LiveWalletControlDraft | null>(null);
  const query = useQuery({
    queryKey: ["admin-live-pool-accounts", adminId, "controls", poolId],
    queryFn: ({ signal }) => livePoolControls.wallet(poolId, signal),
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });

  if (review) return (
    <IntegrationConfirmationDialog
      scope={"live-wallet-controls:" + poolId}
      title="Confirmar configuração da carteira"
      description="Confirme sua identidade para aplicar estas permissões."
      completed="Carteira atualizada"
      retryExpiredConfirmation
      options={() => livePoolControls.options(review)}
      apply={async (proof, prepared) => {
        setFailure("");
        try {
          const authorization = prepared ?? await livePoolControls.options(review);
          return await livePoolControls.apply(review, authorization.confirmation, proof);
        } catch (error) {
          if (!("sessionConfirmation" in proof && isExpiredOperationConfirmation(error)) &&
              (!(error instanceof ApiError) || !["INTEGRATION_CODE_REJECTED", "INTEGRATION_PASSKEY_REJECTED"].includes(error.code ?? ""))) {
            setFailure(error instanceof ApiError ? wooviErrorMessages[error.code ?? ""] || error.message || interErrorMessages[error.code ?? ""] || efiErrorMessages[error.code ?? ""] || "Não foi possível salvar."
              : error instanceof Error ? error.message : "Não foi possível salvar.");
          }
          throw error;
        }
      }}
      onClose={onClose} restoreFocus={restoreFocus} onSuccess={onChange}>
      <div className="grid gap-2 rounded-lg border border-border bg-muted/40 p-4 text-sm">
        <h3 className="wrap-anywhere font-semibold">{name}</h3>
        <p>Recebimentos {review.receives ? "habilitados" : "pausados"}</p>
        <p>Saques {review.withdraws ? "habilitados" : "pausados"}</p>
        {review.withdraws && <p className="tabular-nums">Tarifa por saque {formatCentsToBrl(review.feeLimit ?? 0)}</p>}
        {review.receives && (review.contractReceiptFixedFeeCents ?? review.efiReceiptFixedFeeCents) !== undefined && (
          <p className="tabular-nums">Tarifa contratada por recebimento {formatCentsToBrl(review.contractReceiptFixedFeeCents ?? review.efiReceiptFixedFeeCents ?? 0)} + {percent.format((review.contractReceiptFeeBps ?? review.efiReceiptFeeBps ?? 0) / 10_000)}</p>
        )}
        {review.receives && review.contractReceiptMinFeeCents !== undefined && review.contractReceiptMaxFeeCents !== undefined && (
          <p className="tabular-nums">Tarifa por recebimento entre {formatCentsToBrl(review.contractReceiptMinFeeCents)} e {formatCentsToBrl(review.contractReceiptMaxFeeCents)}</p>
        )}
      </div>
      {failure && <OperationFailure message={failure} />}
    </IntegrationConfirmationDialog>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className={cn("max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-y-auto",
        query.data?.providerCode === "MERCADO_PAGO" ? "gap-5 p-5 sm:max-w-xl sm:p-6" : "sm:max-w-lg")}
        onCloseAutoFocus={event => {
          event.preventDefault();
          if (draft.current) {
            setReview(draft.current);
            draft.current = null;
          } else {
            restoreFocus();
            onClose();
          }
        }}>
        <DialogHeader className="text-left">
          <DialogTitle>Configurar carteira</DialogTitle>
          <DialogDescription className="wrap-anywhere">{name}</DialogDescription>
        </DialogHeader>
        {query.isFetching && !query.isFetchedAfterMount ? <Skeleton aria-label="Carregando configurações" className="h-40 w-full" /> : query.data ? (
          <WalletSettingsForm poolId={poolId} data={query.data} onCancel={() => setOpen(false)}
            onReview={value => { draft.current = value; setOpen(false); }} />
        ) : (
          <Button type="button" variant="outline" onClick={() => void query.refetch()}>Tentar carregar novamente</Button>
        )}
      </DialogContent>
    </Dialog>
  );
}

function WalletSettingsForm({ poolId, data, onReview, onCancel }: {
  poolId: string; data: Controls; onReview: (draft: LiveWalletControlDraft) => void; onCancel: () => void;
}) {
  const id = useId();
  const [receives, setReceives] = useState(data.receives);
  const provider = data.providerCode;
  const providerLabel = walletProviderLabels[provider];
  const efi = provider === "EFI";
  const inter = provider === "INTER";
  const mercadoPago = provider === "MERCADO_PAGO";
  const woovi = provider === "WOOVI";
  const pagBank = provider === "PAGBANK";
  const contract = providerIn(contractFeeProviders, provider);
  const mtls = providerIn(mtlsWebhookProviders, provider);
  const withdrawalsSupported = data.withdrawalsSupported !== false;
  const fees = contractFees(data);
  const [withdraws, setWithdraws] = useState(withdrawalsSupported && data.withdraws);
  const [signatureConfirmed, setSignatureConfirmed] = useState(data.mercadoPagoSignatureConfirmed === true);
  const canEnableWithdrawals = withdrawalsSupported && (!mercadoPago || signatureConfirmed);
  // Woovi starts from the usual contract: 0,80% with R$ 0,50 to R$ 5,00 per receipt and R$ 1,00 per withdrawal.
  const [feeLimit, setFeeLimit] = useState(data.feeLimit ?? (woovi ? 100 : 0));
  const [receiptFixedFee, setReceiptFixedFee] = useState(fees.fixed ?? 0);
  const [receiptMinFee, setReceiptMinFee] = useState(data.contractReceiptMinFeeCents ?? 50);
  const [receiptMaxFee, setReceiptMaxFee] = useState(data.contractReceiptMaxFeeCents ?? 500);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const eventsToken = String(form.get("eventsToken") ?? "").trim() || undefined;
    const validationToken = String(form.get("validationToken") ?? "").trim() || undefined;
    const percentage = String(form.get("receiptPercentage") ?? "").trim();
    const webhookConfirmed = form.get("mercadoPagoWebhookConfirmed") === "on";
    if (mercadoPago && (receives || withdraws) && !data.eventsUrl) {
      setError("Configure MERCADO_PAGO_WEBHOOK_ORIGIN no backend com a origem HTTPS pública da API.");
      return;
    }
    if (mercadoPago && receives && !webhookConfirmed) {
      setError("Confirme a configuração do webhook Order para habilitar o recebimento Pix.");
      return;
    }
    if (contract && receives && !/^\d{1,2}(?:[.,]\d{1,2})?$/.test(percentage)) {
      setError(`Informe o percentual contratado ${efi || woovi ? "na " + providerLabel : "no " + providerLabel}, com até duas casas decimais.`);
      return;
    }
    if (woovi && receives && receiptMinFee > receiptMaxFee) {
      setError("A tarifa mínima por recebimento não pode ser maior que a máxima.");
      return;
    }
    if (woovi && (receives || withdraws) && !data.eventsUrl) {
      setError("Configure a origem HTTPS do webhook da Woovi no servidor para habilitar a carteira.");
      return;
    }
    if (pagBank && receives && !data.eventsUrl) {
      setError("Configure a origem HTTPS do webhook do PagBank no servidor para habilitar recebimentos.");
      return;
    }
    const result = liveWalletControlDraft.safeParse({ poolId, receives, withdraws: canEnableWithdrawals && withdraws,
      feeLimit: canEnableWithdrawals && withdraws ? feeLimit : undefined, eventsToken, validationToken,
      ...(mercadoPago && { mercadoPagoWebhookConfirmed: webhookConfirmed, mercadoPagoSignatureConfirmed: signatureConfirmed,
        mercadoPagoCredentialVersion: data.credentialVersion }),
      ...(contract && receives && contractFeeFields(provider, receiptFixedFee, Math.round(Number(percentage.replace(",", ".")) * 100))),
      ...(woovi && receives && { contractReceiptMinFeeCents: receiptMinFee, contractReceiptMaxFeeCents: receiptMaxFee }) });
    if (mtls && (receives || withdraws) && !data.eventsUrl) {
      setError(`Configure o endereço mTLS ${efi ? "da Efí" : "do " + providerLabel} no servidor para habilitar a carteira.`);
      return;
    }
    if (!result.success || (!contract && (((receives || withdraws) && !data.eventsConfigured && !eventsToken) ||
        (withdraws && !data.validationConfigured && !validationToken) || (eventsToken && eventsToken === validationToken)))) {
      setError("Confira os tokens configurados. Use tokens distintos, de 32 a 255 caracteres, para eventos e validação de saques.");
      return;
    }
    onReview(result.data);
  }

  const checkboxRow = cn("flex items-center gap-3 text-sm", mercadoPago ? "min-h-11" : "min-h-8");
  const receivePermission = <label className={checkboxRow}>
    <Checkbox checked={receives} onChange={event => setReceives(event.currentTarget.checked)} />
    {mercadoPago ? "Habilitar recebimentos" : "Receber Pix"}
  </label>;
  const withdrawPermission = <label className={checkboxRow}>
    <Checkbox checked={canEnableWithdrawals && withdraws} disabled={!canEnableWithdrawals}
      aria-describedby={canEnableWithdrawals ? undefined : id + "-withdraw-help"}
      onChange={event => setWithdraws(event.currentTarget.checked)} />
    {mercadoPago ? "Habilitar saques" : "Saques Pix"}
  </label>;
  const withdrawalFee = canEnableWithdrawals && withdraws && <div className="grid gap-2">
    <div className="flex items-center gap-1">
      <label htmlFor={id + "-fee"} className="text-sm font-medium">
        {mercadoPago ? "Tarifa por saque" : efi || woovi ? `Tarifa contratada por saque na ${providerLabel}`
          : contract ? `Tarifa contratada por saque no ${providerLabel}` : "Tarifa máxima por saque"}
      </label>
      {!contract && <HelpTooltip label="Sobre a tarifa máxima por saque">
        Teto usado para conferir o custo do provedor antes de enviar o saque pela carteira.
        Em operações com tarifa única, o custo é tratado na conciliação do Slopay.
      </HelpTooltip>}
    </div>
    <CurrencyInput id={id + "-fee"} valueInCents={feeLimit} maxInCents={100000} onValueChange={setFeeLimit} />
  </div>;
  const receiptFees = contract && receives && <div className="grid gap-3">
    {!mercadoPago && <p className="text-pretty text-sm text-muted-foreground">Informe os valores da tarifa de recebimento do contrato da carteira {providerLabel}.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="grid gap-2">
        <label htmlFor={id + "-receipt-fixed"} className="text-sm font-medium">Tarifa fixa</label>
        <CurrencyInput id={id + "-receipt-fixed"} valueInCents={receiptFixedFee} maxInCents={100000} onValueChange={setReceiptFixedFee} />
      </div>
      <div className="grid gap-2">
        <label htmlFor={id + "-receipt-percent"} className="text-sm font-medium">Tarifa percentual (%)</label>
        <Input id={id + "-receipt-percent"} name="receiptPercentage" inputMode="decimal" required maxLength={5} className="tabular-nums"
          defaultValue={fees.bps == null ? (woovi ? "0,80" : "") : String(fees.bps / 100).replace(".", ",")}
          placeholder="0,00" />
      </div>
      {woovi && <>
        <div className="grid gap-2">
          <label htmlFor={id + "-receipt-min"} className="text-sm font-medium">Tarifa mínima</label>
          <CurrencyInput id={id + "-receipt-min"} valueInCents={receiptMinFee} maxInCents={100000} onValueChange={setReceiptMinFee} />
        </div>
        <div className="grid gap-2">
          <label htmlFor={id + "-receipt-max"} className="text-sm font-medium">Tarifa máxima</label>
          <CurrencyInput id={id + "-receipt-max"} valueInCents={receiptMaxFee} maxInCents={100000} onValueChange={setReceiptMaxFee} />
        </div>
      </>}
    </div>
  </div>;

  return (
    <TooltipProvider delayDuration={150}>
      <form onSubmit={submit} onChange={() => setError("")} className={cn("grid min-w-0", mercadoPago ? "gap-5" : "gap-4")}>
        {mercadoPago ? <>
          <fieldset className="grid min-w-0 gap-4 rounded-lg border border-border px-4 pb-4 pt-1 sm:px-5">
            <legend className="px-1 text-balance text-sm font-semibold">Recebimento Pix</legend>
            <div className="grid gap-2">{receivePermission}{receiptFees}</div>
            <div className="grid min-w-0 gap-2 border-t border-border pt-4">
              <p className="text-sm font-medium">{data.eventsUrl ? "Webhook Order" : "Caminho do webhook Order"}</p>
              <CopyableAddress id={id + "-mp-webhook"} value={data.eventsUrl ?? data.eventsPath} compact
                copiedMessage={data.eventsUrl ? "Endereço do webhook copiado." : "Caminho do webhook copiado."} />
              {!data.eventsUrl && <p className="text-pretty text-xs text-muted-foreground">
                Configure <code className="wrap-anywhere">MERCADO_PAGO_WEBHOOK_ORIGIN</code> no backend para exibir a URL completa.
              </p>}
              <div className="flex items-center gap-1">
                <label className={checkboxRow}>
                  <Checkbox name="mercadoPagoWebhookConfirmed" defaultChecked={data.eventsConfigured} />
                  Webhook e assinatura configurados
                </label>
                <HelpTooltip label="Como configurar o webhook Order">
                  Cadastre a URL para o evento Order em produção no Mercado Pago. Salve a assinatura secreta em Trocar credenciais no SloPay.
                </HelpTooltip>
              </div>
            </div>
          </fieldset>
          <fieldset className="grid min-w-0 gap-3 rounded-lg border border-border px-4 pb-4 pt-1 sm:px-5">
            <legend className="px-1 text-balance text-sm font-semibold">Saque Pix</legend>
            <div className="grid gap-1">
              {withdrawPermission}
              {!canEnableWithdrawals && <p id={id + "-withdraw-help"} className="text-pretty text-xs text-muted-foreground">
                {data.mercadoPagoPublicKey ? "Confirme a liberação em Configurar Payouts." : "Chave pública de saques indisponível."}
              </p>}
            </div>
            {withdrawalFee}
            {data.mercadoPagoPublicKey && <details className="group min-w-0 rounded-lg border border-border">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                Configurar Payouts
                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" />
              </summary>
              <div className="grid min-w-0 gap-2 border-t border-border p-3">
                <p className="text-sm font-medium">Chave pública Ed25519</p>
                <CopyableAddress id={id + "-mp-key"} value={data.mercadoPagoPublicKey} copiedMessage="Chave pública copiada." compact />
                <label className={checkboxRow}>
                  <Checkbox checked={signatureConfirmed} onChange={event => {
                    const checked = event.currentTarget.checked;
                    setSignatureConfirmed(checked);
                    if (!checked) setWithdraws(false);
                  }} />
                  Payouts liberado e chave aprovada
                </label>
              </div>
            </details>}
          </fieldset>
          <div className="grid min-w-0 gap-2">
            <p className="text-sm font-medium">ID da carteira no SloPay</p>
            <CopyableAddress id={id + "-mp-wallet"} value={poolId} copiedMessage="ID da carteira copiado." compact />
          </div>
        </> : <fieldset className="grid gap-3 rounded-lg border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Permissões</legend>
          {receivePermission}
          {withdrawPermission}
          {!withdrawalsSupported && <p id={id + "-withdraw-help"} className="text-pretty text-sm text-muted-foreground">
            Esta carteira não oferece saque via API.
          </p>}
          {withdrawalFee}
          {receiptFees}
        </fieldset>}
        {!mercadoPago && (pagBank ? (
          <div className="grid min-w-0 gap-2 text-sm">
            <p className="font-medium">Webhook Pix do PagBank</p>
            {data.eventsUrl ? <>
              <CopyableAddress id={id + "-pagbank-webhook"} value={data.eventsUrl} />
              <p className="text-pretty text-muted-foreground">O Slopay inclui esse endereço em cada cobrança para receber a confirmação do PagBank.</p>
            </> : <p className="text-pretty text-muted-foreground">Endereço HTTPS do webhook pendente no servidor.</p>}
          </div>
        ) : woovi ? (
          <div className="grid min-w-0 gap-2 text-sm">
            <p className="font-medium">Webhook da Woovi</p>
            {data.eventsUrl ? <CopyableAddress id={id + "-woovi-webhook"} value={data.eventsUrl} />
              : <p className="text-pretty text-muted-foreground">Origem HTTPS do webhook pendente no servidor. Sem ela, a carteira não pode ser habilitada.</p>}
            <p role="status" className="text-pretty text-muted-foreground">
              {data.wooviWebhookConfigured ? "Webhook registrado na Woovi."
                : "Ao salvar com recebimentos ou saques habilitados, o Slopay registra este webhook na Woovi."}
            </p>
          </div>
        ) : inter ? (
          <MtlsWebhook id={id + "-inter-webhook"} of="do Inter" target="na chave Pix e no webhook de pagamentos do Inter"
            url={data.eventsUrl ?? null} path={data.eventsPath} />
        ) : efi ? (
          <MtlsWebhook id={id + "-efi-webhook"} of="da Efí" target="na chave Pix da carteira na Efí"
            url={data.eventsUrl ?? null} path={data.eventsPath} />
        ) : <>
        <p className="text-pretty text-sm text-muted-foreground">Use a URL pública do backend, seguida dos caminhos abaixo, na configuração da carteira no provedor.</p>
        <WalletTokenField id={id + "-events"} name="eventsToken" label="Token do webhook de eventos" tokenLabel="do webhook de eventos"
          path={data.eventsPath} configured={data.eventsConfigured} required={(receives || withdraws) && !data.eventsConfigured} onGenerate={() => setError("")}>
          No provedor, abra <strong>Integrações → Webhooks → Criar Webhook</strong>. Use a URL pública do backend com o caminho deste campo.
          Cole o mesmo valor em <strong>Token de autenticação</strong>. Esse webhook avisa o Slopay sobre pagamentos, estornos e transferências.
          Para receber retenções de MED, inclua os eventos <code>BALANCE_VALUE_BLOCKED</code> e <code>BALANCE_VALUE_UNBLOCKED</code>.
        </WalletTokenField>
        {data.validationPath && <WalletTokenField id={id + "-validation"} name="validationToken" label="Token da validação de saques" tokenLabel="da validação de saques"
          path={data.validationPath} configured={data.validationConfigured} required={withdraws && !data.validationConfigured} onGenerate={() => setError("")}>
          No provedor, abra <strong>Integrações → Mecanismos de segurança</strong> e configure a validação de saques.
          Use o caminho deste campo e cole o mesmo valor em <strong>Token de autenticação</strong>. Use um token diferente do webhook de eventos.
        </WalletTokenField>}
        </>)}
        {mercadoPago ? error && <p role="alert" className="text-pretty text-sm text-destructive">{error}</p> : <ToastNotice message={error} />}
        <DialogFooter className={mercadoPago ? "gap-2 border-t border-border pt-4 sm:space-x-0" : undefined}>
          <Button type="button" variant="ghost" className="h-11" onClick={onCancel}>Cancelar</Button>
          <Button type="submit" className="h-11">Revisar configuração</Button>
        </DialogFooter>
      </form>
    </TooltipProvider>
  );
}

function WalletTokenField({ id, name, label, tokenLabel, path, configured, required, onGenerate, children }: {
  id: string; name: "eventsToken" | "validationToken"; label: string; tokenLabel: string; path: string;
  configured: boolean; required: boolean; onGenerate: () => void; children: ReactNode;
}) {
  const [value, setValue] = useState("");
  const toastId = id + "-feedback";

  function generate() {
    try {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      // Separate hexadecimal pairs so a generated token has no long runs of digits or repeated letters.
      setValue(Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("-"));
      onGenerate();
      toast.success("Token gerado. Use o botão de cópia para configurar no provedor.", { id: toastId });
    } catch {
      toast.error("Não foi possível gerar o token neste navegador.", { id: toastId });
    }
  }

  async function copy() {
    const token = value.trim();
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      toast.success("Token copiado.", { id: toastId });
    } catch {
      toast.error("O navegador bloqueou a cópia do token.", { id: toastId });
    }
  }

  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex min-w-0 items-center gap-1">
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        <HelpTooltip label={"Como configurar o token " + tokenLabel + " no provedor"}>{children}</HelpTooltip>
      </div>
      <code id={id + "-path"} className="select-all wrap-anywhere text-xs text-muted-foreground">{path}</code>
      <InputGroup>
        <InputGroupInput id={id} name={name} type="password" autoComplete="new-password" minLength={32} maxLength={255}
          spellCheck={false} required={required} placeholder={configured ? "Configurado" : undefined}
          aria-describedby={id + "-path"} value={value} onChange={event => setValue(event.currentTarget.value)} />
        <InputGroupAddon>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="sm" className="px-2 text-muted-foreground"
                aria-label={"Gerar token " + tokenLabel} onClick={generate}>
                <Shuffle data-icon="inline-start" aria-hidden="true" />Gerar
              </Button>
            </TooltipTrigger>
            <TooltipContent className="motion-reduce:animate-none">Gerar token aleatório</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="iconSm" className="text-muted-foreground"
                aria-label={"Copiar token " + tokenLabel} disabled={!value.trim()} onClick={() => void copy()}>
                <Copy aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent className="motion-reduce:animate-none">Copiar token</TooltipContent>
          </Tooltip>
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
}

/** `of` carries the article ("do Inter", "da Efí"); `target` says where the backend registers the address. */
function MtlsWebhook({ id, of, target, url, path }: { id: string; of: string; target: string; url: string | null; path: string }) {
  return (
    <div className="grid min-w-0 gap-2 text-sm">
      <div className="flex min-w-0 items-center gap-1">
        <p className="font-medium">Webhook Pix {of}</p>
        <HelpTooltip label={"Como funciona o webhook " + of}>
          Ao salvar com recebimentos ou saques habilitados, o Slopay registra este endereço {target}.
          O servidor precisa aceitar o certificado de cliente {of} (mTLS) neste endereço.
        </HelpTooltip>
      </div>
      {!url && <p className="text-pretty text-muted-foreground">Endereço mTLS pendente no servidor. Sem ele, a carteira não pode ser habilitada.</p>}
      <CopyableAddress id={id} value={url ?? path} />
    </div>
  );
}
