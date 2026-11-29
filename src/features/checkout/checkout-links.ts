import { z } from "zod";
import { pixAmountSchema } from "@/features/pix-receive/pix-receipt";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { checkoutPaymentMethod, checkoutPaymentMethods } from "./checkout-draft";
import { checkoutLinkResponse, checkoutLinkUnavailable } from "./checkout-gateway";
import { checkoutMaximumInstallments } from "./checkout-payment-terms";

export const checkoutLinksApi = "/api/merchant/checkout/links";
export const checkoutLinksUnavailable = "Não foi possível consultar os links de checkout.";
export const checkoutLinkStatus = z.enum(["OPEN", "PROCESSING", "PAID", "PARTIALLY_REFUNDED", "REFUNDED", "FAILED", "EXPIRED"]);
const checkoutLinkOrigin = z.enum(["PLATFORM", "API"]);
const amount = z.int().min(0);

export const checkoutLinksQuery = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  search: z.string().trim().max(100).refine(value => !/[\p{Cc}\p{Cf}]/u.test(value)).default(""),
  status: z.enum(["ALL", ...checkoutLinkStatus.options]).default("ALL"),
  origin: z.enum(["ALL", ...checkoutLinkOrigin.options]).default("ALL"),
});
export type CheckoutLinksQuery = z.infer<typeof checkoutLinksQuery>;

const checkoutTotal = z.object({ feeInCents: amount, discountInCents: amount, totalInCents: pixAmountSchema });
const checkoutLink = z.object({
  id: z.uuidv4(),
  reference: z.uuidv4(),
  description: z.string().max(80).nullable(),
  externalReference: z.string().max(100).nullable(),
  origin: checkoutLinkOrigin,
  status: checkoutLinkStatus,
  amountInCents: pixAmountSchema,
  paymentMethods: checkoutPaymentMethods,
  method: checkoutPaymentMethod.nullable(),
  paymentId: z.uuid().nullable(),
  paymentAmountInCents: pixAmountSchema.nullable(),
  refundedInCents: amount,
  confirmedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime().nullable(),
  expiresAt: z.iso.datetime(),
  canShare: z.boolean(),
  totals: z.object({
    PIX: checkoutTotal.optional(),
    CREDIT_CARD: checkoutTotal.extend({ maxInstallments: z.int().min(1).max(checkoutMaximumInstallments) }).optional(),
  }),
});

export const checkoutLinksResponse = z.object({
  environment: z.enum(["LIVE", "SANDBOX"]),
  items: z.array(checkoutLink).max(20),
  pagination: z.object({ page: z.int().min(1), pageSize: z.int().positive(), total: amount }),
});
export type CheckoutLink = z.infer<typeof checkoutLink>;

export function checkoutLinksSearchParams(query: CheckoutLinksQuery) {
  const params = new URLSearchParams({ page: String(query.page) });
  if (query.search) params.set("search", query.search);
  if (query.status !== "ALL") params.set("status", query.status);
  if (query.origin !== "ALL") params.set("origin", query.origin);
  return params;
}

export function readCheckoutLinks(query: CheckoutLinksQuery, signal: AbortSignal) {
  return requestPixGateway(checkoutLinksApi + "?" + checkoutLinksSearchParams(query), checkoutLinksResponse,
    checkoutLinksUnavailable, { signal });
}

export function readCheckoutShareLink(id: string, signal: AbortSignal) {
  return requestPixGateway(checkoutLinksApi + "/" + encodeURIComponent(id) + "/share", checkoutLinkResponse,
    checkoutLinkUnavailable, { signal });
}
