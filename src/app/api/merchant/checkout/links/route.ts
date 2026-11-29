import type { NextRequest } from "next/server";
import { checkoutLinkCreationUnavailable, checkoutLinkInput, checkoutLinkResponse } from "@/features/checkout/checkout-gateway";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: "/merchant/checkout/links",
    input: checkoutLinkInput,
    inputMaxBytes: 1024,
    output: checkoutLinkResponse,
    unavailable: checkoutLinkCreationUnavailable,
  });
}
