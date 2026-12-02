"use client";

import { useEffect, useState, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { HelpTooltip } from "@/components/ui/help-tooltip";
import { Input } from "@/components/ui/input";
import { SecretInput } from "@/components/ui/secret-input";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TextSoft, useErrorShake } from "@/components/ui/transitions";
import { cn } from "@/lib/utils";
import type { InterField } from "../admin-inter-credentials";

export type ShakeableFieldError<Field extends string = string> = { field: Field; message: string; attempt: number };

/** Credential fields of an Inter wallet. The EVP key stays in the dialog, beside the other providers' identifiers. */
export function InterWalletFields({ id, sandbox, error }: {
  id: string; sandbox?: boolean; error?: ShakeableFieldError<InterField | string>;
}) {
  const fieldError = (field: InterField) => error?.field === field ? error : undefined;
  return (
    <div className="grid gap-4">
      <div className="grid gap-1 rounded-lg border border-border bg-muted/40 p-3 text-sm">
        <p className="flex items-center gap-2 font-medium"><TriangleAlert aria-hidden="true" className="size-4 shrink-0 text-warning" />Antes de cadastrar</p>
        <ul className="grid list-disc gap-1 pl-5 text-pretty text-muted-foreground">
          <li>{sandbox ? "O certificado da integração vale 30 dias no Sandbox. Depois disso, gere um novo par .crt e .key."
            : "O certificado da integração vale 1 ano em produção. A renovação abre 90 dias antes do vencimento e gera um novo par .crt e .key."}</li>
          {!sandbox && <li>Para saques automáticos, desligue a aprovação manual de pagamentos via API no Internet Banking do Inter
            (<strong>Aprovar → Gestão de Aprovações</strong>). Com a aprovação ligada, cada saque aguarda a confirmação no banco.</li>}
        </ul>
      </div>
      <Field id={id + "-client-id"} label="Client ID" error={fieldError("clientId")} where={<WhereToFind sandbox={sandbox} />}>
        {(props) => <Input {...props} name="clientId" className="h-11 font-mono" required maxLength={128} spellCheck={false} autoComplete="off" />}
      </Field>
      <Field id={id + "-client-secret"} label="Client Secret" error={fieldError("clientSecret")}>
        {(props) => <SecretInput {...props} name="clientSecret" revealLabel="Client Secret" className="h-11 font-mono" required maxLength={256} />}
      </Field>
      <PemField id={id + "-certificate"} name="certificate" label="Certificado (.crt)" accept=".crt,.pem" error={fieldError("certificate")} />
      <PemField id={id + "-private-key"} name="privateKey" label="Chave privada (.key)" accept=".key,.pem" error={fieldError("privateKey")} />
      <Field id={id + "-account"} label="Conta corrente (opcional)" error={fieldError("contaCorrente")}
        help="Informe só se a integração estiver ligada a mais de uma conta corrente: números com o dígito, sem zeros à esquerda.">
        {(props) => <Input {...props} name="contaCorrente" className="h-11 font-mono tabular-nums" inputMode="numeric" maxLength={20} autoComplete="off" />}
      </Field>
    </div>
  );
}

function WhereToFind({ sandbox }: { sandbox?: boolean }) {
  return sandbox
    ? <>No portal do desenvolvedor do Inter, crie a integração de sandbox e baixe o Client ID, o Client Secret, o certificado e a chave.</>
    : <>No Internet Banking do Inter, abra <strong>Soluções para sua empresa → Nova integração</strong>, marque as permissões de Pix, pagamento Pix,
      webhooks e extrato, e baixe o certificado .crt e a chave .key.</>;
}

type FieldProps = { id: string; "aria-invalid"?: true; "aria-describedby"?: string };

function Field({ id, label, help, where, error, children }: {
  id: string; label: string; help?: string; where?: ReactNode; error?: ShakeableFieldError;
  children: (props: FieldProps) => ReactNode;
}) {
  const shake = useErrorShake<HTMLDivElement>();
  const { shake: replay } = shake;
  const attempt = error?.attempt;
  useEffect(() => {
    if (attempt !== undefined) replay();
  }, [attempt, replay]);

  const describedBy = [help && id + "-help", error && id + "-error"].filter(Boolean).join(" ") || undefined;
  return (
    <div className="grid gap-2">
      <div className="flex min-w-0 items-center gap-1">
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        {where && (
          <TooltipProvider delayDuration={150}>
            <HelpTooltip label="Onde encontrar as credenciais do Inter">{where}</HelpTooltip>
          </TooltipProvider>
        )}
      </div>
      <div ref={shake.ref} className={cn(shake.className, "min-w-0")}>
        {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
      </div>
      {help && <p id={id + "-help"} className="text-pretty text-sm text-muted-foreground">{help}</p>}
      {error && <p id={id + "-error"} role="alert" className="text-pretty text-sm text-destructive">{error.message}</p>}
    </div>
  );
}

function PemField({ id, name, label, accept, error }: {
  id: string; name: "certificate" | "privateKey"; label: string; accept: string; error?: ShakeableFieldError;
}) {
  const [fileName, setFileName] = useState("");
  return (
    <Field id={id} label={label} error={error}>
      {(props) => (
        <div className="grid gap-1">
          <Input {...props} name={name} type="file" accept={accept} required className="h-auto min-h-11"
            onChange={event => setFileName(event.currentTarget.files?.[0]?.name ?? "")} />
          <p className="truncate text-xs text-muted-foreground" aria-live="polite">
            <TextSoft text={fileName ? "Arquivo selecionado: " + fileName : "Arquivo em PEM, com até 16 KB."} />
          </p>
        </div>
      )}
    </Field>
  );
}
