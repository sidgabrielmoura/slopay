"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GlideSelect } from "@/components/ui/glide-select";
import { Input } from "@/components/ui/input";
import { OperationFailure } from "@/components/ui/loading-indicator";
import { ToastNotice } from "@/components/ui/toast-notice";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { ApiError } from "@/lib/api-client";
import { livePoolAccounts, livePoolDraftSchema, walletProviderLabels, type LivePoolDraft, type WalletProviderCode } from "../admin-live-pool-accounts";

type WalletIdentity = { id: string; name: string; walletId: string; providerCode: WalletProviderCode };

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
  const [review, setReview] = useState<LivePoolDraft | null>(null);
  const [failure, setFailure] = useState("");
  const [provider, setProvider] = useState<WalletProviderCode>(wallet?.providerCode ?? registrationProviders[0] ?? "ASAAS");
  const [reading, setReading] = useState(false);
  const providerOptions = registrationProviders.map(value => ({ value, label: walletProviderLabels[value] }));
  const canSubmit = Boolean(wallet) || registrationProviders.includes(provider);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reading || !canSubmit) return;
    const form = new FormData(event.currentTarget);
    const identity = { name: wallet?.name ?? form.get("name"), walletId: wallet?.walletId ?? form.get("walletId") };
    let input: unknown = { ...identity, apiKey: form.get("apiKey") };
    if (provider === "EFI") {
      const file = form.get("certificate");
      if (!(file instanceof File) || !/\.(p12|pfx)$/i.test(file.name) || file.size === 0 || file.size > 24_576) {
        setFailure("Selecione o certificado da Efí em .p12 ou .pfx, de até 24 KB.");
        return;
      }
      setReading(true);
      try {
        const certificate = btoa(String.fromCharCode(...new Uint8Array(await file.arrayBuffer())));
        input = { ...identity, provider, efi: { clientId: form.get("clientId"), clientSecret: form.get("clientSecret"),
          certificate, certificatePassword: form.get("certificatePassword") || undefined } };
      } catch {
        setFailure("Não foi possível ler o certificado. Selecione o arquivo novamente.");
        return;
      } finally {
        setReading(false);
      }
    }
    const result = livePoolDraftSchema.safeParse(input);
    if (!result.success) {
      const field = result.error.issues[0]?.path[0];
      setFailure(provider === "EFI" ? "Confira a chave Pix aleatória e as credenciais da Efí."
        : field === "name" ? "Confira o nome da carteira."
        : "Confira o ID da carteira e a chave de API de produção.");
      return;
    }
    setFailure("");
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
        try {
          const confirmation = "verificationCode" in proof ? (await options(review)).confirmation : latestProof.current;
          if (!confirmation) throw new Error("Prepare a confirmação novamente.");
          if (wallet) await livePoolAccounts.rotate(wallet.id, credential(review), confirmation, proof);
          else await livePoolAccounts.register(review, confirmation, proof);
        } catch (error) {
          if (error instanceof ApiError && !["INTEGRATION_CODE_REJECTED", "INTEGRATION_PASSKEY_REJECTED"].includes(error.code ?? "")) {
            setFailure(error.message);
          }
          throw error;
        }
      }}
      onClose={onClose} restoreFocus={restoreFocus} onSuccess={onCreated}
      resultContent={<p className="text-pretty text-sm text-muted-foreground">{wallet ? "As novas credenciais já estão registradas para esta carteira." : "As credenciais foram verificadas. A carteira aguarda habilitação para movimentar valores."}</p>}>
      <div className="min-w-0 rounded-lg border border-border bg-muted/40 p-4">
        <p className="wrap-anywhere text-sm font-semibold">{review.name}</p>
        <p className="mt-1 text-sm text-muted-foreground">{walletProviderLabels[provider]}</p>
        <p className="mt-1 wrap-anywhere text-xs tabular-nums text-muted-foreground">{review.walletId}</p>
      </div>
      {failure && <OperationFailure message={failure} />}
    </IntegrationConfirmationDialog>
  );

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
        <form className="grid gap-4" onSubmit={submit} onChange={() => setFailure("")}>
          {!wallet && <>
            <div className="grid gap-2">
              <label id={id + "-provider-label"} htmlFor={id + "-provider"} className="text-sm font-medium">Provedor</label>
              <GlideSelect id={id + "-provider"} aria-labelledby={id + "-provider-label"} size="lg" className="w-full"
                options={providerOptions} value={provider} required disabled={reading}
                onChange={value => { setProvider(value === "EFI" ? "EFI" : "ASAAS"); setFailure(""); }} />
            </div>
            <div className="grid gap-2">
              <label htmlFor={id + "-name"} className="text-sm font-medium">Nome da conta</label>
              <Input id={id + "-name"} name="name" className="h-11" required maxLength={100} autoFocus />
            </div>
            <div className="grid gap-2">
              <label htmlFor={id + "-wallet"} className="text-sm font-medium">
                {provider === "EFI" ? "Chave Pix aleatória (EVP)" : "ID da carteira"}
              </label>
              <Input key={provider} id={id + "-wallet"} name="walletId" className="h-11 font-mono" required maxLength={36} spellCheck={false} autoComplete="off" />
            </div>
          </>}
          {provider === "ASAAS" ? <div className="grid gap-2">
            <label htmlFor={id + "-key"} className="text-sm font-medium">Chave de API do provedor</label>
            <Input id={id + "-key"} name="apiKey" type="password" className="h-11 font-mono" autoFocus={Boolean(wallet)} required maxLength={511} spellCheck={false} autoComplete="off" />
          </div> : <div className="grid gap-4">
            <div className="grid gap-2">
              <label htmlFor={id + "-client-id"} className="text-sm font-medium">Client ID</label>
              <Input id={id + "-client-id"} name="clientId" required maxLength={256} spellCheck={false} autoComplete="off" />
            </div>
            <div className="grid gap-2">
              <label htmlFor={id + "-client-secret"} className="text-sm font-medium">Client Secret</label>
              <Input id={id + "-client-secret"} name="clientSecret" type="password" required maxLength={256} autoComplete="new-password" />
            </div>
            <div className="grid gap-2">
              <label htmlFor={id + "-certificate"} className="text-sm font-medium">Certificado Pix de produção</label>
              <Input id={id + "-certificate"} name="certificate" type="file" accept=".p12,.pfx" required className="h-auto min-h-11" />
            </div>
            <div className="grid gap-2">
              <label htmlFor={id + "-certificate-password"} className="text-sm font-medium">Senha do certificado (se houver)</label>
              <Input id={id + "-certificate-password"} name="certificatePassword" type="password" maxLength={256} autoComplete="new-password" />
            </div>
          </div>}
          <ToastNotice message={failure} />
          <DialogFooter>
            <Button type="button" variant="ghost" className="h-11" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" className="h-11" disabled={reading || !canSubmit}>
              {reading ? "Lendo certificado…" : wallet ? "Revisar troca" : "Revisar carteira"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
