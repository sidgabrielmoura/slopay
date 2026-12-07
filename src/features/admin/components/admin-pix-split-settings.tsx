"use client";

import { useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { GlideSelect } from "@/components/ui/glide-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { maxSplitCents } from "@/features/pix-split/pix-split";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { formatCentsToBrl } from "@/lib/money";
import { useLivePixSplit } from "@/providers/app-providers";
import { adminPixSplit, splitSettingsDraft, type SplitSettingsDraft, type SplitSettingsView } from "../admin-pix-split";
import { retryAdminRead } from "../admin-query";

const recipientOptions = Array.from({ length: 10 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }));
const companyRuleOptions = [
  { value: "inherit", label: "Seguir configuração global" },
  { value: "manual", label: "Configurar manualmente" },
];

export function AdminPixSplitSettings({ adminId, companyId, development }: {
  adminId: string; companyId?: string; development: boolean;
}) {
  const title = useId();
  const Heading = companyId ? "h2" : "h3";
  const cache = useQueryClient();
  const live = useLivePixSplit();
  const available = development || live;
  const settings = useQuery({
    queryKey: ["admin-pix-split-settings", adminId, companyId ?? "platform"],
    queryFn: ({ signal }) => adminPixSplit.read(companyId, signal),
    enabled: available,
    retry: retryAdminRead,
  });
  const view = settings.isSuccess ? settings.data : undefined;
  const status = view && (!view.eligible ? "Conta inelegível" : view.effectiveEnabled ? "Ativo"
    : companyId && !view.platform.enabled ? "Desativado globalmente" : "Desativado");

  return (
    <Card role="region" aria-labelledby={title} aria-busy={available && settings.isPending} className="@container min-w-0">
      <header className="flex flex-col gap-3 px-5 py-4 @lg:flex-row @lg:justify-between">
        <div className="min-w-0 space-y-1">
          <Heading id={title} className="text-balance text-lg font-semibold">Split de pagamentos</Heading>
          <p className="text-pretty text-sm text-muted-foreground">
            {!available ? "O split Pix está indisponível neste ambiente."
              : companyId ? "Use a regra global ou defina uma exceção para esta empresa."
                : live ? "Defina as regras globais de split em produção." : "Defina as regras globais de split no Sandbox."}
          </p>
        </div>
        {available && view && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 self-start" aria-live="polite">
            <span className="text-xs text-muted-foreground">Status atual</span>
            <Badge variant={view.effectiveEnabled ? "success" : "secondary"}>{status}</Badge>
          </div>
        )}
      </header>
      {available && (settings.isPending ? (
        <div className="space-y-5 border-t border-border p-5" aria-hidden="true">
          <Skeleton className="h-11 max-w-2xl animate-none" />
          <div className="grid max-w-2xl gap-4 @lg:grid-cols-2">
            <Skeleton className="h-16 animate-none" />
            <Skeleton className="h-16 animate-none" />
          </div>
        </div>
      ) : settings.isError ? (
        <div className="grid justify-items-center gap-3 border-t border-border p-5 text-center">
          <p className="text-pretty text-sm font-medium">Configuração do split indisponível</p>
          <Button type="button" variant="outline" className="h-11" disabled={settings.isFetching} onClick={() => void settings.refetch()}>
            {settings.isFetching ? "Consultando…" : "Tentar novamente"}
          </Button>
        </div>
      ) : (
        <SplitPolicyForm key={settings.data.version + ":" + settings.data.platform.version} view={settings.data} companyId={companyId} live={live}
          onSaved={() => void cache.invalidateQueries({ queryKey: ["admin-pix-split-settings", adminId] })} />
      ))}
    </Card>
  );
}

function SplitPolicyForm({ view, companyId, live, onSaved }: { view: SplitSettingsView; companyId?: string; live: boolean; onSaved: () => void }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [rule, setRule] = useState(view.enabled === null ? "inherit" : "manual");
  const [enabled, setEnabled] = useState(view.enabled ?? (view.platform.enabled && view.eligible));
  const [maxRecipients, setMaxRecipients] = useState(view.maxRecipients);
  const [maxAmount, setMaxAmount] = useState(view.maxAmountInCents);
  const [review, setReview] = useState<SplitSettingsDraft>();
  const followsGlobal = Boolean(companyId) && rule === "inherit";
  const draft = {
    scope: view.scope, targetId: companyId, enabled: followsGlobal ? null : enabled,
    maxRecipients: followsGlobal ? null : maxRecipients, maxAmountInCents: followsGlobal ? null : maxAmount,
    version: view.version, ...(companyId && { globalVersion: view.platform.version }),
  };
  const changed = draft.enabled !== view.enabled || draft.maxRecipients !== view.maxRecipients || draft.maxAmountInCents !== view.maxAmountInCents;
  const parsed = splitSettingsDraft.safeParse(draft);
  const canReview = changed && parsed.success && (draft.enabled !== true || view.eligible);
  const invalidAmount = draft.maxAmountInCents !== null && draft.maxAmountInCents < 500;
  return <form className="border-t border-border" onSubmit={event => {
    event.preventDefault();
    if (canReview) setReview(parsed.data);
  }}>
    <div className="p-5">
      <div className="grid gap-5">
        {companyId && <div className="grid min-w-0 gap-2">
          <label id={id + "-rule-label"} htmlFor={id + "-rule"} className="text-sm font-medium">Regra da empresa</label>
          <GlideSelect id={id + "-rule"} aria-labelledby={id + "-rule-label"} aria-describedby={id + "-rule-help"}
            size="lg" className="w-full" options={companyRuleOptions} value={rule} onChange={setRule} />
          <p id={id + "-rule-help"} className="text-pretty text-sm text-muted-foreground">
            {followsGlobal ? "A disponibilidade e os limites acompanham as preferências globais."
              : "Defina a disponibilidade e os limites do split para esta empresa."}
          </p>
        </div>}
        {!followsGlobal && <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
          <label htmlFor={id} className="flex min-h-11 min-w-0 cursor-pointer items-center text-pretty text-sm font-medium">
            {companyId ? "Habilitar split para esta empresa" : live ? "Habilitar split em produção" : "Habilitar split no Sandbox"}
          </label>
          <Switch id={id} checked={enabled} disabled={!view.eligible && !enabled} onCheckedChange={setEnabled} />
        </div>}
        <fieldset className="min-w-0">
          <legend className="mb-3 text-sm font-semibold">Limites por cobrança</legend>
          <div className="grid items-start gap-4 @lg:grid-cols-2">
            <div className="grid min-w-0 gap-2">
              <label id={id + "-recipients-label"} htmlFor={id + "-recipients"} className="text-sm text-muted-foreground">Máximo de recebedores</label>
              <GlideSelect id={id + "-recipients"} aria-labelledby={id + "-recipients-label"} size="lg" className="w-full tabular-nums"
                disabled={followsGlobal} value={draft.maxRecipients === null ? "inherit" : String(draft.maxRecipients)}
                options={companyId ? [{ value: "inherit", label: "Seguir limite global (" + view.platform.maxRecipients + ")" }, ...recipientOptions] : recipientOptions}
                onChange={value => setMaxRecipients(value === "inherit" ? null : Number(value))} />
            </div>
            <div className="grid min-w-0 gap-2">
              <label htmlFor={id + "-amount"} className="text-sm text-muted-foreground">Valor máximo</label>
              <CurrencyInput id={id + "-amount"} maxInCents={maxSplitCents} disabled={draft.maxAmountInCents === null}
                className="border-border text-sm font-medium aria-invalid:border-destructive"
                aria-invalid={invalidAmount || undefined} aria-describedby={invalidAmount ? id + "-amount-error" : undefined}
                valueInCents={draft.maxAmountInCents ?? view.platform.maxAmountInCents} onValueChange={setMaxAmount} />
              {invalidAmount && <p id={id + "-amount-error"} role="alert" className="text-sm text-destructive">Informe pelo menos R$ 5,00.</p>}
              {companyId && !followsGlobal && <label className="flex w-fit items-center gap-2 text-sm">
                <Checkbox checked={maxAmount === null} onChange={event => setMaxAmount(event.target.checked ? null : view.platform.maxAmountInCents)} />
                Seguir valor global
              </label>}
            </div>
          </div>
          {companyId && !followsGlobal && <p className="mt-3 text-pretty text-xs text-muted-foreground">
            O valor máximo manual vale para esta empresa, mesmo acima do global. Para o número de recebedores, vale o menor limite.
          </p>}
        </fieldset>
      </div>
    </div>
    <div className="flex flex-col gap-3 border-t border-border px-5 py-4 @sm:flex-row @sm:items-center">
      {changed && <p className="text-sm text-muted-foreground">Alterações não salvas</p>}
      <Button ref={button} type="submit" className="h-11 @sm:ms-auto"
        disabled={!canReview}>Revisar alterações</Button>
    </div>
    {review && <AdminPixSplitConfirmation draft={review} onClose={() => setReview(undefined)}
      restoreFocus={() => button.current?.focus()} onChange={onSaved} />}
  </form>;
}

export function AdminPixSplitConfirmation({ draft, walletName, onClose, onChange, restoreFocus }: {
  draft: SplitSettingsDraft; walletName?: string; onClose: () => void; onChange: () => void; restoreFocus: () => void;
}) {
  const saved = useRef(false);
  return <IntegrationConfirmationDialog
    scope={JSON.stringify(draft)} title="Confirmar configuração de split"
    description="Confirme sua identidade para aplicar a configuração." completed="Configuração salva"
    options={() => adminPixSplit.options(draft)} apply={proof => adminPixSplit.save(draft, proof)}
    onSuccess={() => { saved.current = true; }} restoreFocus={restoreFocus} preventOutsideClose
    onClose={() => { onClose(); if (saved.current) onChange(); }}>
    <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
      {walletName && <p className="break-words font-medium">{walletName}</p>}
      <p>{draft.enabled === null ? "Seguir configuração global" : draft.enabled ? "Split habilitado" : "Split desativado"}</p>
      {draft.scope !== "WALLET" && <dl className="space-y-1 tabular-nums">
        <div className="flex flex-wrap justify-between gap-2">
          <dt>Recebedores por cobrança</dt><dd>{draft.maxRecipients ?? "Limite global"}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <dt>Valor máximo</dt><dd>{draft.maxAmountInCents != null ? formatCentsToBrl(draft.maxAmountInCents) : "Valor global"}</dd>
        </div>
      </dl>}
    </div>
  </IntegrationConfirmationDialog>;
}

export function LiveWalletSplitSettings({ wallet, onClose, onChange, restoreFocus }: {
  wallet: { id: string; name: string }; onClose: () => void; onChange: () => void; restoreFocus: () => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<SplitSettingsDraft>();
  const [enabled, setEnabled] = useState<boolean>();
  const settings = useQuery({ queryKey: ["admin-live-wallet-split", wallet.id],
    queryFn: ({ signal }) => adminPixSplit.readWallet(wallet.id, signal), gcTime: 0, retry: retryAdminRead });
  const current = settings.data;
  const choice = enabled ?? current?.enabled ?? false;
  if (draft) return <AdminPixSplitConfirmation draft={draft} walletName={wallet.name} onClose={onClose}
    onChange={onChange} restoreFocus={restoreFocus} />;
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent onCloseAutoFocus={event => { event.preventDefault(); if (!draft) restoreFocus(); }}>
      <DialogTitle>Split Pix da carteira</DialogTitle>
      <DialogDescription>{wallet.name}</DialogDescription>
      {current ? <div className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={id} className="text-sm font-medium">Habilitar split nesta carteira</label>
          <Switch id={id} checked={choice} disabled={!current.eligible && !current.enabled} onCheckedChange={setEnabled} />
        </div>
        <p className="text-sm text-muted-foreground">
          {current.eligible ? "O repasse usa o saldo desta carteira e segue as regras globais."
            : "A carteira precisa estar ativa e habilitada para recebimentos e saques Pix."}
        </p>
        <Button type="button" disabled={choice === current.enabled || (choice && !current.eligible)}
          onClick={() => setDraft({ scope: "WALLET", targetId: wallet.id, version: current.version, enabled: choice })}>
          Revisar configuração
        </Button>
      </div> : settings.isError ? <Button type="button" variant="outline" onClick={() => void settings.refetch()}>
        Tentar consultar novamente
      </Button> : <Skeleton className="h-24" />}
    </DialogContent>
  </Dialog>;
}
