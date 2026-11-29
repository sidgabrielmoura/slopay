import type { NextRequest } from "next/server";
import { checkoutDesignBodyMaxBytes, checkoutDraftSchema } from "@/features/checkout/checkout-draft";
import { checkoutSaveUnavailable, savedCheckoutDesignResponse } from "@/features/checkout/checkout-gateway";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: "/merchant/checkout/design",
    input: checkoutDraftSchema,
    inputMaxBytes: checkoutDesignBodyMaxBytes,
    output: savedCheckoutDesignResponse,
    unavailable: checkoutSaveUnavailable,
  });
}
