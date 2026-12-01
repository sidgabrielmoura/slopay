import type { NextRequest } from "next/server";
import { checkoutPricingUnavailable } from "@/features/checkout/checkout-gateway";
import { merchantCheckoutPricingSchema } from "@/features/checkout/checkout-payment-terms";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function GET(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: "/merchant/checkout/pricing", output: merchantCheckoutPricingSchema, unavailable: checkoutPricingUnavailable,
  });
}
