import { z } from "zod";
import { MAX_PIX_AMOUNT_IN_CENTS } from "@/features/pix-receive/pix-receipt";
import { formatCentsToBrl } from "@/lib/money";
import type { CheckoutPaymentMethod } from "./checkout-draft";

export const checkoutMinimumInstallment = 500;
export const checkoutMaximumInstallments = 21;
const money = z.int().min(0).max(MAX_PIX_AMOUNT_IN_CENTS);

export const checkoutPaymentTermsSchema = z.strictObject({
  pixFeeCents: money,
  pixDiscountCents: money,
  cardFeeCents: money,
  cardDiscountCents: money,
  cardMaxInstallments: z.int().min(1).max(checkoutMaximumInstallments),
});

export const checkoutPricingVersion = z.int().min(0).max(MAX_PIX_AMOUNT_IN_CENTS);
export const checkoutPricingSchema = checkoutPaymentTermsSchema.extend({ version: checkoutPricingVersion });
/** Merchant pricing. Older backends omit `minimumChargeInCents`; callers fall back to the platform constant. */
export const merchantCheckoutPricingSchema = checkoutPricingSchema.extend({ minimumChargeInCents: z.int().positive().optional() });

export type CheckoutPaymentTerms = z.infer<typeof checkoutPaymentTermsSchema>;
export type CheckoutPricing = z.infer<typeof checkoutPricingSchema>;
export type CheckoutPaymentSelection = { method: CheckoutPaymentMethod; count: number };
export const defaultCheckoutPaymentTerms: CheckoutPaymentTerms = {
  pixFeeCents: 0, pixDiscountCents: 0, cardFeeCents: 0, cardDiscountCents: 0, cardMaxInstallments: 1,
};

export function checkoutQuote(subtotalInCents: number, terms: CheckoutPaymentTerms, method: CheckoutPaymentMethod) {
  const serviceFeeInCents = method === "PIX" ? terms.pixFeeCents : terms.cardFeeCents;
  const discountInCents = method === "PIX" ? terms.pixDiscountCents : terms.cardDiscountCents;
  return { subtotalInCents, serviceFeeInCents, discountInCents, totalInCents: subtotalInCents + serviceFeeInCents - discountInCents };
}

export type CheckoutQuote = ReturnType<typeof checkoutQuote>;

export function cardInstallmentBrandLimit(number: string, brand?: string) {
  const prefix = Number(number.slice(0, 4));
  const supported = brand ? brand === "VISA" || brand === "MASTERCARD"
    : number.startsWith("4") || /^5[1-5]/.test(number) || (prefix >= 2221 && prefix <= 2720);
  return supported ? checkoutMaximumInstallments : 12;
}

export function installmentLabel(total: number, count: number) {
  if (count === 1) return "À vista · " + formatCentsToBrl(total);
  const each = Math.floor(total / count);
  const last = total - each * (count - 1);
  return each === last ? `${count}x de ${formatCentsToBrl(each)}`
    : `${count - 1}x de ${formatCentsToBrl(each)} + 1x de ${formatCentsToBrl(last)}`;
}
