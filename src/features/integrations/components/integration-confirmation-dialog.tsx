"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LoadingConfirmation } from "@/components/ui/loading-indicator";
import { CodeSlots, useCodeVerification } from "@/features/auth/components/code-slots";
import { OperationFactorActions, usePasskeyConfirmation } from "@/features/auth/components/passkey-confirmation";
import type { PasskeyOptions } from "@/features/auth/passkey-contract";
import { ApiError } from "@/lib/api-client";
import type { IntegrationProof } from "../integration-proof";

export function IntegrationConfirmationDialog<Result, Options extends PasskeyOptions>({ scope, title, description, completed,
  children, options, apply, retryExpiredConfirmation, onSuccess, onClose, restoreFocus, resultContent, preventOutsideClose,
  confirmationLabel, renderResult }: {
  scope: string;
  title: string;
  description: string;
  completed: string;
  children: ReactNode;
  options: () => Promise<Options>;
  apply: (proof: IntegrationProof, prepared?: Options) => Promise<Result>;
  retryExpiredConfirmation?: boolean;
  onSuccess: (result: Result) => void;
  onClose: () => void;
  restoreFocus?: () => void;
  resultContent?: ReactNode;
  renderResult?: (result: Result) => ReactNode;
  preventOutsideClose?: boolean;
  confirmationLabel?: string;
}) {
  const fieldId = useId();
  const [result, setResult] = useState<{ value: Result } | null>(null);
  const finished = result !== null;
  const [open, setOpen] = useState(true);
  const closing = useRef(false);

  function complete(result: Result) {
    setResult({ value: result });
    onSuccess(result);
  }

  const code = useCodeVerification({
    verify: (verificationCode) => apply({ verificationCode }),
    onSuccess: complete,
    isRejection: (error) => error instanceof ApiError && error.code === "INTEGRATION_CODE_REJECTED",
    failureMessage: "Não foi possível confirmar a operação.",
  });
  const passkey = usePasskeyConfirmation({
    scope: finished || !open ? null : scope, loadOptions: options,
    verify: (credential, prepared) => apply({ credential }, prepared),
    verifySession: (sessionConfirmation, prepared) => apply({ sessionConfirmation }, prepared),
    retryExpiredConfirmation, onSuccess: complete,
  });
  const busy = !finished && (passkey.busy || code.busy);

  function close() {
    if (busy || closing.current) return;
    closing.current = true;
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-y-auto sm:max-w-lg"
        onInteractOutside={(event) => { if (busy || preventOutsideClose) event.preventDefault(); }}
        onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus?.(); onClose(); }}>
        <DialogHeader className="text-left">
          <DialogTitle>{finished ? completed : title}</DialogTitle>
          <DialogDescription>{finished ? "O Slopay registrou a operação." : description}</DialogDescription>
        </DialogHeader>
        {result ? (
          <div className="grid min-w-0 justify-items-start gap-4">
            {renderResult ? renderResult(result.value) : <><LoadingConfirmation size={48} animate />{resultContent}</>}
            <Button type="button" autoFocus onClick={close}>Concluir</Button>
          </div>
        ) : (
          <div className="grid min-w-0 gap-4">
            {children}
            <OperationFactorActions prompt={passkey} label={confirmationLabel}>
              <CodeSlots {...code.field} id={fieldId} format="totp" label="Código do autenticador"
                autoFocus successLabel="Identidade confirmada." />
              {passkey.available && <Button type="button" variant="outline" disabled={busy}
                onClick={() => { code.reset(); passkey.choosePasskey(); }}>Usar chave de acesso</Button>}
            </OperationFactorActions>
            <Button type="button" variant="ghost" className="justify-self-end" disabled={busy} onClick={close}>Cancelar</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
