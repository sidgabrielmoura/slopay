"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrazilianInput } from "@/components/ui/brazilian-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GlideSelect } from "@/components/ui/glide-select";
import { Input } from "@/components/ui/input";
import { OperationFailure } from "@/components/ui/loading-indicator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { SkeletonReveal } from "@/components/ui/skeleton-reveal";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import type { IntegrationProof } from "@/features/integrations/integration-proof";
import { ApiError } from "@/lib/api-client";
import { readEfiWalletCredentials } from "../admin-efi-credentials";
import { InterFieldError, interFieldFromIssue, interFieldMessages, readInterWalletCredentials } from "../admin-inter-credentials";
import {
  mercadoPagoCredentialsHelp, mercadoPagoErrorMessages, mercadoPagoFieldMessages, mercadoPagoPublicUrlNotice, mercadoPagoWebhookHelp,
  mercadoPagoWebhookSecret, mercadoPagoWebhookSecretChangeHelp,
  readMercadoPagoCredentials, type MercadoPagoField,
} from "../admin-mercado-pago-credentials";
import {
  asaasPoolDraft, efiPoolDraft, interPoolDraft, mercadoPagoPoolDraft, pagBankPoolDraft, wooviPoolDraft, pagBankPayoutDraft, poolAccounts, poolDraftProvider, poolModeLabels,
  poolOperationLabels, poolOperationMode, type PagBankPayoutDraft, type PoolRoutingConfigInput,
  type LivePoolPolicyInput, type PoolAccount, type PoolAccountChoice, type PoolAccountInput, type PoolCreateResult, type PoolMode, type PoolOwner,
} from "../admin-pool-accounts";
import { livePoolControls } from "../admin-live-pool-accounts";
import { parseWalletProvider, walletProviderLabels, type WalletProviderCode } from "@/lib/payment-providers";
import { retryAdminRead } from "../admin-query";
import { CompanyField } from "./company-display";
import { EfiWalletFields } from "./efi-wallet-fields";
import { walletIdentifierCopy } from "./admin-live-pool-accounts";
import { InterWalletFields } from "./inter-wallet-fields";
import { TextSoft } from "@/components/ui/transitions";
import { HelpTooltip } from "@/components/ui/help-tooltip";
import { SecretInput } from "@/components/ui/secret-input";
import { CopyableAddress } from "./copyable-address";
import {
  readWooviCredentials, wooviCredentialsHelp, wooviErrorMessages, wooviFieldMessages, wooviWebhookInstructions,
} from "../admin-woovi-credentials";

const poolDrafts = { ASAAS: asaasPoolDraft, EFI: efiPoolDraft, INTER: interPoolDraft,
  MERCADO_PAGO: mercadoPagoPoolDraft, PAGBANK: pagBankPoolDraft, WOOVI: wooviPoolDraft } satisfies Record<WalletProviderCode, unknown>;

/** Result line of a sandbox registration whose provider has no webhook token. */
const pollingNotice: Record<WalletProviderCode, string> = {
  ASAAS: "As cobranças desta carteira são confirmadas por consulta ao provedor.",
  EFI: "As cobranças desta carteira são confirmadas por consulta à Efí Homologação.",
  INTER: "As cobranças desta carteira são confirmadas por consulta ao sandbox do Inter.",
  MERCADO_PAGO: "O Mercado Pago aprova automaticamente as cobranças de teste desta carteira.",
  PAGBANK: "O PagBank confirma cobranças conforme o valor no Sandbox. O SloPay verifica a situação na API do provedor.",
  WOOVI: "As cobranças desta carteira são confirmadas por consulta à Woovi Sandbox.",
};

/** Sandbox withdrawals leave from one pool wallet where the merchant has balance, as in production. */
const sandboxWithdrawalHint = "No sandbox, o saque sai da carteira bolsão onde o lojista tem saldo, com preferência pelas carteiras do roteamento atual.";

/** Provider limits that decide whether a sandbox withdrawal can complete. */
const sandboxWithdrawalNotes: Partial<Record<WalletProviderCode, ReactNode>> = {
  EFI: <>Na Homologação da Efí, só a chave <code className="wrap-anywhere">efipay@sejaefi.com.br</code> recebe saque, e só Pix de até R$ 10,00 é confirmado.</>,
  INTER: <>Para saques, a aplicação de teste do Inter precisa dos escopos <code>pagamento-pix.write</code> e <code>pagamento-pix.read</code>.</>,
};

type DialogCallbacks = { onClose: () => void; restoreFocus: () => void; onChange: () => void };
const modes = Object.entries(poolModeLabels).map(([value, label]) => ({ value, label }));
const descriptions: Record<PoolMode, string> = {
  RANDOM: "Participam do sorteio todas as contas elegíveis.",
  FIXED: "As novas operações usam exclusivamente a conta escolhida.",
  RESTRICTED: "Participam do sorteio apenas as contas elegíveis selecionadas abaixo.",
};

function EditDialog({ open, close, finishClose, title, description, review, children, disabled }: {
  open: boolean; close: () => void; finishClose: () => void;
  title: string; description: string; review: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode; disabled?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-auto sm:max-w-lg"
        onCloseAutoFocus={(event) => { event.preventDefault(); finishClose(); }}>
        <DialogHeader className="text-left">
          <DialogTitle className="text-balance">{title}</DialogTitle>
          <DialogDescription className="text-pretty">{description}</DialogDescription>
        </DialogHeader>
        <form className="grid min-w-0 gap-4" onSubmit={review}>
          {children}
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button type="button" variant="outline" className="h-11" onClick={close}>Cancelar</Button>
            <Button type="submit" className="h-11" disabled={disabled}>Revisar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function useFailure(onChange: () => void) {
  const [failure, setFailure] = useState("");
  async function attempt<T>(action: () => Promise<T>): Promise<T> {
    setFailure("");
    try {
      return await action();
    } catch (error) {
      if (error instanceof ApiError) {
        if (!["INTEGRATION_CODE_REJECTED", "INTEGRATION_PASSKEY_REJECTED"].includes(error.code ?? "")) {
          const message = mercadoPagoErrorMessages[error.code ?? ""] ?? wooviErrorMessages[error.code ?? ""] ?? error.message;
          setFailure(error.status === 409 ? `${message} Feche a confirmação e confira os dados atualizados.` : message);
        }
        if (error.status === 409) onChange();
      } else {
        setFailure("Não foi possível confirmar a operação. Confira a configuração atual antes de tentar novamente.");
      }
      throw error;
    }
  }
  return { failure, attempt };
}

export function PoolRegistrationDialog({ registrationProviders, onClose, restoreFocus, onChange }:
  DialogCallbacks & { registrationProviders: WalletProviderCode[] }) {
  const id = useId();
  const [open, setOpen] = useState(true);
  const [provider, setProvider] = useState<WalletProviderCode>(registrationProviders[0] ?? "ASAAS");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<{ field: string; message: string; attempt: number }>();
  const attempts = useRef(0);
  const fail = (field: string, message: string) => setError({ field, message, attempt: ++attempts.current });
  const [draft, setDraft] = useState<{ name: string; walletId: string; customerId?: string; provider: WalletProviderCode }>();
  const [result, setResult] = useState<PoolCreateResult>();
  const prepared = useRef<PoolAccountInput>(null);
  const { attempt, failure } = useFailure(onChange);
  const providerOptions = registrationProviders.map(value => ({ value, label: walletProviderLabels[value] }));
  const canSubmit = registrationProviders.includes(provider);

  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reading || !canSubmit) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    let input: unknown = Object.fromEntries(form);
    setError(undefined);
    if (provider === "MERCADO_PAGO") {
      input = { provider, name: form.get("name"), walletId: form.get("walletId"), mercadoPago: readMercadoPagoCredentials(form) };
    }
    if (provider === "WOOVI") {
      input = { provider, name: form.get("name"), walletId: form.get("walletId"), woovi: readWooviCredentials(form) };
    }
    if (provider === "PAGBANK") {
      input = { provider, name: form.get("name"), pagBank: { accessToken: form.get("accessToken"), proofOrderId: form.get("proofOrderId") } };
    }
    if (provider === "EFI" || provider === "INTER") {
      setReading(true);
      try {
        const identity = { provider, name: form.get("name"), walletId: form.get("walletId") };
        input = provider === "EFI" ? { ...identity, efi: await readEfiWalletCredentials(form) }
          : { ...identity, inter: await readInterWalletCredentials(form) };
      } catch (error) {
        const field = error instanceof InterFieldError ? error.field : "certificate";
        fail(field, error instanceof Error ? error.message : "Confira o certificado da Efí.");
        (element.elements.namedItem(field) as HTMLInputElement | null)?.focus();
        return;
      } finally {
        setReading(false);
      }
    }
    const data = poolDrafts[provider].safeParse(input);
    if (!data.success) {
      const [section, key] = data.error.issues[0]?.path ?? [];
      const field = String(section === "efi" ? key ?? "clientId" : section === "inter" ? interFieldFromIssue(key)
        : section === "mercadoPago" ? (key === "webhookSecret" ? "webhookSecret" : "accessToken")
        : section === "pagBank" ? key ?? "accessToken" : section === "woovi" ? "appId" : section ?? "name");
      const message = section === "inter" ? interFieldMessages[interFieldFromIssue(key)]
        : section === "mercadoPago" ? mercadoPagoFieldMessages[field as MercadoPagoField]
        : section === "pagBank" ? (field === "proofOrderId" ? "Informe o ID do pedido Pix de teste com o prefixo ORDE_." : "Confira o token de autenticação do PagBank Sandbox.")
        : section === "woovi" ? wooviFieldMessages.appId
        : field === "walletId" && provider === "WOOVI" ? wooviFieldMessages.walletId
        : field === "walletId" && provider === "MERCADO_PAGO" ? mercadoPagoFieldMessages.walletId
        : field === "walletId" ? (provider === "ASAAS" ? "Informe o ID da carteira no formato UUID." : "Informe uma chave Pix de teste no formato UUID.")
        : field === "customerId" ? "Informe o ID do pagador com o prefixo cus_."
        : field === "apiKey" ? "Confira o formato da chave de API do provedor."
        : section === "efi" ? "Confira as credenciais de Homologação da Efí."
        : "Informe um nome válido para a conta.";
      fail(field, message);
      const input = element.elements.namedItem(field);
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }
    prepared.current = data.data;
    setOpen(false);
  }

  function reviewedInput() {
    if (!prepared.current) throw new Error("Revise os dados da carteira novamente.");
    return prepared.current;
  }

  if (draft) return (
    <IntegrationConfirmationDialog
      scope={`pool-account:create:${draft.walletId}`}
      title="Confirmar cadastro da conta bolsão" description="Após a verificação no provedor, a conta será habilitada para o roteamento."
      completed="Conta bolsão cadastrada" preventOutsideClose
      options={() => poolAccounts.registrationOptions(reviewedInput())}
      apply={(proof) => attempt(() => poolAccounts.register(reviewedInput(), proof))}
      onSuccess={(value) => { prepared.current = null; setResult(value); onChange(); }}
      onClose={() => { prepared.current = null; onClose(); }} restoreFocus={restoreFocus}
      resultContent={result && (draft.provider === "WOOVI" && result.webhookToken && result.account.webhookPath
        ? <WooviWebhook id={`${id}-result-webhook`} token={result.webhookToken} path={result.account.webhookPath} />
        : result.webhookToken && result.account.webhookPath
        ? <WebhookCredentials token={result.webhookToken} path={result.account.webhookPath} />
        : draft.provider === "MERCADO_PAGO" && result.account.webhookPath
        ? <MercadoPagoWebhook id={`${id}-result-webhook`} path={result.account.webhookPath} />
        : <p className="text-pretty text-sm text-muted-foreground">{pollingNotice[draft.provider]}</p>)}>
      <dl className="grid min-w-0 gap-3 rounded-lg border border-border bg-muted/40 p-4">
        <CompanyField label="Conta">{draft.name}</CompanyField>
        <CompanyField label="Provedor">{walletProviderLabels[draft.provider]}</CompanyField>
        <CompanyField label={walletIdentifierCopy[draft.provider].label}>{draft.walletId}</CompanyField>
        {draft.customerId && <CompanyField label="ID do pagador">{draft.customerId}</CompanyField>}
      </dl>
      {failure && <OperationFailure message={failure} />}
    </IntegrationConfirmationDialog>
  );

  function invalid(field: string) {
    return error?.field === field ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : undefined;
  }

  return (
    <EditDialog open={open} close={() => { if (!reading) setOpen(false); }} title="Cadastrar conta bolsão"
      description="Selecione o provedor da conta que será usada nos recebimentos de teste."
      disabled={reading || !canSubmit}
      review={review} finishClose={() => {
        const value = prepared.current;
        if (!value) { restoreFocus(); onClose(); return; }
        setDraft({ name: value.name, walletId: "pagBank" in value ? value.pagBank.proofOrderId : value.walletId, provider: poolDraftProvider(value),
          customerId: "customerId" in value ? value.customerId : undefined });
      }}>
      <div className="grid gap-2">
        <label htmlFor={`${id}-provider`} className="text-sm font-medium">Provedor</label>
        <GlideSelect id={`${id}-provider`} className="w-full" size="lg" options={providerOptions} value={provider} required disabled={reading}
          onChange={value => { const next = parseWalletProvider(value); if (!next) return; setProvider(next); setError(undefined); }} />
      </div>
      <div className="grid gap-2">
        <label htmlFor={`${id}-name`} className="text-sm font-medium">Nome da conta</label>
        <Input id={`${id}-name`} className="h-11" name="name" maxLength={100} placeholder="Ex. Operação Norte" required {...invalid("name")} />
      </div>
      {provider !== "PAGBANK" && <div className="grid gap-2">
        <label htmlFor={`${id}-wallet`} className="text-sm font-medium">
          <TextSoft text={provider === "ASAAS" ? "ID da carteira do provedor" : walletIdentifierCopy[provider].label} />
        </label>
        <Input key={provider} id={`${id}-wallet`} className="h-11 font-mono tabular-nums" name="walletId" autoComplete="off" spellCheck={false}
          {...(provider === "MERCADO_PAGO" ? { inputMode: "numeric", maxLength: 19 } : provider === "WOOVI" ? { maxLength: 24 } : { maxLength: 36 })}
          required aria-describedby={provider === "ASAAS" ? undefined : `${id}-wallet-help`} {...invalid("walletId")} />
        {provider !== "ASAAS" && <p id={`${id}-wallet-help`} className="text-pretty text-sm text-muted-foreground">
          <TextSoft text={provider === "INTER" ? "Use uma chave Pix aleatória da conta de sandbox do Inter, no formato UUID."
            : provider === "MERCADO_PAGO" ? "Use o ID numérico da conta vendedora de teste, sem zeros à esquerda."
            : provider === "WOOVI" ? "Em Contas → Detalhes da conta, copie o ID da conta, com 24 caracteres."
            : "Use uma chave Pix de teste no formato UUID."} />
        </p>}
      </div>}
      {provider === "PAGBANK" && <>
        <div className="grid gap-2">
          <label htmlFor={`${id}-access-token`} className="text-sm font-medium">Token de autenticação Sandbox</label>
          <SecretInput id={`${id}-access-token`} name="accessToken" revealLabel="token de autenticação" className="h-11 font-mono"
            maxLength={512} required aria-describedby={error?.field === "accessToken" ? `${id}-error` : `${id}-pagbank-token-help`}
            aria-invalid={error?.field === "accessToken"} />
          <p id={`${id}-pagbank-token-help`} className="text-pretty text-sm text-muted-foreground">No Portal do Desenvolvedor PagBank, abra a aba Tokens e copie o token de Sandbox.</p>
        </div>
        <div className="grid gap-2">
          <label htmlFor={`${id}-proof-order`} className="text-sm font-medium">ID do pedido Pix de teste</label>
          <Input id={`${id}-proof-order`} className="h-11 font-mono" name="proofOrderId" placeholder="ORDE_…" maxLength={41}
            autoComplete="off" spellCheck={false} required
            aria-describedby={error?.field === "proofOrderId" ? `${id}-error` : `${id}-pagbank-order-help`}
            aria-invalid={error?.field === "proofOrderId"} />
          <p id={`${id}-pagbank-order-help`} className="text-pretty text-sm text-muted-foreground">
            Crie um pedido Pix nessa conta com um comprador fictício cujo e-mail termine em @sandbox.pagseguro.com.br. Copie o ID do pedido retornado na emissão.
          </p>
        </div>
      </>}
      {provider === "INTER" && <InterWalletFields id={id} sandbox error={error} />}
      {provider === "WOOVI" && <div className="grid gap-2">
        <div className="flex min-w-0 items-center gap-1">
          <label htmlFor={`${id}-app-id`} className="text-sm font-medium">AppID</label>
          <HelpTooltip label="Onde encontrar: AppID e ID da conta Woovi">{wooviCredentialsHelp}</HelpTooltip>
        </div>
        <SecretInput id={`${id}-app-id`} name="appId" revealLabel="AppID" className="h-11 font-mono" required maxLength={512}
          aria-describedby={`${id}-app-id-help`} {...invalid("appId")} />
        <p id={`${id}-app-id-help`} className="text-pretty text-sm text-muted-foreground">{wooviCredentialsHelp}</p>
      </div>}
      {provider === "MERCADO_PAGO" && <>
        <div className="grid gap-2">
          <div className="flex min-w-0 items-center gap-1">
            <label htmlFor={`${id}-access-token`} className="text-sm font-medium">Access Token de teste</label>
            <HelpTooltip label="Onde encontrar: Access Token de teste">{mercadoPagoCredentialsHelp}</HelpTooltip>
          </div>
          <SecretInput id={`${id}-access-token`} name="accessToken" revealLabel="Access Token" className="h-11 font-mono" required
            maxLength={488} placeholder="APP_USR-…" aria-describedby={`${id}-access-token-help`} {...invalid("accessToken")} />
          <p id={`${id}-access-token-help`} className="text-pretty text-sm text-muted-foreground">{mercadoPagoCredentialsHelp}</p>
        </div>
        <div className="grid gap-2">
          <div className="flex min-w-0 items-center gap-1">
            <label htmlFor={`${id}-webhook-secret`} className="text-sm font-medium">Assinatura secreta do webhook <span className="font-normal text-muted-foreground">(opcional)</span></label>
            <HelpTooltip label="Onde encontrar: assinatura secreta do webhook">{mercadoPagoWebhookHelp}</HelpTooltip>
          </div>
          <SecretInput id={`${id}-webhook-secret`} name="webhookSecret" revealLabel="assinatura secreta" className="h-11 font-mono"
            maxLength={264} aria-describedby={`${id}-webhook-secret-help`} {...invalid("webhookSecret")} />
          <p id={`${id}-webhook-secret-help`} className="text-pretty text-sm text-muted-foreground">{mercadoPagoWebhookHelp}</p>
        </div>
      </>}
      {provider === "EFI" && <EfiWalletFields id={id} sandbox invalidField={error?.field} errorId={`${id}-error`} />}
      {provider === "ASAAS" && <>
        <div className="grid gap-2">
          <label htmlFor={`${id}-customer`} className="text-sm font-medium">ID do pagador de teste</label>
          <Input id={`${id}-customer`} className="h-11 font-mono" name="customerId" maxLength={64} placeholder="cus_…" autoComplete="off" spellCheck={false}
            required aria-describedby={`${id}-payer-help`} {...invalid("customerId")} />
          <p id={`${id}-payer-help`} className="text-pretty text-sm text-muted-foreground">Use um pagador fictício desta conta do provedor com notificações desativadas.</p>
        </div>
        <div className="grid gap-2">
          <label htmlFor={`${id}-key`} className="text-sm font-medium">Chave de API Sandbox</label>
          <Input id={`${id}-key`} className="h-11 font-mono" name="apiKey" type="password" maxLength={512} autoComplete="off" spellCheck={false}
            required {...invalid("apiKey")} />
        </div>
      </>}
      <div className="grid gap-1 rounded-lg border border-border bg-muted/40 p-3 text-pretty text-sm text-muted-foreground">
        <p>{provider === "PAGBANK" ? "Para habilitar saques, configure as credenciais de Payouts nesta carteira." : sandboxWithdrawalHint}</p>
        {sandboxWithdrawalNotes[provider] && <p>{sandboxWithdrawalNotes[provider]}</p>}
      </div>
      {/* Inter credential errors are shown next to their own field. */}
      {error && !(provider === "INTER" && error.field !== "walletId" && error.field !== "name") &&
        <p id={`${id}-error`} role="alert" className="text-pretty text-sm text-destructive">{error.message}</p>}
    </EditDialog>
  );
}

/** Woovi sandbox webhook: the path and the authorization token, shown only once. */
export function WooviWebhook({ id, token, path }: { id: string; token: string; path: string }) {
  return (
    <div className="grid w-full min-w-0 gap-3 rounded-lg border border-border p-4">
      <h3 className="text-balance font-medium">Configurar webhook na Woovi</h3>
      <p className="text-pretty text-sm text-muted-foreground">{wooviWebhookInstructions}</p>
      <div className="grid min-w-0 gap-1">
        <p className="text-sm font-medium">Caminho do webhook</p>
        <CopyableAddress id={`${id}-path`} value={path} copiedMessage="Caminho do webhook copiado." />
      </div>
      <div className="grid min-w-0 gap-1">
        <p className="text-sm font-medium">Token do cabeçalho Authorization</p>
        <CopyableAddress id={`${id}-token`} value={token} copiedMessage="Token do webhook copiado." />
      </div>
    </div>
  );
}

/** Mercado Pago sandbox webhook: the path to register in the application, with no token of its own. */
export function MercadoPagoWebhook({ id, path }: { id: string; path: string }) {
  return (
    <div className="grid w-full min-w-0 gap-3 rounded-lg border border-border p-4">
      <h3 className="text-balance font-medium">Configurar webhook no Mercado Pago</h3>
      <p className="text-pretty text-sm text-muted-foreground">
        Em Configuração de webhooks → Teste, use o endereço público do backend com o caminho abaixo e marque o evento Order (Mercado Pago).
      </p>
      <CopyableAddress id={id} value={path} copiedMessage="Caminho do webhook copiado." />
      <p className="text-pretty text-sm text-muted-foreground">{mercadoPagoPublicUrlNotice}</p>
    </div>
  );
}

function WebhookCredentials({ token, path }: { token: string; path: string }) {
  const [message, setMessage] = useState("");

  async function copyToken() {
    try {
      await navigator.clipboard.writeText(token);
      setMessage("Token copiado.");
    } catch {
      setMessage("Selecione o token para copiá-lo.");
    }
  }

  return (
    <div className="grid w-full min-w-0 gap-3 rounded-lg border border-border p-4">
      <h3 className="text-balance font-medium">Configurar webhook no provedor</h3>
      <p className="text-pretty text-sm text-muted-foreground">
        No ambiente de testes do provedor, abra Integrações → Webhooks. Use o endereço público do backend com o caminho abaixo e informe o token de autenticação.
      </p>
      <p className="text-pretty text-sm text-muted-foreground">O provedor envia o token no cabeçalho <code>asaas-access-token</code>. Este token aparece uma única vez.</p>
      <dl className="grid min-w-0 gap-3">
        <CompanyField label="Caminho do webhook"><code className="wrap-anywhere">{path}</code></CompanyField>
        <CompanyField label="Token do webhook">
          <code className="select-all wrap-anywhere">{token}</code>
        </CompanyField>
      </dl>
      <Button type="button" variant="outline" className="h-11 w-fit" onClick={() => void copyToken()}>
        <Copy aria-hidden="true" />Copiar token
      </Button>
      {message && <p className="text-sm text-muted-foreground" role="status">{message}</p>}
    </div>
  );
}

export function PoolStatusDialog({ account, onClose, restoreFocus, onChange }: DialogCallbacks & { account: PoolAccount }) {
  const active = !account.active;
  const { attempt, failure } = useFailure(onChange);
  return (
    <IntegrationConfirmationDialog
      scope={`pool-account:status:${account.id}:${active}`}
      title={active ? "Confirmar reativação" : "Confirmar pausa"}
      description={active ? "A carteira volta a operar conforme suas permissões e regras de roteamento." : "A carteira deixa de receber novas cobranças e saques enquanto estiver pausada."}
      completed={active ? "Conta reativada" : "Conta pausada"}
      options={() => poolAccounts.statusOptions(account.id, active)}
      apply={(proof) => attempt(() => poolAccounts.setStatus(account.id, active, proof))}
      onSuccess={onChange} onClose={onClose} restoreFocus={restoreFocus}>
      <dl className="grid min-w-0 gap-3 rounded-lg border border-border bg-muted/40 p-4">
        <CompanyField label="Conta">{account.name}</CompanyField>
        <CompanyField label="ID da carteira">{account.walletId}</CompanyField>
      </dl>
      {failure && <OperationFailure message={failure} />}
    </IntegrationConfirmationDialog>
  );
}

export function PoolRoutingConfigConfirmation({ account, draft, onClose, restoreFocus, onChange }:
  DialogCallbacks & { account: PoolAccount; draft: PoolRoutingConfigInput }) {
  const { attempt, failure } = useFailure(onChange);
  const changesDraw = "defaultRoutingEnabled" in draft;
  const value = changesDraw ? (draft.defaultRoutingEnabled ? "Ativado" : "Desativado") : poolOperationLabels[draft.operationMode];
  return (
    <IntegrationConfirmationDialog
      scope={`pool-account:routing-config:${account.id}:${changesDraw ? "default" : "operations"}:${value}`}
      title={changesDraw ? "Confirmar sorteio padrão" : "Confirmar operações da carteira"}
      description={changesDraw && !draft.defaultRoutingEnabled
        ? "A carteira ficará disponível para titulares que a selecionaram em Conta fixa ou Sorteio restrito."
        : "A configuração será usada na seleção da carteira para novas operações."}
      completed="Configuração salva"
      options={() => poolAccounts.routingConfigOptions(account.id, draft)}
      apply={(proof) => attempt(() => poolAccounts.setRoutingConfig(account.id, draft, proof))}
      onSuccess={onChange} onClose={onClose} restoreFocus={restoreFocus}>
      <dl className="grid min-w-0 gap-3 rounded-lg border border-border bg-muted/40 p-4">
        <CompanyField label="Carteira">{account.name}</CompanyField>
        <CompanyField label={changesDraw ? "Sorteio padrão" : "Operações permitidas"}>{value}</CompanyField>
      </dl>
      {failure && <OperationFailure message={failure} />}
    </IntegrationConfirmationDialog>
  );
}

const poolOperationOptions = poolOperationMode.options.map(value => ({ value, label: poolOperationLabels[value] }));

export function PoolOperationDialog({ account, onClose, restoreFocus, onChange }: DialogCallbacks & { account: PoolAccount }) {
  const id = useId();
  const [mode, setMode] = useState(account.operationMode);
  const [open, setOpen] = useState(true);
  const [review, setReview] = useState(false);
  const prepared = useRef(false);

  if (review) return <PoolRoutingConfigConfirmation account={account} draft={{ operationMode: mode }}
    onClose={onClose} restoreFocus={restoreFocus} onChange={onChange} />;

  return (
    <EditDialog open={open} close={() => setOpen(false)} title="Operações da carteira" description={account.name}
      disabled={mode === account.operationMode} review={(event) => {
        event.preventDefault();
        if (mode === account.operationMode) return;
        prepared.current = true;
        setOpen(false);
      }} finishClose={() => {
        if (prepared.current) { setReview(true); return; }
        restoreFocus();
        onClose();
      }}>
      <div className="grid min-w-0 gap-2">
        <label htmlFor={id} className="text-sm font-medium">Operações permitidas</label>
        <GlideSelect id={id} aria-label="Operações permitidas" size="lg" options={poolOperationOptions} required value={mode}
          onChange={value => setMode(poolOperationMode.parse(value))} />
      </div>
    </EditDialog>
  );
}

/** Saves or removes the webhook secret of a Mercado Pago wallet. The list does not say whether one is saved. */
export function PoolWebhookSecretDialog({ account, onClose, restoreFocus, onChange }: DialogCallbacks & { account: PoolAccount }) {
  const id = useId();
  const [open, setOpen] = useState(true);
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<{ webhookSecret: string | null }>();
  const [configured, setConfigured] = useState<boolean>();
  const prepared = useRef<{ webhookSecret: string | null }>(null);
  const { attempt, failure } = useFailure(onChange);

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (remove) {
      prepared.current = { webhookSecret: null };
      setOpen(false);
      return;
    }
    const field = event.currentTarget.elements.namedItem("webhookSecret");
    const secret = mercadoPagoWebhookSecret.safeParse(field instanceof HTMLInputElement ? field.value : "");
    if (!secret.success) {
      setError(mercadoPagoFieldMessages.webhookSecret);
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }
    prepared.current = { webhookSecret: secret.data };
    setOpen(false);
  }

  if (draft) return (
    <IntegrationConfirmationDialog
      scope={`pool-account:webhook-secret:${account.id}:${draft.webhookSecret === null ? "remove" : "save"}`}
      title={draft.webhookSecret === null ? "Confirmar remoção da assinatura" : "Confirmar assinatura do webhook"}
      description={draft.webhookSecret === null
        ? "Sem a assinatura, a carteira confere os pagamentos só por consulta ao Mercado Pago."
        : "A nova assinatura passa a validar os avisos do Mercado Pago desta carteira. O Access Token não muda."}
      completed={(configured ?? draft.webhookSecret !== null) ? "Assinatura salva" : "Assinatura removida"}
      options={() => poolAccounts.webhookSecretOptions(account.id, draft.webhookSecret)}
      apply={(proof) => attempt(() => poolAccounts.setWebhookSecret(account.id, draft.webhookSecret, proof))}
      onSuccess={(result) => { setConfigured(result.webhookSecretConfigured); onChange(); }}
      onClose={onClose} restoreFocus={restoreFocus}>
      <dl className="grid min-w-0 gap-3 rounded-lg border border-border bg-muted/40 p-4">
        <CompanyField label="Conta">{account.name}</CompanyField>
        <CompanyField label="Assinatura do webhook">{draft.webhookSecret === null ? "Remover" : "Substituir pela informada"}</CompanyField>
      </dl>
      {failure && <OperationFailure message={failure} />}
    </IntegrationConfirmationDialog>
  );

  return (
    <EditDialog open={open} close={() => setOpen(false)} title="Assinatura do webhook" description={account.name}
      review={review} finishClose={() => {
        if (prepared.current) { setDraft(prepared.current); prepared.current = null; return; }
        restoreFocus();
        onClose();
      }}>
      <div className="grid gap-2">
        <div className="flex min-w-0 items-center gap-1">
          <label htmlFor={`${id}-secret`} className="text-sm font-medium">Assinatura secreta do webhook</label>
          <HelpTooltip label="Onde encontrar: assinatura secreta do webhook">{mercadoPagoWebhookSecretChangeHelp}</HelpTooltip>
        </div>
        <SecretInput id={`${id}-secret`} name="webhookSecret" revealLabel="assinatura secreta" className="h-11 font-mono"
          maxLength={264} required={!remove} disabled={remove} aria-describedby={error ? `${id}-help ${id}-error` : `${id}-help`}
          aria-invalid={error ? true : undefined} onChange={() => setError("")} />
        <p id={`${id}-help`} className="text-pretty text-sm text-muted-foreground">{mercadoPagoWebhookSecretChangeHelp}</p>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <Checkbox checked={remove} onChange={(event) => { setRemove(event.currentTarget.checked); setError(""); }} />
        Remover assinatura
      </label>
      {error && <p id={`${id}-error`} role="alert" className="text-pretty text-sm text-destructive">{error}</p>}
    </EditDialog>
  );
}

const payoutFields = [
  { name: "apiKey", label: "API Key de Payouts", maxLength: 256 },
  { name: "secretKey", label: "Secret Key de Payouts", maxLength: 256 },
  { name: "proofReference", label: "Referência de um saque Pix de teste", maxLength: 64 },
  { name: "testPixKey", label: "Chave Pix de teste (e-mail)", maxLength: 77 },
  { name: "payeeName", label: "Nome do favorecido de teste", maxLength: 100 },
  { name: "payeeDocument", label: "CPF ou CNPJ do favorecido de teste", maxLength: 18 },
] as const;

export function PagBankPayoutDialog({ account, onClose, restoreFocus, onChange }: DialogCallbacks & { account: PoolAccount }) {
  const id = useId();
  const [open, setOpen] = useState(true);
  const [draft, setDraft] = useState<PagBankPayoutDraft>();
  const [invalid, setInvalid] = useState<string>();
  const prepared = useRef<PagBankPayoutDraft>(null);
  const { attempt, failure } = useFailure(onChange);

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const result = pagBankPayoutDraft.safeParse({ ...fields, payeeDocument: String(fields.payeeDocument ?? "").replace(/[./-]/g, "") });
    if (!result.success) {
      const field = String(result.error.issues[0]?.path[0] ?? "");
      setInvalid(field);
      const input = form.elements.namedItem(field);
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }
    prepared.current = result.data;
    setOpen(false);
  }

  if (draft) return (
    <IntegrationConfirmationDialog scope={`pool-account:pagbank-payout:${account.id}`}
      title="Confirmar configuração de saques" description="O Slopay consulta o saque de referência para verificar as credenciais de teste."
      completed="Saques de teste configurados"
      options={() => poolAccounts.pagBankPayoutOptions(account.id, draft)}
      apply={(proof) => attempt(() => poolAccounts.setPagBankPayout(account.id, draft, proof))}
      onSuccess={onChange} onClose={onClose} restoreFocus={restoreFocus}>
      <dl className="grid min-w-0 gap-3 rounded-lg border border-border bg-muted/40 p-4">
        <CompanyField label="Carteira">{account.name}</CompanyField>
        <CompanyField label="Chave Pix de teste">{draft.testPixKey}</CompanyField>
      </dl>
      {failure && <OperationFailure message={failure} />}
    </IntegrationConfirmationDialog>
  );

  return (
    <EditDialog open={open} close={() => setOpen(false)} title="Saques Pix no PagBank"
      description="Use as credenciais de Payouts do Sandbox e os dados de um favorecido de teste."
      review={review} finishClose={() => {
        if (prepared.current) { setDraft(prepared.current); prepared.current = null; return; }
        restoreFocus();
        onClose();
      }}>
      {payoutFields.map(({ name, label, maxLength }) => {
        const input = { id: `${id}-${name}`, name, maxLength, required: true, autoComplete: "off", className: "h-11",
          "aria-invalid": invalid === name || undefined, "aria-describedby": invalid === name ? `${id}-error` : undefined,
          onChange: () => { if (invalid === name) setInvalid(undefined); } };
        return <div key={name} className="grid min-w-0 gap-2">
          <label htmlFor={input.id} className="text-sm font-medium">{label}</label>
          {name === "apiKey" || name === "secretKey" ? <SecretInput {...input} revealLabel={label} />
            : name === "payeeDocument" ? <BrazilianInput {...input} mask="CPF_OR_CNPJ" inputMode="numeric" />
            : <Input {...input} type={name === "testPixKey" ? "email" : "text"} />}
          {invalid === name && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">Confira o valor informado.</p>}
        </div>;
      })}
    </EditDialog>
  );
}

type ExplicitMode = Exclude<PoolMode, "RANDOM">;
const explicitModes = modes.filter(({ value }) => value !== "RANDOM");
const dividedHint = "A Slopay garante o saldo nas contas de saque. O saldo do cliente é somado entre as carteiras.";
const sandboxDividedHint = "Com a divisão, o saldo do cliente é somado entre as carteiras e o saque sai só pelas carteiras de saque.";

/** Accounts of one routing rule, or an error message when the selection does not fit the rule. */
function routingAccounts(mode: PoolMode, ids: string[], active: Set<string>, side?: "Pix" | "saque") {
  const accountIds = mode === "RANDOM" ? [] : [...(mode === "FIXED" ? ids.slice(0, 1) : ids)].sort();
  const suffix = side ? ` do ${side}` : "";
  if (mode === "FIXED" && accountIds.length !== 1) return `Escolha a conta fixa${suffix}.`;
  if (mode === "RESTRICTED" && accountIds.length < 2) return `Marque pelo menos duas contas para sortear${suffix}.`;
  if (accountIds.some((accountId) => !active.has(accountId))) return "Selecione somente contas ativas.";
  return accountIds;
}

function PoolAccountPicker({ id, mode, ids, accounts, onChange, fixedLabel, listLabel }: {
  id: string; mode: ExplicitMode; ids: string[]; accounts: PoolAccountChoice[]; onChange: (ids: string[]) => void;
  fixedLabel: string; listLabel: string;
}) {
  if (mode === "FIXED") return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-medium">{fixedLabel}</label>
      <GlideSelect id={id} size="lg" menuWidth={280} value={ids[0] ?? ""}
        options={accounts.map((account) => ({
          value: account.id, label: account.name, tag: poolAccountTag(account), disabled: !account.active,
        }))}
        onChange={(value) => onChange([value])} />
    </div>
  );
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-2 text-sm font-medium">{listLabel}</legend>
      <div className="max-h-56 overflow-auto rounded-lg border border-border px-3">
        {accounts.map((account) => <label key={account.id} className="flex min-h-11 min-w-0 items-center gap-3 border-b border-border py-2 last:border-0">
          <Checkbox checked={ids.includes(account.id)} disabled={!account.active && !ids.includes(account.id)}
            onChange={(event) => onChange(event.target.checked ? [...ids, account.id] : ids.filter((accountId) => accountId !== account.id))} />
          <span className="min-w-0 flex-1 wrap-anywhere text-sm">{account.name}</span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{poolAccountTag(account)}</span>
        </label>)}
      </div>
    </fieldset>
  );
}

export function PoolPolicyDialog({ owner, adminId, development, onClose, restoreFocus, onChange }: DialogCallbacks & { owner: PoolOwner; adminId: string; development: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(true);
  const [mode, setMode] = useState(owner.mode);
  const [ids, setIds] = useState(owner.accountIds);
  const [divided, setDivided] = useState(Boolean(owner.withdrawalMode));
  const [withdrawalMode, setWithdrawalMode] = useState<ExplicitMode>(owner.withdrawalMode ?? "FIXED");
  const [withdrawalIds, setWithdrawalIds] = useState(owner.withdrawalAccountIds ?? []);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<LivePoolPolicyInput>();
  const prepared = useRef<LivePoolPolicyInput>(null);
  const { attempt, failure } = useFailure(onChange);
  const confirmationToken = useRef<string>(null);
  const choices = useQuery({
    queryKey: ["admin-pool-accounts", adminId, "eligible", development],
    queryFn: ({ signal }) => (development ? poolAccounts : livePoolControls).eligible(signal),
    enabled: (divided || mode !== "RANDOM") && !draft,
    retry: retryAdminRead,
    staleTime: 10_000,
  });
  const accounts = choices.data?.items ?? [];
  const receivingAccounts = divided ? accounts.filter(account => account.active && account.receives === true) : accounts;
  const payoutAccounts = accounts.filter(account => account.active && account.withdraws === true);
  const receivingActiveIds = new Set(receivingAccounts.filter(account => account.active).map(account => account.id));
  const payoutActiveIds = new Set(payoutAccounts.map(account => account.id));
  const selectedReceivingIds = divided ? ids.filter(accountId => receivingActiveIds.has(accountId)) : ids;
  const selectedPayoutIds = withdrawalIds.filter(accountId => payoutActiveIds.has(accountId));
  const selectionChanged = divided && (selectedReceivingIds.length !== ids.length || selectedPayoutIds.length !== withdrawalIds.length);
  const pixLabel = (fixed: boolean) => divided ? fixed ? "Conta fixa do Pix" : "Contas do Pix" : fixed ? "Conta fixa" : "Contas no sorteio";

  function changeMode(value: PoolMode) {
    setMode(value);
    setIds(value === owner.mode ? owner.accountIds : []);
    setError("");
  }

  function divide(enabled: boolean) {
    setDivided(enabled);
    if (enabled && mode === "RANDOM") changeMode("FIXED");
    setError("");
  }

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const accountIds = routingAccounts(mode, selectedReceivingIds, receivingActiveIds, divided ? "Pix" : undefined);
    if (typeof accountIds === "string") { setError(accountIds); return; }
    let withdrawal: LivePoolPolicyInput["withdrawal"];
    if (divided) {
      const withdrawalAccountIds = routingAccounts(withdrawalMode, selectedPayoutIds, payoutActiveIds, "saque");
      if (typeof withdrawalAccountIds === "string") { setError(withdrawalAccountIds); return; }
      withdrawal = { mode: withdrawalMode, accountIds: withdrawalAccountIds };
    }
    prepared.current = { mode, accountIds, version: owner.version, ...(withdrawal && { withdrawal }) };
    setOpen(false);
  }

  const accountList = (accountIds: string[]) => <ul className="grid gap-1">
    {accountIds.map((accountId) => {
      const account = accounts.find((account) => account.id === accountId);
      return <li key={accountId}>{account ? `${account.name} · ${poolAccountTag(account)}` : accountId}</li>;
    })}
  </ul>;

  if (draft) return (
    <IntegrationConfirmationDialog
      scope={`pool-account:policy:${owner.id}:${owner.version}`}
      title="Confirmar alteração de roteamento" description="A regra será usada nas próximas operações deste titular."
      completed="Roteamento atualizado"
      options={async () => {
        if (development) return poolAccounts.policyOptions(owner.id, draft);
        const response = await livePoolControls.routingOptions(owner.id, draft);
        confirmationToken.current = response.confirmation;
        return response;
      }}
      apply={(proof: IntegrationProof) => attempt(async () => {
        if (development) return poolAccounts.setPolicy(owner.id, draft, proof);
        const confirmation = "verificationCode" in proof ? (await livePoolControls.routingOptions(owner.id, draft)).confirmation : confirmationToken.current;
        if (!confirmation) throw new Error("Prepare a confirmação novamente.");
        return livePoolControls.routingApply(owner.id, draft, confirmation, proof);
      })}
      onSuccess={onChange} onClose={onClose} restoreFocus={restoreFocus}>
      <dl className="grid min-w-0 gap-3 rounded-lg border border-border bg-muted/40 p-4">
        <CompanyField label="Titular">{owner.name}</CompanyField>
        {draft.withdrawal ? <>
          <CompanyField label="Recebimento Pix">{poolModeLabels[draft.mode]}</CompanyField>
          <CompanyField label="Contas do Pix">{accountList(draft.accountIds)}</CompanyField>
          <CompanyField label="Saque">{poolModeLabels[draft.withdrawal.mode]}</CompanyField>
          <CompanyField label="Contas de saque">{accountList(draft.withdrawal.accountIds)}</CompanyField>
        </> : <>
          <CompanyField label="Roteamento">{poolModeLabels[draft.mode]}</CompanyField>
          {draft.accountIds.length > 0 && <CompanyField label="Contas selecionadas">{accountList(draft.accountIds)}</CompanyField>}
        </>}
      </dl>
      {draft.withdrawal && <p className="text-pretty text-sm text-muted-foreground">{development ? sandboxDividedHint : dividedHint}</p>}
      {failure && <OperationFailure message={failure} />}
    </IntegrationConfirmationDialog>
  );

  const needsAccounts = divided || mode !== "RANDOM";
  return (
    <EditDialog open={open} close={() => setOpen(false)} title="Alterar roteamento" description={owner.name}
      review={review} disabled={needsAccounts && (choices.isPending || choices.isError)} finishClose={() => {
        if (prepared.current) { setDraft(prepared.current); prepared.current = null; return; }
        restoreFocus();
        onClose();
      }}>
      <div className="grid gap-1">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <label htmlFor={`${id}-divided`} className="text-sm font-medium">Dividir responsabilidades</label>
          <Switch id={`${id}-divided`} checked={divided} onCheckedChange={divide} aria-describedby={`${id}-divided-hint`} />
        </div>
        <p id={`${id}-divided-hint`} className="text-pretty text-sm text-muted-foreground">
          {divided ? development ? sandboxDividedHint : dividedHint : "Use carteiras próprias para o recebimento Pix e para o saque."}
        </p>
      </div>
      <div className="grid gap-2">
        <label htmlFor={`${id}-mode`} className="text-sm font-medium">{divided ? "Recebimento Pix" : "Regra de roteamento"}</label>
        <GlideSelect id={`${id}-mode`} size="lg" menuWidth={260} options={divided ? explicitModes : modes} value={mode}
          aria-describedby={`${id}-hint`} onChange={(value) => changeMode(value as PoolMode)} />
        <p id={`${id}-hint`} className="text-pretty text-sm text-muted-foreground">{descriptions[mode]}</p>
        {development && !divided && <p className="text-pretty text-sm text-muted-foreground">{sandboxWithdrawalHint}</p>}
      </div>
      {needsAccounts && (
        <SkeletonReveal flow revealed={!choices.isPending} skeleton={<Skeleton className="h-14 animate-none" />}>
          {choices.isError ? <div className="grid gap-2">
            <p role="alert" className="text-sm text-destructive">{choices.error.message}</p>
            <Button type="button" variant="outline" className="h-11 w-fit" onClick={() => void choices.refetch()}>Tentar novamente</Button>
          </div> : !accounts.length ? <p className="text-pretty text-sm text-muted-foreground">Cadastre uma conta bolsão para usar esta regra.</p>
            : <div className="grid gap-4">
              {mode !== "RANDOM" && (receivingAccounts.length ? <PoolAccountPicker id={`${id}-pix`} mode={mode} accounts={receivingAccounts}
                ids={mode === "FIXED" ? selectedReceivingIds.slice(0, 1) : selectedReceivingIds} fixedLabel={pixLabel(true)} listLabel={pixLabel(false)}
                onChange={(next) => { setIds(next); setError(""); }} />
                : <p className="text-pretty text-sm text-muted-foreground">Nenhuma carteira ativa com recebimento Pix habilitado.</p>)}
              {divided && <>
                <div className="grid gap-2 border-t border-border pt-4">
                  <label htmlFor={`${id}-withdrawal-mode`} className="text-sm font-medium">Saque</label>
                  <GlideSelect id={`${id}-withdrawal-mode`} size="lg" menuWidth={260} options={explicitModes} value={withdrawalMode}
                    aria-describedby={`${id}-withdrawal-hint`} onChange={(value) => {
                      const next = value as ExplicitMode;
                      setWithdrawalMode(next);
                      setWithdrawalIds(next === owner.withdrawalMode ? owner.withdrawalAccountIds ?? [] : []);
                      setError("");
                    }} />
                  <p id={`${id}-withdrawal-hint`} className="text-pretty text-sm text-muted-foreground">{descriptions[withdrawalMode]}</p>
                </div>
                {payoutAccounts.length ? <PoolAccountPicker id={`${id}-withdrawal`} mode={withdrawalMode} accounts={payoutAccounts}
                  ids={withdrawalMode === "FIXED" ? selectedPayoutIds.slice(0, 1) : selectedPayoutIds}
                  fixedLabel="Conta fixa de saque" listLabel="Contas de saque"
                  onChange={(next) => { setWithdrawalIds(next); setError(""); }} />
                  : <p className="text-pretty text-sm text-muted-foreground">Nenhuma carteira ativa com saques Pix habilitados.</p>}
                {selectionChanged && <p className="text-pretty text-sm text-muted-foreground">
                  Uma ou mais carteiras da seleção anterior estão indisponíveis. Revise as contas selecionadas.
                </p>}
              </>}
            </div>}
        </SkeletonReveal>
      )}
      {error && <p role="alert" className="text-pretty text-sm text-destructive">{error}</p>}
    </EditDialog>
  );
}

function poolAccountTag(account: PoolAccountChoice) {
  const status = account.active ? `Final ${account.walletId.slice(-8)}` : "Pausada";
  return account.providerCode ? `${walletProviderLabels[account.providerCode]} · ${status}` : status;
}
