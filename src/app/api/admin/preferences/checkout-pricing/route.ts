import type { NextRequest } from "next/server";
import { adminCheckoutPricingPath, adminCheckoutPricingSaveUnavailable, adminCheckoutPricingUnavailable, adminCheckoutPricingView,
  checkoutPricingProof, checkoutPricingSaved } from "@/features/admin/admin-checkout-pricing";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function GET(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: adminCheckoutPricingPath, output: adminCheckoutPricingView, unavailable: adminCheckoutPricingUnavailable,
  });
}

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: adminCheckoutPricingPath, input: checkoutPricingProof,
    output: checkoutPricingSaved, unavailable: adminCheckoutPricingSaveUnavailable,
  });
}
