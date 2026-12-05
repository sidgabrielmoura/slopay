import { useCallback, useEffect, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { BrandImage } from "@/components/shared/brand-image";
import { Button } from "@/components/ui/button";
import { HelpTooltip } from "@/components/ui/help-tooltip";
import { LoadingConfirmation } from "@/components/ui/loading-indicator";
import { NumberPopIn } from "@/components/ui/value-motion";
import { PixReceiptDocument, PixReceiptTicket } from "@/features/receipts/pix-receipt-ticket";
import { formatCentsToBrl } from "@/lib/money";
import { cn } from "@/lib/utils";
import { checkoutLogoSize, checkoutMethodsForWallet, defaultCheckoutDraft, type CheckoutBlocks, type CheckoutDraft, type CheckoutExample, type CheckoutPaymentMethod } from "./checkout-draft";
import { CheckoutGrid } from "./checkout-grid";
import { CheckoutNoticeStrip } from "./checkout-notice-strip";
import { CheckoutPayerForm } from "./checkout-payer-form";
import { installmentLabel, type CheckoutQuote } from "./checkout-payment-terms";
import { CheckoutSummaryImage } from "./checkout-summary-image";
import styles from "./checkout-editor.module.css";

export type CheckoutPreviewDevice = "desktop" | "mobile";
export type CheckoutPreviewStage = "payment" | "confirmation";

type PublishedCharge = {
  amountInCents: number;
  quote?: CheckoutQuote;
  installmentCount?: number;
  previousAmountInCents?: number | null;
  onTotalMotionEnd?: () => void;
  recipientName: string;
  methods?: CheckoutPaymentMethod[];
  method?: CheckoutPaymentMethod | null;
  sandbox?: boolean;
  description?: string | null;
  settledAt: string | null;
  settledDate: string | null;
  returnUrl?: string | null;
  payment: ReactNode;
};

const emptyParty = { name: null, document: null, institution: null, ispb: null };

function accentInk(accent: string) {
  const [red, green, blue] = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(accent.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722 >= 0.179 ? "#000000" : "#FFFFFF";
}

export function CheckoutPreview({ draft, device, stage, example, simulation, summaryImageControl, charge, toolbar, onReorder,
  cardCheckoutAvailable = false }: {
  draft: CheckoutDraft;
  device?: CheckoutPreviewDevice;
  stage: CheckoutPreviewStage;
  example?: CheckoutExample;
  simulation?: { onConfirm: (method: CheckoutPaymentMethod) => void; settledAt: string | null; method?: CheckoutPaymentMethod };
  summaryImageControl?: ReactNode;
  charge?: PublishedCharge;
  toolbar?: ReactNode;
  onReorder?: (blocks: CheckoutBlocks) => void;
  cardCheckoutAvailable?: boolean;
}) {
  const returnUrl = charge?.returnUrl;
  useEffect(() => {
    if (!returnUrl) return;
    const redirect = window.setTimeout(() => window.location.replace(returnUrl), 1500);
    return () => window.clearTimeout(redirect);
  }, [returnUrl]);
  const returnAction = returnUrl && (
    <div className="grid justify-items-center gap-2 text-center">
      <p role="status" className="text-sm text-muted-foreground">Redirecionando para a loja…</p>
      <Button asChild variant="outline">
        <a href={returnUrl} rel="noreferrer">Continuar para a loja</a>
      </Button>
    </div>
  );

  const brand = draft.brandName.trim();
  const freeLogo = draft.logoFormat === "free";
  const receiptRecipient = brand || charge?.recipientName;
  const methods = charge?.methods ?? checkoutMethodsForWallet(draft.paymentMethods, cardCheckoutAvailable);
  const defaultTitle = !methods.length ? "Pagamento" : methods.includes("CREDIT_CARD")
    ? methods.includes("PIX") ? "Pagamento" : "Pagar com cartão"
    : defaultCheckoutDraft.title;
  const title = !draft.title.trim() || draft.title.trim() === defaultCheckoutDraft.title ? defaultTitle : draft.title.trim();
  const instructions = draft.instructions.trim() || defaultCheckoutDraft.instructions;
  const buttonText = draft.buttonText.trim() || defaultCheckoutDraft.buttonText;
  const embedded = Boolean(device);
  const Heading = embedded ? "h3" : "h1";
  const settledAt = charge?.settledAt ?? simulation?.settledAt ?? null;
  const amountInCents = charge?.amountInCents ?? example?.amountInCents ?? null;
  const exampleAdjustments = !charge && example?.adjustments && example.amountInCents > 0 &&
    example.amountInCents >= example.adjustments.serviceFeeInCents ? example.adjustments : undefined;
  const serviceFee = charge?.quote?.serviceFeeInCents ?? exampleAdjustments?.serviceFeeInCents ?? 0;
  const discount = charge?.quote?.discountInCents ?? exampleAdjustments?.discountInCents ?? 0;
  const priceLines = [
    { label: "Subtotal", amount: charge?.quote?.subtotalInCents ?? (amountInCents ?? 0) - serviceFee + discount },
    { label: "Taxa de serviço", amount: serviceFee, help: true },
    { label: "Desconto", amount: discount ? -discount : 0 },
  ].filter((line, index) => !charge?.quote || index === 0 || line.amount !== 0);
  const method = charge?.method ?? simulation?.method ?? (methods.includes("PIX") ? "PIX" : methods[0]);
  const formattedTotal = amountInCents === null ? null : formatCentsToBrl(amountInCents);
  const previous = charge?.previousAmountInCents;
  const installments = charge?.installmentCount !== undefined && charge.installmentCount > 1 && amountInCents !== null
    ? installmentLabel(amountInCents, charge.installmentCount) : null;
  const confirmationContext = charge?.sandbox ? "Pagamento de teste · Sandbox"
    : charge ? brand : settledAt ? "Simulação de pagamento" : "Prévia da confirmação";
  const focusConfirmation = useCallback((heading: HTMLHeadingElement | null) => heading?.focus(), []);

  return (
    <article aria-label={charge ? "Checkout de pagamento" : "Prévia da página de pagamento"} className={styles.preview} data-device={device}
      data-theme={draft.theme} data-font={draft.font} style={{
        "--checkout-accent": draft.accent, "--checkout-button-ink": accentInk(draft.accent),
      } as CSSProperties}>
      {!embedded && <CheckoutNoticeStrip pixOnly={!methods.includes("CREDIT_CARD")} />}
      {toolbar}
      {brand || draft.logo ? (
        <header className="border-b border-border bg-card">
          <div className={styles.brandBar}>
            {draft.logo && (
              <div data-format={draft.logoFormat}
                className={cn(styles.brandLogo, !freeLogo && "overflow-hidden rounded-lg border border-border bg-background")}
                style={{ "--checkout-logo-scale": draft.logoSizePercent / checkoutLogoSize.initial,
                  "--checkout-logo-width": `${draft.logoSizePercent / checkoutLogoSize.max * 100}%` } as CSSProperties}>
                <Image src={draft.logo} alt={brand ? "" : "Logotipo da marca"} fill unoptimized
                  className={freeLogo ? "object-contain" : "object-cover"} />
              </div>
            )}
            {brand && <p className="max-w-full wrap-anywhere text-balance text-center text-xl font-semibold sm:text-2xl">{brand}</p>}
          </div>
        </header>
      ) : embedded && <div className={styles.brandBar} aria-hidden="true" />}

      {stage === "confirmation" && methods.length > 0 ? (
        <section className={cn(styles.confirmation, returnUrl && "gap-4")}
          aria-label={charge ? "Pagamento aprovado" : settledAt ? "Pagamento aprovado na simulação" : "Confirmação"}>
          {method === "CREDIT_CARD" ? (
            <PixReceiptTicket label="Confirmação do pagamento com cartão">
              <div className="grid justify-items-center gap-3 p-5 text-center sm:p-6">
                <LoadingConfirmation animate size={44} />
                <Heading className="text-balance text-xl font-semibold" tabIndex={-1} ref={charge || settledAt ? focusConfirmation : undefined}>
                  Pagamento com cartão aprovado
                </Heading>
                {confirmationContext && <p className="text-sm text-muted-foreground">{confirmationContext}</p>}
                {formattedTotal && <p className="text-2xl font-semibold tabular-nums">{formattedTotal}</p>}
                {installments && <p className="text-sm text-muted-foreground tabular-nums">{installments}</p>}
                <p className="text-pretty text-sm">{draft.confirmation.trim() || defaultCheckoutDraft.confirmation}</p>
              </div>
            </PixReceiptTicket>
          ) : <PixReceiptTicket>
            <PixReceiptDocument data={{
              receipt: {
                direction: "IN", environment: charge?.sandbox ? "sandbox" : "live", simulated: false,
                amountInCents,
                feeInCents: null, netInCents: null, settledAt, settledDate: charge?.settledDate ?? null,
                endToEndId: null, officialUrl: null,
                counterparty: emptyParty,
                payer: example ? { ...emptyParty, name: example.payerName, source: "PROVIDER" } : null,
                recipient: receiptRecipient ? { ...emptyParty, name: receiptRecipient, source: "SLOPAY" } : null,
              },
            }} confirmation={{
              message: draft.confirmation.trim() || defaultCheckoutDraft.confirmation,
              kind: charge ? "approved" : settledAt ? "simulation" : "preview",
              embedded, light: draft.theme === "light",
            }} headingRef={charge || settledAt ? focusConfirmation : undefined} />
          </PixReceiptTicket>}
          {returnAction}
        </section>
      ) : (
        <CheckoutGrid draft={draft} onReorder={onReorder} elements={{
          image: summaryImageControl ?? (draft.summaryImage && <CheckoutSummaryImage src={draft.summaryImage} fit={draft.summaryImageFit} />),
          summary: (
            <div className="min-w-0">
              <section aria-label="Resumo da cobrança" className={styles.summary}>
                <p className="text-xs font-medium text-muted-foreground">Resumo</p>
                <p className={cn(styles.previewTitle, "mt-2 wrap-anywhere text-pretty text-base font-semibold")}>
                  {charge ? charge.description ?? (methods.includes("CREDIT_CARD") ? "Cobrança" : "Cobrança Pix")
                    : example?.chargeTitle.trim() || "Descrição da cobrança"}
                </p>
                <dl className="mt-4 grid gap-2">
                  {priceLines.map(({ label, amount, help }) => (
                    <div key={label} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <dt className="flex items-center gap-1 text-sm text-muted-foreground">
                        {label}
                        {help && <HelpTooltip label="O que é a taxa de serviço?" className="size-7 pointer-coarse:size-11">
                          Acréscimo ao subtotal pago pelo comprador, quando aplicável.
                        </HelpTooltip>}
                      </dt>
                      <dd className="text-right text-sm tabular-nums">{amountInCents === null ? "—" : formatCentsToBrl(amount)}</dd>
                    </div>
                  ))}
                  <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-border pt-3">
                    <dt className="text-sm text-muted-foreground">Total</dt>
                    <dd className={cn("min-w-0 wrap-anywhere text-right font-semibold tabular-nums",
                      amountInCents !== null ? "text-xl @md:text-2xl" : "text-sm text-muted-foreground")}>
                      {formattedTotal && previous != null && previous !== amountInCents && charge?.onTotalMotionEnd ? (
                        <>
                          <span className="sr-only">{formattedTotal}</span>
                          <NumberPopIn from={formatCentsToBrl(previous)} to={formattedTotal} onEnd={charge.onTotalMotionEnd} />
                        </>
                      ) : formattedTotal ?? "Definido na emissão"}
                    </dd>
                  </div>
                  {installments && (
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                      <dt className="text-muted-foreground">Parcelamento</dt>
                      <dd className="font-medium tabular-nums">{installments}</dd>
                    </div>
                  )}
                </dl>
              </section>
            </div>
          ),

          payment: (
            <section className={styles.payment} aria-label="Pagamento">
              <div className="grid gap-2">
                <Heading className={cn(styles.previewTitle, "wrap-anywhere text-balance text-2xl font-semibold @2xl:text-3xl")}>{title}</Heading>
                {charge?.sandbox && <p className="text-sm text-muted-foreground">Checkout de teste · Sandbox</p>}
                <p className="wrap-anywhere whitespace-pre-line text-pretty text-sm text-muted-foreground">{instructions}</p>
              </div>
              {charge ? <>{charge.payment}{returnAction}</> : methods.length ? (
                <>
                  <CheckoutPayerForm key={methods.join()} buttonText={buttonText} methods={methods} previewName={example?.payerName}
                    simulation={simulation ? { onConfirm: simulation.onConfirm, disabled: example?.amountInCents === 0 } : undefined} />
                  {simulation && example?.amountInCents === 0 && (
                    <p className="text-sm text-muted-foreground">Defina um valor de exemplo maior que zero na personalização.</p>
                  )}
                </>
              ) : <p role="status" className="text-sm text-muted-foreground">Nenhuma forma de pagamento disponível para esta prévia.</p>}
            </section>
          ),
        }} />
      )}
      <footer className="mt-auto flex min-h-15 shrink-0 items-center justify-center border-t border-border px-4">
        <BrandImage variant={draft.theme === "light" ? "graphite" : "logo"} className="h-5" />
      </footer>
    </article>
  );
}
