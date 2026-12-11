"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { OperationFailure } from "@/components/ui/loading-indicator";
import { Textarea } from "@/components/ui/textarea";
import { AUTH_PASSWORD_MAX_LENGTH } from "@/features/auth/auth-password";
import { AuthPasswordField } from "@/features/auth/components/auth-password-field";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { ApiError } from "@/lib/api-client";
import { adminCompanies, adminPasswordMinLength, companyChangeSchema, type CompanyChange, type CompanyDetail } from "../admin-companies";
import { CompanyField } from "./company-display";

const titles = {
  EDIT_PROFILE: { review: "Confirmar atualização cadastral", completed: "Cadastro atualizado" },
  SUSPEND: { review: "Confirmar suspensão do acesso", completed: "Acesso suspenso" },
  REACTIVATE: { review: "Confirmar reativação do acesso", completed: "Acesso reativado" },
  REOPEN: { review: "Confirmar reativação da empresa", completed: "Empresa reativada" },
  RESET_PASSWORD: { review: "Confirmar redefinição de senha", completed: "Link de redefinição solicitado" },
  SET_TEMPORARY_PASSWORD: { review: "Confirmar senha temporária", completed: "Senha temporária definida" },
  SET_VALIDATION_PASSWORD: { review: "Confirmar nova senha de acesso", completed: "Senha de acesso definida" },
};

const accessChanges = {
  SUSPEND: {
    title: "Suspender acesso",
    description: "As sessões do titular serão encerradas, e o login e as chaves de API serão bloqueados no Slopay. Operações já enviadas ao provedor podem ser concluídas.",
    result: "Suspenso",
  },
  REACTIVATE: {
    title: "Reativar acesso",
    description: "O titular poderá entrar novamente, e as chaves válidas voltarão a ser aceitas no Slopay.",
    result: "Ativo",
  },
  REOPEN: {
    title: "Reativar empresa",
    description: "O titular precisará entrar novamente. As operações e chaves válidas serão liberadas conforme as verificações e permissões da conta.",
    result: "Reaberto conforme as verificações da conta",
  },
  RESET_PASSWORD: {
    title: "Redefinir senha do titular",
    description: "O titular receberá um link de uso único, válido por 15 minutos. As sessões do titular serão encerradas quando ele concluir a redefinição.",
    result: "Link de recuperação por e-mail",
  },
  SET_TEMPORARY_PASSWORD: {
    title: "Definir senha temporária",
    description: "A senha vale por 24 horas. As sessões do titular serão encerradas, e ele precisará confirmar o segundo fator e criar outra senha ao entrar.",
    result: "Troca de senha obrigatória",
  },
  SET_VALIDATION_PASSWORD: {
    title: "Definir senha de acesso",
    description: "As sessões do titular serão encerradas. Ele poderá retomar o cadastro com esta senha e trocá-la em Segurança após a aprovação.",
    result: "Validação do cadastro em andamento",
  },
} as const;

export function AdminReasonField({ label = "Motivo da alteração", readOnly = false }: { label?: string; readOnly?: boolean } = {}) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <Textarea id={id} name="reason" required maxLength={600} rows={3} readOnly={readOnly} />
    </div>
  );
}

type CompanyConfirmationTarget = Pick<CompanyDetail, "id" | "tradeName" | "legalName">;
export type CompanyAccessTarget = CompanyConfirmationTarget & Pick<CompanyDetail, "profileVersion"> & {
  owner: Pick<CompanyDetail["owner"], "fullName" | "status">;
};

export function CompanyChangeConfirmation({ company, change, reviewed = [], onChange, onClose, onSuccess, restoreFocus }: {
  company: CompanyConfirmationTarget; change: CompanyChange; reviewed?: ReadonlyArray<readonly [string, string]>;
  onChange: () => void; onClose: () => void; onSuccess?: () => void; restoreFocus: () => void;
}) {
  const [failure, setFailure] = useState("");
  const copy = titles[change.action];
  return (
    <IntegrationConfirmationDialog
      scope={`company:${company.id}:${change.action}:${change.version}`}
      title={copy.review} description={company.tradeName ?? company.legalName} completed={copy.completed}
      options={() => adminCompanies.options(company.id, change)}
      apply={async (proof) => {
        setFailure("");
        try {
          return await adminCompanies.change(company.id, change, proof);
        } catch (error) {
          if (error instanceof ApiError && !["INTEGRATION_CODE_REJECTED", "INTEGRATION_PASSKEY_REJECTED"].includes(error.code ?? "")) {
            setFailure(error.message);
            if (error.status === 409) onChange();
          }
          throw error;
        }
      }}
      onSuccess={() => { onChange(); onSuccess?.(); }}
      onClose={onClose} restoreFocus={restoreFocus}>
      <dl className="grid min-w-0 gap-3 rounded-lg border border-border bg-muted/40 p-4">
        {reviewed.map(([label, value]) => <CompanyField key={label} label={label}>{value}</CompanyField>)}
        <CompanyField label="Motivo"><span className="whitespace-pre-wrap">{change.reason}</span></CompanyField>
      </dl>
      {failure && <OperationFailure message={failure} />}
    </IntegrationConfirmationDialog>
  );
}

export function CompanyAccessDialog({ company, reopenVersion, passwordReset, temporaryPasswordVersion, validationPasswordVersion, onChange, onClose, restoreFocus }: {
  company: CompanyAccessTarget; reopenVersion?: number; passwordReset?: { version: number; email: string };
  temporaryPasswordVersion?: number; validationPasswordVersion?: number;
  onChange: () => void; onClose: () => void; restoreFocus: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [draft, setDraft] = useState<CompanyChange>();
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const passwordId = useId();
  const prepared = useRef<CompanyChange>(null);
  const initial = useRef<{ version: number; action: keyof typeof accessChanges }>({
    version: validationPasswordVersion ?? temporaryPasswordVersion ?? passwordReset?.version ?? reopenVersion ?? company.profileVersion,
    action: validationPasswordVersion != null ? "SET_VALIDATION_PASSWORD"
      : temporaryPasswordVersion != null ? "SET_TEMPORARY_PASSWORD" : passwordReset ? "RESET_PASSWORD"
      : reopenVersion != null ? "REOPEN" : company.owner.status === "ACTIVE" ? "SUSPEND" : "REACTIVATE",
  });
  const { action } = initial.current;
  const copy = accessChanges[action];
  const temporary = action === "SET_TEMPORARY_PASSWORD";
  const passwordField = temporary ? "temporaryPassword" : action === "SET_VALIDATION_PASSWORD" ? "newPassword" : null;

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = companyChangeSchema.safeParse({
      action, version: initial.current.version, reason: form.get("reason"),
      ...(passwordField && { [passwordField]: form.get(passwordField) }),
    });
    if (!input.success) {
      if (passwordField && input.error.issues.some(issue => issue.path[0] === passwordField)) {
        setPasswordError("Confira os requisitos da senha.");
        event.currentTarget.querySelector<HTMLInputElement>(`[name="${passwordField}"]`)?.focus();
      } else toast.error("Informe o motivo da alteração em até 600 caracteres.");
      return;
    }
    prepared.current = input.data;
    setOpen(false);
  }

  if (draft) {
    return <CompanyChangeConfirmation company={company} change={draft}
      reviewed={[["Titular", company.owner.fullName],
        passwordReset ? ["E-mail verificado", passwordReset.email] : temporary ? ["Validade", "24 horas"] : ["Acesso ao Slopay", copy.result]]}
      onChange={onChange} onClose={onClose} restoreFocus={restoreFocus} />;
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-y-auto sm:max-w-md"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (prepared.current) {
            setDraft(prepared.current);
            prepared.current = null;
          } else {
            onClose();
            restoreFocus();
          }
        }}>
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle className="text-balance">{copy.title}</AlertDialogTitle>
          <AlertDialogDescription className="text-pretty">{copy.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <form method="post" className="grid gap-4" onSubmit={review}>
          {passwordField && <div className="grid gap-2">
            <AuthPasswordField id={passwordId} name={passwordField} label={temporary ? "Senha temporária" : "Nova senha de acesso"} required
              autoComplete="new-password" minLength={adminPasswordMinLength} maxLength={AUTH_PASSWORD_MAX_LENGTH}
              error={passwordError} aria-describedby={passwordId + "-help"} onChange={() => setPasswordError(null)} />
            <p id={passwordId + "-help"} className="text-sm text-muted-foreground">
              Use de 16 a 128 caracteres com maiúscula, minúscula, número e símbolo.
            </p>
          </div>}
          <AdminReasonField />
          <AlertDialogFooter className="gap-2 sm:space-x-0">
            <AlertDialogCancel className="mt-0 h-11">Cancelar</AlertDialogCancel>
            <Button type="submit" className="h-11" variant={action === "SUSPEND" ? "destructive" : "default"}>
              {passwordReset ? "Revisar solicitação" : "Revisar alteração"}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
