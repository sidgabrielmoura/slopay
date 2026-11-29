import type { NextRequest } from "next/server";
import { adminCheckoutPricingPath, adminCheckoutPricingSaveUnavailable, adminCheckoutPricingUnavailable,
  checkoutPricingProof, checkoutPricingSaved } from "@/features/admin/admin-checkout-pricing";
import { checkoutPricingSchema } from "@/features/checkout/checkout-payment-terms";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function GET(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: adminCheckoutPricingPath, output: checkoutPricingSchema, unavailable: adminCheckoutPricingUnavailable,
  });
}

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: adminCheckoutPricingPath, input: checkoutPricingProof,
    output: checkoutPricingSaved, unavailable: adminCheckoutPricingSaveUnavailable,
  });
}
