import type { NextRequest } from "next/server";
import { developmentFeaturesEnabled } from "@/config/development";
import { checkoutLinkCreationUnavailable, checkoutLinkInput, checkoutLinkResponse } from "@/features/checkout/checkout-gateway";
import { checkoutLinksQuery, checkoutLinksResponse, checkoutLinksSearchParams, checkoutLinksUnavailable } from "@/features/checkout/checkout-links";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export function GET(request: NextRequest) {
  const result = checkoutLinksQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!result.success) return integrationResponse({ message: "Confira os filtros do checkout." }, 400);
  return forwardIntegrationRequest(request, {
    path: "/merchant/checkout/links",
    searchParams: checkoutLinksSearchParams(result.data),
    output: checkoutLinksResponse.refine(result => result.environment === "LIVE" || developmentFeaturesEnabled()),
    unavailable: checkoutLinksUnavailable,
  });
}

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: "/merchant/checkout/links",
    input: checkoutLinkInput,
    inputMaxBytes: 1024,
    output: checkoutLinkResponse,
    unavailable: checkoutLinkCreationUnavailable,
  });
}
