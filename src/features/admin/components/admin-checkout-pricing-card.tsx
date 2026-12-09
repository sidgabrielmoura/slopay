"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { CurrencyInput } from "@/components/ui/currency-input";
import { GlideSelect } from "@/components/ui/glide-select";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonReveal } from "@/components/ui/skeleton-reveal";
import { checkoutMaximumInstallments, checkoutMinimumInstallment, type CheckoutPricing } from "@/features/checkout/checkout-payment-terms";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { MAX_PIX_AMOUNT_IN_CENTS } from "@/features/pix-receive/pix-receipt";
import { formatCentsToBrl } from "@/lib/money";
import { adminCheckoutPricing, type AdminCheckoutPricingView } from "../admin-checkout-pricing";
import { retryAdminRead } from "../admin-query";
import { CompanyReadError } from "./company-display";

const paymentMethods = [
  { label: "Pix", fee: "pixFeeCents", discount: "pixDiscountCents" },
  { label: "Cartão de crédito", fee: "cardFeeCents", discount: "cardDiscountCents" },
] as const;
const installmentOptions = Array.from({ length: checkoutMaximumInstallments }, (_, index) => ({
  value: String(index + 1), label: index === 0 ? "Somente à vista" : `Até ${index + 1}x`,
}));

export function AdminCheckoutPricingCard({ adminId }: { adminId: string }) {
  const heading = useId();
  const client = useQueryClient();
  const key = ["admin-checkout-pricing", adminId] as const;
  const result = useQuery({
    queryKey: key, queryFn: ({ signal }) => adminCheckoutPricing.read(signal), retry: retryAdminRead,
  });

  return (
    <Card role="region" className="min-w-0" aria-labelledby={heading}>
      <CardHeader className="gap-2 p-5 pb-4">
        <h2 id={heading} className="text-balance text-lg font-semibold">Condições do checkout</h2>
        <CardDescription className="max-w-prose text-pretty">
          Defina o que será cobrado ou descontado do comprador nos novos links de checkout.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-5 pb-5">
        <SkeletonReveal flow revealed={!result.isPending} skeleton={<Skeleton className="h-32 animate-none" />}>
          {result.isError ? <CompanyReadError title="Condições do checkout indisponíveis" retry={() => void result.refetch()} />
            : result.data && <CheckoutPricingForm key={result.data.version + ":" + result.data.pixBuyerFeeEnabled}
              view={result.data} onSaved={() => {
              void client.invalidateQueries({ queryKey: key });
              void client.invalidateQueries({ queryKey: ["checkout-pricing"] });
              void client.invalidateQueries({ queryKey: ["admin-audit", adminId] });
            }} />}
        </SkeletonReveal>
      </CardContent>
    </Card>
  );
}

function CheckoutPricingForm({ view, onSaved }: { view: AdminCheckoutPricingView; onSaved: () => void }) {
  const { pixBuyerFeeEnabled = true, ...pricing } = view;
  const id = useId();
  const reviewButton = useRef<HTMLButtonElement>(null);
  const saved = useRef(false);
  const [terms, setTerms] = useState(pricing);
  const [review, setReview] = useState<CheckoutPricing | null>(null);
  const changed = (Object.keys(pricing) as (keyof CheckoutPricing)[]).some(key => pricing[key] !== terms[key]);

  function openReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changed) setReview(terms);
  }

  return (
    <>
      <form onSubmit={openReview} className="grid min-w-0 gap-4">
        <div className="grid min-w-0 gap-x-6 gap-y-5 xl:grid-cols-2">
          {paymentMethods.map(({ label, fee, discount }) => (
            <fieldset key={fee} className="grid min-w-0 content-start gap-4 rounded-lg border border-border px-4 pb-4 pt-3">
              <legend className="pr-3 text-sm font-semibold">{label}</legend>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                {(fee === "cardFeeCents" || pixBuyerFeeEnabled) && <div className="grid min-w-0 gap-2">
                  <label htmlFor={id + fee} className="text-sm font-medium">Taxa de serviço</label>
                  <CurrencyInput id={id + fee} maxInCents={MAX_PIX_AMOUNT_IN_CENTS}
                    valueInCents={terms[fee]} onValueChange={value => setTerms(current => ({ ...current, [fee]: value }))} />
                </div>}
                <div className="grid min-w-0 gap-2">
                  <label htmlFor={id + discount} className="text-sm font-medium">Desconto</label>
                  <CurrencyInput id={id + discount} maxInCents={MAX_PIX_AMOUNT_IN_CENTS}
                    valueInCents={terms[discount]} onValueChange={value => setTerms(current => ({ ...current, [discount]: value }))} />
                </div>
              </div>
              {fee === "cardFeeCents" && (
                <div className="grid min-w-0 gap-2 sm:max-w-xs">
                  <label htmlFor={id + "-installments"} className="text-sm font-medium">Máximo de parcelas</label>
                  <GlideSelect id={id + "-installments"} aria-label="Máximo de parcelas" size="lg" className="w-full"
                    options={installmentOptions} value={String(terms.cardMaxInstallments)}
                    onChange={value => setTerms(current => ({ ...current, cardMaxInstallments: Number(value) }))} />
                  <p className="text-xs text-muted-foreground">Parcela mínima de {formatCentsToBrl(checkoutMinimumInstallment)}.</p>
                </div>
              )}
            </fieldset>
          ))}
        </div>
        <div className="flex justify-end border-t border-border pt-4">
          <Button ref={reviewButton} type="submit" className="h-11" disabled={!changed}>Revisar condições</Button>
        </div>
      </form>
      {review && <IntegrationConfirmationDialog
        scope={`checkout-pricing:${JSON.stringify(review)}`}
        title="Confirmar condições do checkout"
        description="Revise os valores e confirme sua identidade para aplicar a regra aos próximos links."
        completed="Condições do checkout salvas"
        options={() => adminCheckoutPricing.options(review)}
        apply={proof => adminCheckoutPricing.save(review, proof)}
        onSuccess={() => { saved.current = true; }}
        onClose={() => {
          setReview(null);
          if (saved.current) {
            saved.current = false;
            onSaved();
          }
        }}
        restoreFocus={() => reviewButton.current?.focus()}
        preventOutsideClose
      >
        <div className="grid min-w-0 gap-3 rounded-lg border border-border bg-background p-4 text-sm sm:grid-cols-2">
          {paymentMethods.map(({ label, fee, discount }) => (
            <div key={fee} className="space-y-1.5">
              <p className="font-semibold">{label}</p>
              <dl className="grid gap-1.5 tabular-nums">
                {(fee === "cardFeeCents" || pixBuyerFeeEnabled) &&
                  <div className="flex flex-wrap justify-between gap-x-2"><dt className="text-muted-foreground">Taxa</dt><dd>{formatCentsToBrl(review[fee])}</dd></div>}
                <div className="flex flex-wrap justify-between gap-x-2"><dt className="text-muted-foreground">Desconto</dt><dd>{formatCentsToBrl(review[discount])}</dd></div>
                {fee === "cardFeeCents" && <div className="flex flex-wrap justify-between gap-x-2">
                  <dt className="text-muted-foreground">Parcelamento</dt><dd>{installmentOptions[review.cardMaxInstallments - 1]?.label}</dd>
                </div>}
              </dl>
            </div>
          ))}
        </div>
      </IntegrationConfirmationDialog>}
    </>
  );
}
