"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { LoadingIndicator, OperationFailure } from "@/components/ui/loading-indicator";
import type { PasskeyOptions } from "@/features/auth/passkey-contract";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { ApiError } from "@/lib/api-client";
import { walletsHref } from "../admin-balance-positions";
import { liveWalletCloseDraft, liveWalletPositions } from "../admin-live-pool-accounts";
import { poolAccounts } from "../admin-pool-accounts";
import { AdminReasonField } from "./company-change-dialog";

const operations = {
  close: {
    title: "Encerrar carteira",
    description: "O Slopay vai conferir o saldo e as operações em aberto. A carteira encerrada continua no histórico para conciliação.",
    reasonLabel: "Motivo do encerramento",
    review: "Revisar encerramento",
    confirmationTitle: "Confirmar encerramento da carteira",
    confirmationDescription: "Confirme sua identidade para retirar esta carteira das operações do Slopay.",
    confirmationLabel: "Confirmar",
    completed: "Carteira encerrada",
    options: liveWalletPositions.closeOptions,
    apply: liveWalletPositions.close,
  },
  delete: deletion(liveWalletPositions.deleteOptions, liveWalletPositions.delete),
  "sandbox-delete": deletion(poolAccounts.deleteOptions, poolAccounts.delete),
} as const;

function deletion<T>(options: (id: string, reason: string) => Promise<PasskeyOptions>, apply: T) {
  return {
    title: "Excluir carteira",
    description: "O cadastro e as credenciais da carteira serão removidos do Slopay. A exclusão é definitiva e fica registrada na auditoria.",
    reasonLabel: "Motivo da exclusão",
    review: "Revisar exclusão",
    confirmationTitle: "Confirmar exclusão da carteira",
    confirmationDescription: "A exclusão é definitiva. Confirme sua identidade para excluir esta carteira.",
    confirmationLabel: "Excluir definitivamente",
    completed: "Carteira excluída",
    options, apply,
  };
}

const routedOwnersHref = (walletId: string) => walletsHref("roteamento", new URLSearchParams({ walletId }));

function RoutingLink({ walletId, onClick }: { walletId: string; onClick: () => void }) {
  return <Button asChild variant="outline" className="h-11 w-fit">
    <Link href={routedOwnersHref(walletId)} prefetch={false} onClick={onClick}>Ver contas no roteamento</Link>
  </Button>;
}

export function AdminWalletRemovalDialog({ operation, wallet, onClose, onSuccess, restoreFocus }: {
  operation: keyof typeof operations;
  wallet: { id: string; name: string };
  onClose: () => void;
  onSuccess: () => void;
  restoreFocus: () => void;
}) {
  const copy = operations[operation];
  const [open, setOpen] = useState(true);
  const [reason, setReason] = useState("");
  const [failure, setFailure] = useState("");
  const [routed, setRouted] = useState(false);
  const [busy, setBusy] = useState(false);
  const prepared = useRef("");
  const passkeyOptions = useRef<PasskeyOptions | null>(null);
  const preparing = useRef(false);

  function reportRouted(error: unknown) {
    if (error instanceof ApiError && error.code === "WALLET_ROUTED") setRouted(true);
  }

  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (preparing.current) return;
    const input = liveWalletCloseDraft.safeParse({ reason: new FormData(event.currentTarget).get("reason") });
    if (!input.success) { setFailure(copy.reasonLabel + " é obrigatório."); return; }
    preparing.current = true;
    setBusy(true);
    setFailure("");
    setRouted(false);
    try {
      passkeyOptions.current = await copy.options(wallet.id, input.data.reason);
      prepared.current = input.data.reason;
      setOpen(false);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Não foi possível preparar a operação.");
      reportRouted(error);
    } finally {
      preparing.current = false;
      setBusy(false);
    }
  }

  if (reason) return (
    <IntegrationConfirmationDialog scope={`admin-wallet-${operation}:${wallet.id}`}
      title={copy.confirmationTitle} description={copy.confirmationDescription}
      confirmationLabel={copy.confirmationLabel} retryExpiredConfirmation={operation !== "close"}
      completed={copy.completed} options={() => {
        const options = passkeyOptions.current;
        passkeyOptions.current = null;
        return options ? Promise.resolve(options) : copy.options(wallet.id, reason).catch(error => {
          reportRouted(error);
          throw error;
        });
      }}
      apply={async proof => {
        try {
          await copy.apply(wallet.id, reason, proof);
        } catch (error) {
          reportRouted(error);
          throw error;
        }
      }}
      onSuccess={onSuccess} onClose={onClose} restoreFocus={restoreFocus}>
      <>
        <div className="grid gap-1 rounded-lg border border-border p-4 text-sm">
          <strong className="wrap-anywhere">{wallet.name}</strong>
          <p className="wrap-anywhere whitespace-pre-wrap text-muted-foreground">{reason}</p>
        </div>
        {routed && <RoutingLink walletId={wallet.id} onClick={onClose} />}
      </>
    </IntegrationConfirmationDialog>
  );

  return (
    <AlertDialog open={open} onOpenChange={next => { if (!preparing.current) setOpen(next); }}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-y-auto sm:max-w-md"
        onEscapeKeyDown={event => { if (preparing.current) event.preventDefault(); }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          if (prepared.current) setReason(prepared.current);
          else { onClose(); restoreFocus(); }
        }}>
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle className="text-balance">{copy.title}</AlertDialogTitle>
          <AlertDialogDescription className="text-pretty">
            <strong className="block wrap-anywhere text-foreground">{wallet.name}</strong>
            <span className="mt-2 block">{copy.description}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <form className="grid gap-4" onSubmit={prepare} aria-busy={busy}>
          <AdminReasonField label={copy.reasonLabel} readOnly={busy} />
          {failure && <OperationFailure message={failure} />}
          {routed && <RoutingLink walletId={wallet.id} onClick={() => setOpen(false)} />}
          <AlertDialogFooter>
            <AlertDialogCancel className="mt-0 h-11" disabled={busy}>Cancelar</AlertDialogCancel>
            <Button type="submit" variant="destructive" className="h-11" disabled={busy}>
              {busy && <LoadingIndicator />}{busy ? "Verificando…" : copy.review}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
