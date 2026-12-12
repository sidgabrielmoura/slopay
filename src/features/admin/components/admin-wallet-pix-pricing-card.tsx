"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CurrencyInput } from "@/components/ui/currency-input";
import { GlideSelect } from "@/components/ui/glide-select";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { formatCentsToBrl } from "@/lib/money";
import { adminPixFeeDetailKey, adminPixFeesListKey } from "../admin-pix-fees";
import { maxFixedPixFee } from "../admin-pix-pricing";
import {
  adminWalletPixPricing, describeWalletRate, formatWalletRatePercentage, walletRateDraft, walletRateModes,
  type WalletRateDraft, type WalletRateView,
} from "../admin-wallet-pix-pricing";
import { retryAdminRead } from "../admin-query";
import { CompanyReadError } from "./company-display";

const modeOptions = Object.entries(walletRateModes).map(([value, label]) => ({ value, label }));

export function AdminWalletPixPricingCard({ adminId, walletId, canEdit }: { adminId: string; walletId: string; canEdit: boolean }) {
  const heading = useId();
  const client = useQueryClient();
  const key = ["admin-wallet-pix-pricing", adminId, walletId] as const;
  const result = useQuery({
    queryKey: key, queryFn: ({ signal }) => adminWalletPixPricing.read(walletId, signal), retry: retryAdminRead,
  });
  return (
    <Card role="region" aria-labelledby={heading} className="grid min-w-0 gap-5 p-4 sm:p-5">
      <header className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted">
          <ArrowDownLeft className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={heading} className="text-lg font-semibold">Tarifa SloPay de recebimento</h2>
            {result.data && <Badge variant="secondary">{result.data.mode === "INHERIT" ? "Segue o padrão" : "Personalizada"}</Badge>}
          </div>
          <p className="text-pretty text-sm text-muted-foreground">
            Vale para empresas sem tarifa própria. A franquia mensal é compartilhada entre todas as carteiras da empresa.
          </p>
        </div>
      </header>
      {result.isPending ? <Skeleton className="h-36" />
        : result.isError ? <CompanyReadError title="Tarifa da carteira indisponível" retry={() => void result.refetch()} />
          : <WalletPricingForm key={result.data.version} view={result.data} canEdit={canEdit && result.data.editable}
            walletId={walletId} onSaved={() => {
              void client.invalidateQueries({ queryKey: key });
              void client.invalidateQueries({ queryKey: adminPixFeeDetailKey(adminId, walletId) });
              void client.invalidateQueries({ queryKey: adminPixFeesListKey(adminId) });
              void client.invalidateQueries({ queryKey: ["admin-audit", adminId] });
            }} />}
    </Card>
  );
}

function WalletPricingForm({ view, walletId, canEdit, onSaved }: {
  view: WalletRateView; walletId: string; canEdit: boolean; onSaved: () => void;
}) {
  const id = useId();
  const review = useRef<HTMLButtonElement>(null);
  const saved = useRef(false);
  const [mode, setMode] = useState(view.mode);
  const [fixedCents, setFixed] = useState(view.fixedCents);
  const [percent, setPercent] = useState(formatWalletRatePercentage(view.percentageUnits));
  const [minimumCents, setMinimum] = useState(view.minimumCents);
  const [amount, setAmount] = useState(10_000);
  const [reviewed, setReviewed] = useState<WalletRateDraft | null>(null);

  const fixed = mode === "FIXED" || mode === "COMBINED";
  const percentage = mode === "PERCENTAGE" || mode === "COMBINED";
  const units = percentage ? Math.round(Number(percent.replace(",", ".")) * 10_000) : 0;
  const draft = { mode, fixedCents: fixed ? fixedCents : 0, percentageUnits: units,
    minimumCents: mode === "INHERIT" ? 0 : minimumCents, version: view.version };
  const parsed = walletRateDraft.safeParse(draft);
  const terms = mode === "INHERIT" ? view.global : draft;
  const fee = parsed.success
    ? Math.max(terms.minimumCents, terms.fixedCents + Math.floor((amount * terms.percentageUnits + 500_000) / 1_000_000))
    : null;
  const unchanged = draft.mode === view.mode && draft.fixedCents === view.fixedCents &&
    draft.percentageUnits === view.percentageUnits && draft.minimumCents === view.minimumCents;

  function openReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (parsed.success && !unchanged && canEdit) setReviewed(parsed.data);
  }

  return (
    <>
      <form className="grid min-w-0 gap-5" onSubmit={openReview}>
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="grid min-w-0 gap-4">
            {canEdit ? (
              <>
                <div className="grid gap-2">
                  <label htmlFor={id + "-mode"} className="text-sm font-medium">Regra da carteira</label>
                  <GlideSelect id={id + "-mode"} aria-label="Regra da carteira" options={modeOptions} value={mode} size="lg"
                    className="w-full" onChange={(value) => setMode(walletRateDraft.shape.mode.parse(value))} />
                </div>
                {mode !== "INHERIT" && (
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                    {fixed && <div className="grid content-start gap-2">
                      <label htmlFor={id + "-fixed"} className="text-sm font-medium">Valor fixo</label>
                      <CurrencyInput id={id + "-fixed"} valueInCents={fixedCents} onValueChange={setFixed} maxInCents={maxFixedPixFee} />
                    </div>}
                    {percentage && <div className="grid content-start gap-2">
                      <label htmlFor={id + "-percent"} className="text-sm font-medium">Percentual sobre o bruto</label>
                      <div className="relative">
                        <Input id={id + "-percent"} type="text" inputMode="decimal" value={percent} className="h-11 pr-9 tabular-nums"
                          aria-invalid={parsed.success ? undefined : true} aria-describedby={parsed.success ? undefined : id + "-error"}
                          onChange={(event) => {
                            if (/^\d{0,3}(?:[.,]\d{0,4})?$/.test(event.target.value)) setPercent(event.target.value);
                          }} />
                        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-muted-foreground">%</span>
                      </div>
                      {!parsed.success && <p id={id + "-error"} className="text-sm text-destructive">Informe um percentual entre 0 e 100%.</p>}
                    </div>}
                    <div className="grid content-start gap-2">
                      <label htmlFor={id + "-minimum"} className="text-sm font-medium">Tarifa mínima <span className="text-muted-foreground">(opcional)</span></label>
                      <CurrencyInput id={id + "-minimum"} valueInCents={minimumCents} onValueChange={setMinimum} maxInCents={maxFixedPixFee} />
                      <p className="text-xs text-muted-foreground">Use R$ 0,00 para deixar sem mínimo.</p>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-2 text-sm">
                <p className="font-medium tabular-nums">{describeWalletRate(view)}</p>
                {!view.editable && <p className="text-muted-foreground">A edição fica disponível com o recebimento Pix ativo.</p>}
              </div>
            )}
          </div>
          <section aria-labelledby={id + "-simulation"} className="grid min-w-0 gap-3 rounded-lg border border-border bg-background p-4">
            <h3 id={id + "-simulation"} className="text-sm font-semibold">Simulação fora da franquia</h3>
            <div className="grid gap-2">
              <label htmlFor={id + "-amount"} className="text-sm text-muted-foreground">Valor da cobrança</label>
              <CurrencyInput id={id + "-amount"} valueInCents={amount} onValueChange={setAmount} maxInCents={maxFixedPixFee} />
            </div>
            <dl className="grid gap-2 border-t border-border pt-3 text-sm tabular-nums">
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-muted-foreground">Tarifa SloPay</dt>
                <dd>{fee === null ? "—" : formatCentsToBrl(fee)}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2 font-semibold">
                <dt>Líquido da empresa</dt>
                <dd>{fee === null || fee >= amount ? "—" : formatCentsToBrl(amount - fee)}</dd>
              </div>
            </dl>
            {fee !== null && amount <= fee && <p className="text-sm text-muted-foreground">A cobrança precisa ser maior que a tarifa.</p>}
          </section>
        </div>
        {canEdit && <div className="flex justify-end border-t border-border pt-4">
          <Button ref={review} type="submit" className="h-11" disabled={unchanged || !parsed.success}>Revisar tarifa</Button>
        </div>}
      </form>
      {reviewed && <IntegrationConfirmationDialog
        scope={`wallet-pix-pricing:${walletId}:${JSON.stringify(reviewed)}`}
        title="Confirmar tarifa da carteira" description="Confira a regra e confirme sua identidade para salvar."
        completed="Tarifa registrada" options={() => adminWalletPixPricing.options(walletId, reviewed)}
        apply={(proof) => adminWalletPixPricing.save(walletId, reviewed, proof)}
        onSuccess={() => { saved.current = true; }}
        onClose={() => {
          setReviewed(null);
          if (saved.current) {
            saved.current = false;
            onSaved();
          }
        }}
        restoreFocus={() => review.current?.focus()} preventOutsideClose
      >
        <div className="grid gap-1 rounded-lg border border-border bg-background p-4 text-sm">
          <p className="font-medium tabular-nums">{describeWalletRate(reviewed)}</p>
          {reviewed.minimumCents > 0 && <p>Tarifa mínima de {formatCentsToBrl(reviewed.minimumCents)} por Pix</p>}
          <p className="text-muted-foreground">Vale para novas cobranças de empresas sem tarifa própria.</p>
        </div>
      </IntegrationConfirmationDialog>}
    </>
  );
}
