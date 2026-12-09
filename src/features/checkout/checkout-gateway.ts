import { z } from "zod";
import { pixAmountSchema, pixQrCodeSchema } from "@/features/pix-receive/pix-receipt";
import { shareTokenSchema } from "@/features/receipts/pix-receipt-share";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { turnstileHeader } from "@/lib/turnstile";
import { checkoutDraftSchema, checkoutPaymentMethod, checkoutPaymentMethods, pixCheckoutMethods, type CheckoutDraft } from "./checkout-draft";
import { checkoutPayerSchema, type CheckoutPayer } from "./checkout-payer";
import { checkoutMaximumInstallments, checkoutPaymentTermsSchema, checkoutPricingVersion, merchantCheckoutPricingSchema } from "./checkout-payment-terms";

export { shareTokenSchema as checkoutTokenSchema };
export const checkoutSaveUnavailable = "Não foi possível salvar a personalização do checkout.";
export const checkoutLinkUnavailable = "O link do checkout está indisponível ou expirou.";
export const checkoutQueryUnavailable = "Não foi possível consultar o checkout. Tente novamente.";
export const checkoutLinkCreationUnavailable = "Não foi possível criar o link do checkout.";
export const checkoutPricingUnavailable = "Não foi possível consultar as condições do checkout.";
export const checkoutStartUnavailable = "Não foi possível gerar o Pix. Tente novamente.";
export const checkoutCardUnavailable = "Não foi possível iniciar o pagamento com cartão.";
export const checkoutCardRequestTimeoutMs = 25_000;
export const checkoutDesignResponse = z.object({
  design: checkoutDraftSchema.nullable(),
  linkLimitInCents: pixAmountSchema.nullish(),
  cardLimitInCents: pixAmountSchema.nullish(),
  pixCheckoutAvailable: z.boolean().optional(),
  cardCheckoutAvailable: z.boolean().optional(),
  sandbox: z.boolean().optional(),
});
export const savedCheckoutDesignResponse = z.object({ design: checkoutDraftSchema });
export const checkoutLinkResponse = z.object({ shareToken: shareTokenSchema, expiresAt: z.iso.datetime() });
export const checkoutLinkInput = z.strictObject({
  idempotencyKey: z.uuidv4(),
  amountInCents: pixAmountSchema,
  description: z.string().trim().max(80).refine((value) => !/[\p{Cc}\p{Cf}]/u.test(value)).optional(),
  splitRuleId: z.uuidv4().optional(),
  pricingVersion: checkoutPricingVersion.optional(),
  paymentTerms: checkoutPaymentTermsSchema.optional(),
});
export const checkoutStartInput = checkoutPayerSchema.extend({ shareToken: shareTokenSchema });
const installmentCount = z.int().min(1).max(checkoutMaximumInstallments);
export const checkoutCardStartInput = z.strictObject({ shareToken: shareTokenSchema });
export const checkoutStartResponse = z.object({ accepted: z.literal(true), waitingForCard: z.literal(true).optional() });
const httpsRedirectUrl = z.string().max(2048).pipe(z.url({ protocol: /^https$/ })).refine((href) => {
  const url = new URL(href);
  return !url.username && !url.password;
});

export const hostedCheckoutResponse = z.object({
  redirectUrl: httpsRedirectUrl,
  attemptId: z.uuidv4(),
  sandbox: z.boolean().optional(),
});

export const publicCheckoutStatus = z.object({
  status: z.enum(["ready", "preparing", "pending", "review", "paid", "failed", "refunded", "unavailable"]),
  settledAt: z.iso.datetime().nullable(),
  settledDate: z.iso.date().nullable(),
  confirmedAt: z.iso.datetime().nullish(),
  successUrl: httpsRedirectUrl.nullish(),
  failureUrl: httpsRedirectUrl.nullish(),
  resumeCardAvailable: z.boolean().optional(),
  cardCheckoutAvailable: z.boolean().optional(),
  pixSwitchAvailable: z.boolean().optional(),
  cardCancellationPending: z.boolean().optional(),
  installmentCount: installmentCount.optional(),
  paymentAmountInCents: pixAmountSchema.optional(),
  method: checkoutPaymentMethod.nullish(),
  paymentError: z.string().max(240).nullish(),
  settlementPending: z.boolean().optional(),
  sandbox: z.boolean().optional(),
});

export const publicCheckoutResponse = publicCheckoutStatus.extend({
  design: checkoutDraftSchema.nullable(),
  brandName: z.string().trim().min(1).max(56),
  amountInCents: pixAmountSchema,
  expiresAt: z.iso.datetime(),
  code: pixQrCodeSchema.nullable(),
  description: z.string().max(80).nullish(),
  subtotalInCents: pixAmountSchema.optional(),
  paymentTerms: checkoutPaymentTermsSchema.optional(),
  paymentMethods: checkoutPaymentMethods.default(pixCheckoutMethods),
  payerCpfRequired: z.boolean().optional(),
});
export type PublicCheckout = z.infer<typeof publicCheckoutResponse>;

function postJson(data: object, signal?: AbortSignal, turnstileToken?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (turnstileToken) headers[turnstileHeader] = turnstileToken;
  return { method: "POST", headers, body: JSON.stringify(data), signal };
}

export function saveCheckoutDesign(draft: CheckoutDraft) {
  return requestPixGateway("/api/merchant/checkout/design", savedCheckoutDesignResponse,
    checkoutSaveUnavailable, postJson(draft));
}

export function createCheckoutLink(id: string) {
  return requestPixGateway("/api/merchant/checkout/charges/" + encodeURIComponent(id) + "/link",
    checkoutLinkResponse, "Não foi possível gerar o link do checkout.", postJson({}));
}

export function readCheckoutPricing(signal: AbortSignal) {
  return requestPixGateway("/api/merchant/checkout/pricing", merchantCheckoutPricingSchema, checkoutPricingUnavailable, { signal });
}

export function createPayableCheckoutLink(input: Omit<z.infer<typeof checkoutLinkInput>, "paymentTerms" | "pricingVersion"> & { pricingVersion: number }) {
  return requestPixGateway("/api/merchant/checkout/links", checkoutLinkResponse, checkoutLinkCreationUnavailable, postJson(input));
}

export function startCheckout(token: string, payer: CheckoutPayer, turnstileToken?: string) {
  return requestPixGateway("/api/public/checkout/start", checkoutStartResponse, checkoutStartUnavailable,
    { ...postJson({ shareToken: token, ...payer }, undefined, turnstileToken), timeoutMs: checkoutCardRequestTimeoutMs + 5_000 });
}

export function startCheckoutCard(shareToken: string, turnstileToken?: string) {
  return requestPixGateway("/api/public/checkout/card", hostedCheckoutResponse, checkoutCardUnavailable,
    { ...postJson({ shareToken }, undefined, turnstileToken), timeoutMs: checkoutCardRequestTimeoutMs + 5_000 });
}

export function resolveCheckout(token: string, signal: AbortSignal) {
  return requestPixGateway("/api/public/checkout", publicCheckoutResponse, checkoutQueryUnavailable,
    postJson({ shareToken: token }, signal));
}

export function resolveCheckoutStatus(token: string, signal: AbortSignal) {
  return requestPixGateway("/api/public/checkout", publicCheckoutStatus, checkoutQueryUnavailable,
    postJson({ shareToken: token, statusOnly: true }, signal));
}
