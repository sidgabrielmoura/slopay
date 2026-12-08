"use client";

import { useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { adminPixPayerPolicy, type PixPayerPolicyDraft, type PixPayerPolicyView } from "../admin-pix-payer-policy";
import { retryAdminRead } from "../admin-query";
import { CompanyReadError } from "./company-display";

export function AdminPixPayerPolicyCard({ adminId, companyId }: { adminId: string; companyId?: string }) {
  const heading = useId();
  const Heading = companyId ? "h2" : "h3";
  const client = useQueryClient();
  const result = useQuery({
    queryKey: ["admin-pix-payer-policy", adminId, companyId ?? "global"],
    queryFn: ({ signal }) => adminPixPayerPolicy.read(companyId, signal), retry: retryAdminRead,
  });

  return (
    <Card role="region" aria-labelledby={heading} className="min-w-0">
      <div className="px-5 py-4">
        <Heading id={heading} className="text-balance text-lg font-semibold">Verificação do pagador Pix</Heading>
        <p className="mt-1 text-pretty text-sm text-muted-foreground">
          {companyId ? "Regra de recebimento Pix aplicada a esta empresa." : "Configure o padrão de recebimento Pix para todas as contas."}
        </p>
      </div>
      {result.isPending ? <Skeleton className="mx-5 mb-5 h-16 animate-none" /> : result.isError ? (
        <CompanyReadError title="Verificação do pagador indisponível" retry={() => void result.refetch()} />
      ) : (
        <PixPayerPolicyToggle view={result.data} companyId={companyId}
          onSaved={() => void client.invalidateQueries({ queryKey: ["admin-pix-payer-policy", adminId] })} />
      )}
    </Card>
  );
}

function PixPayerPolicyToggle({ view, companyId, onSaved }: {
  view: PixPayerPolicyView; companyId?: string; onSaved: () => void;
}) {
  const id = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const saved = useRef(false);
  const [draft, setDraft] = useState<PixPayerPolicyDraft | null>(null);
  const label = companyId ? "Dispensar verificação do CPF" : "Verificar CPF do pagador";
  const checked = companyId ? view.exempt : view.globalRequired;
  const description = companyId
    ? "A dispensa vale para novas cobranças e retoma a conciliação de Pix em revisão por CPF sem confirmação nesta empresa."
    : "Quando desativada, cobranças em revisão por CPF sem confirmação voltam à conciliação neste ambiente.";
  const disabling = draft && (companyId ? draft.value : !draft.value);

  return (
    <div className="border-t border-border px-5 py-4">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <label htmlFor={id} className="text-sm font-medium">{label}</label>
          <p id={id + "-description"} className="max-w-prose text-pretty text-sm text-muted-foreground">{description}</p>
          {companyId && <Badge variant={view.required ? "success" : "secondary"}>
            {view.exempt ? "Exceção ativa" : view.globalRequired ? "Obrigatória pelo padrão global" : "Padrão global desativado"}
          </Badge>}
        </div>
        <Switch id={id} ref={toggle} aria-describedby={id + "-description"} checked={checked}
          onCheckedChange={value => setDraft({ companyId, value, version: view.version, globalVersion: view.globalVersion })} />
      </div>
      {draft && <IntegrationConfirmationDialog scope={JSON.stringify(draft)} title="Confirmar regra do Pix"
        description="Confirme sua identidade para aplicar a alteração na verificação de CPF."
        completed="Regra atualizada" options={() => adminPixPayerPolicy.options(draft)}
        apply={proof => adminPixPayerPolicy.save(draft, proof)} onSuccess={() => { saved.current = true; }}
        onClose={() => { setDraft(null); if (saved.current) { saved.current = false; onSaved(); } }}
        restoreFocus={() => toggle.current?.focus()} preventOutsideClose>
        <p className="rounded-lg border border-border p-3 text-pretty text-sm">
          {companyId ? (draft.value ? "Dispensar a empresa da verificação." : "Voltar a seguir o padrão global.")
            : (draft.value ? "Exigir a verificação para as contas que seguem o padrão global." : "Desativar a exigência global.")}{" "}
          {disabling && "Pix em revisão por CPF sem confirmação voltarão à conciliação. Divergências confirmadas ficam em revisão. "}
          {view.environment === "sandbox" ? "Ambiente Sandbox." : "Ambiente de produção."}
        </p>
      </IntegrationConfirmationDialog>}
    </div>
  );
}
