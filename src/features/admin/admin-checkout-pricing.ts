import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { checkoutPricingSchema, type CheckoutPricing } from "@/features/checkout/checkout-payment-terms";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { requestPixGateway } from "@/lib/pix-gateway-client";

export const adminCheckoutPricingPath = "/admin/preferences/checkout-pricing";
export const adminCheckoutPricingUnavailable = "Não foi possível consultar as condições do checkout.";
export const adminCheckoutPricingSaveUnavailable = "Não foi possível salvar as condições do checkout.";
export const checkoutPricingProof = checkoutPricingSchema.extend({ proof: integrationProofSchema });
export const adminCheckoutPricingView = checkoutPricingSchema.extend({ pixBuyerFeeEnabled: z.boolean().optional() });
export type AdminCheckoutPricingView = z.infer<typeof adminCheckoutPricingView>;
export const checkoutPricingSaved = z.object({ saved: z.literal(true) });

const path = "/api" + adminCheckoutPricingPath;
const post = (body: object) => ({
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

export const adminCheckoutPricing = {
  read: (signal: AbortSignal) => requestPixGateway(path, adminCheckoutPricingView, adminCheckoutPricingUnavailable, { signal }),
  options: (draft: CheckoutPricing) => requestPixGateway(path + "/options", passkeyOptionsSchema,
    "Não foi possível preparar a confirmação.", post(draft)),
  save: (draft: CheckoutPricing, proof: IntegrationProof) => requestPixGateway(path, checkoutPricingSaved,
    adminCheckoutPricingSaveUnavailable, post({ ...draft, proof })),
};
