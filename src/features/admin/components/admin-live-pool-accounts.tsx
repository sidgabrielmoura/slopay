"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GlideSelect } from "@/components/ui/glide-select";
import { Input } from "@/components/ui/input";
import { OperationFailure } from "@/components/ui/loading-indicator";
import { ToastNotice } from "@/components/ui/toast-notice";
import { TextSoft, TextStatesSwap } from "@/components/ui/transitions";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { ApiError } from "@/lib/api-client";
import { readEfiWalletCredentials } from "../admin-efi-credentials";
import {
  InterFieldError, interErrorMessages, interFieldFromIssue, interFieldMessages, readInterWalletCredentials, type InterField,
} from "../admin-inter-credentials";
import { livePoolAccounts, livePoolDraftSchema, type LivePoolDraft } from "../admin-live-pool-accounts";
import { parseWalletProvider, walletProviderLabels, type WalletProviderCode } from "@/lib/payment-providers";
import { EfiWalletFields } from "./efi-wallet-fields";
import { InterWalletFields, type ShakeableFieldError } from "./inter-wallet-fields";

type WalletIdentity = { id: string; name: string; walletId: string; providerCode: WalletProviderCode };

/** Label and help of the wallet identifier, per provider. */
export const walletIdentifierCopy: Record<WalletProviderCode, { label: string; help?: string }> = {
  ASAAS: { label: "ID da carteira" },
  EFI: { label: "Chave Pix aleatória (EVP)", help: "Use uma chave aleatória cadastrada na conta Efí." },
  INTER: { label: "Chave Pix aleatória (EVP)", help: "Use uma chave aleatória cadastrada na conta Inter. Ela recebe as cobranças desta carteira." },
  // Sandbox only: the production pool refuses Mercado Pago wallets.
  MERCADO_PAGO: { label: "ID da conta vendedora de teste", help: "Use o ID numérico da conta vendedora de teste do Mercado Pago." },
};

function credential({ name: _name, walletId: _walletId, ...draft }: LivePoolDraft) {
  return draft;
}

export function LiveWalletDialog({ wallet, registrationProviders, onClose, restoreFocus, onCreated }: {
  wallet: WalletIdentity | null;
  registrationProviders: WalletProviderCode[];
  onClose: () => void; restoreFocus: () => void; onCreated: () => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(true);
  const pending = useRef<LivePoolDraft | null>(null);
  const latestProof = useRef<string>(null);
  const attempts = useRef(0);
  const [review, setReview] = useState<LivePoolDraft | null>(null);
  const [failure, setFailure] = useState("");
  const [fieldError, setFieldError] = useState<ShakeableFieldError<InterField>>();
  const [verifying, setVerifying] = useState(false);
  const [provider, setProvider] = useState<WalletProviderCode>(wallet?.providerCode ?? registrationProviders[0] ?? "ASAAS");
  const [reading, setReading] = useState(false);
  const providerOptions = registrationProviders.map(value => ({ value, label: walletProviderLabels[value] }));
  const canSubmit = Boolean(wallet) || registrationProviders.includes(provider);
  const identifier = walletIdentifierCopy[provider];

  function showFieldError(field: InterField) {
    setFieldError({ field, message: interFieldMessages[field], attempt: ++attempts.current });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reading || !canSubmit) return;
    const form = new FormData(event.currentTarget);
    const identity = { name: wallet?.name ?? form.get("name"), walletId: wallet?.walletId ?? form.get("walletId") };
    let input: unknown = { ...identity, apiKey: form.get("apiKey") };
    if (provider === "EFI" || provider === "INTER") {
      setReading(true);
      try {
        input = provider === "EFI"
          ? { ...identity, provider, efi: await readEfiWalletCredentials(form) }
          : { ...identity, provider, inter: await readInterWalletCredentials(form) };
      } catch (error) {
        if (error instanceof InterFieldError) showFieldError(error.field);
        else setFailure(error instanceof Error ? error.message : "Confira o certificado da Efí.");
        return;
      } finally {
        setReading(false);
      }
    }
    const result = livePoolDraftSchema.safeParse(input);
    if (!result.success) {
      const [section, key] = result.error.issues[0]?.path ?? [];
      if (provider === "INTER" && (section === "walletId" || section === "inter")) {
        showFieldError(section === "walletId" ? "walletId" : interFieldFromIssue(key));
        return;
      }
      setFailure(provider === "EFI" ? "Confira a chave Pix aleatória e as credenciais da Efí."
        : section === "name" ? "Confira o nome da carteira."
        : "Confira o ID da carteira e a chave de API de produção.");
      return;
    }
    setFailure("");
    setFieldError(undefined);
    pending.current = result.data;
    setOpen(false);
  }

  const options = (draft: LivePoolDraft) => wallet ? livePoolAccounts.rotationOptions(wallet.id, credential(draft)) : livePoolAccounts.options(draft);

  if (review) return (
    <IntegrationConfirmationDialog
      scope={`asaas-live-wallet:${review.walletId}`}
      title={wallet ? "Confirmar troca de credenciais" : "Confirmar cadastro da carteira"}
      description="Confirme sua identidade para verificar e guardar as credenciais desta carteira."
      completed={wallet ? "Credenciais atualizadas" : "Carteira cadastrada"}
      options={async () => {
        const response = await options(review);
        latestProof.current = response.confirmation;
        return response;
      }}
      apply={async (proof) => {
        setFailure("");
        setVerifying(true);
        try {
          const confirmation = "verificationCode" in proof ? (await options(review)).confirmation : latestProof.current;
          if (!confirmation) throw new Error("Prepare a confirmação novamente.");
          if (wallet) await livePoolAccounts.rotate(wallet.id, credential(review), confirmation, proof);
          else await livePoolAccounts.register(review, confirmation, proof);
        } catch (error) {
          if (error instanceof ApiError && !["INTEGRATION_CODE_REJECTED", "INTEGRATION_PASSKEY_REJECTED"].includes(error.code ?? "")) {
            setFailure(error.message || interErrorMessages[error.code ?? ""] || "Não foi possível verificar a carteira.");
          }
          throw error;
        } finally {
          setVerifying(false);
        }
      }}
      onClose={onClose} restoreFocus={restoreFocus} onSuccess={onCreated}
      resultContent={<p className="text-pretty text-sm text-muted-foreground">
        {wallet ? "As novas credenciais já estão registradas para esta carteira."
          : provider === "INTER" ? "Carteira verificada. Em Configurar, informe as tarifas contratadas e habilite recebimentos e saques."
          : "As credenciais foram verificadas. A carteira aguarda habilitação para movimentar valores."}
      </p>}>
      <div className="min-w-0 rounded-lg border border-border bg-muted/40 p-4">
        <p className="wrap-anywhere text-sm font-semibold">{review.name}</p>
        <p className="mt-1 text-sm text-muted-foreground">{walletProviderLabels[provider]}</p>
        <p className="mt-1 wrap-anywhere text-xs tabular-nums text-muted-foreground">{review.walletId}</p>
      </div>
      <p role="status" className="text-pretty text-sm text-muted-foreground">
        <TextStatesSwap text={verifying ? `Verificando no ${walletProviderLabels[provider]}…`
          : `O Slopay verifica as credenciais no ${walletProviderLabels[provider]} após a confirmação.`} />
      </p>
      {failure && <OperationFailure message={failure} />}
    </IntegrationConfirmationDialog>
  );

  const walletInvalid = fieldError?.field === "walletId";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-y-auto sm:max-w-md"
        onCloseAutoFocus={event => {
          event.preventDefault();
          if (pending.current) {
            setReview(pending.current);
            pending.current = null;
          } else {
            restoreFocus();
            onClose();
          }
        }}>
        <DialogHeader className="text-left">
          <DialogTitle className="text-balance">{wallet ? "Trocar credenciais da carteira" : "Cadastrar carteira"}</DialogTitle>
          <DialogDescription className="text-pretty">{wallet ? "Informe as novas credenciais de produção da carteira " + wallet.name + "." : "Informe os dados de uma conta do provedor aprovada para produção."}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={submit} onChange={() => { setFailure(""); setFieldError(undefined); }}>
          {!wallet && <>
            <div className="grid gap-2">
              <label id={id + "-provider-label"} htmlFor={id + "-provider"} className="text-sm font-medium">Provedor</label>
              <GlideSelect id={id + "-provider"} aria-labelledby={id + "-provider-label"} size="lg" className="w-full"
                options={providerOptions} value={provider} required disabled={reading}
                onChange={value => {
                  const next = parseWalletProvider(value);
                  if (!next) return;
                  setProvider(next);
                  setFailure("");
                  setFieldError(undefined);
                }} />
            </div>
            <div className="grid gap-2">
              <label htmlFor={id + "-name"} className="text-sm font-medium">Nome da conta</label>
              <Input id={id + "-name"} name="name" className="h-11" required maxLength={100} autoFocus />
            </div>
            <div className="grid gap-2">
              <label htmlFor={id + "-wallet"} className="text-sm font-medium"><TextSoft text={identifier.label} /></label>
              <Input key={provider} id={id + "-wallet"} name="walletId" className="h-11 font-mono" required maxLength={36} spellCheck={false} autoComplete="off"
                aria-invalid={walletInvalid || undefined}
                aria-describedby={[identifier.help && id + "-wallet-help", walletInvalid && id + "-wallet-error"].filter(Boolean).join(" ") || undefined} />
              {identifier.help && <p id={id + "-wallet-help"} className="text-pretty text-sm text-muted-foreground"><TextSoft text={identifier.help} /></p>}
              {walletInvalid && <p id={id + "-wallet-error"} role="alert" className="text-pretty text-sm text-destructive">{fieldError.message}</p>}
            </div>
          </>}
          {provider === "ASAAS" && <div className="grid gap-2">
            <label htmlFor={id + "-key"} className="text-sm font-medium">Chave de API do provedor</label>
            <Input id={id + "-key"} name="apiKey" type="password" className="h-11 font-mono" autoFocus={Boolean(wallet)} required maxLength={511} spellCheck={false} autoComplete="off" />
          </div>}
          {provider === "EFI" && <EfiWalletFields id={id} />}
          {provider === "INTER" && <InterWalletFields id={id} error={fieldError} />}
          <ToastNotice message={failure} />
          <DialogFooter>
            <Button type="button" variant="ghost" className="h-11" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" className="h-11" disabled={reading || !canSubmit}>
              {reading ? (provider === "INTER" ? "Lendo certificado e chave…" : "Lendo certificado…") : wallet ? "Revisar troca" : "Revisar carteira"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
