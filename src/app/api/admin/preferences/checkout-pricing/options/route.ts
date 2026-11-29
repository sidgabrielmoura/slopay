import type { NextRequest } from "next/server";
import { adminCheckoutPricingPath } from "@/features/admin/admin-checkout-pricing";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { checkoutPricingSchema } from "@/features/checkout/checkout-payment-terms";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: `${adminCheckoutPricingPath}/options`, input: checkoutPricingSchema,
    output: passkeyOptionsSchema, unavailable: "Não foi possível preparar a confirmação.",
  });
}
