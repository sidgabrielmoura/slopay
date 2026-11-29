import type { NextRequest } from "next/server";
import { z } from "zod";
import { developmentFeaturesEnabled } from "@/config/development";
import { checkoutLinkResponse, checkoutLinkUnavailable } from "@/features/checkout/checkout-gateway";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

const allowedLink = checkoutLinkResponse.extend({ environment: z.enum(["LIVE", "SANDBOX"]) })
  .refine(result => result.environment === "LIVE" || developmentFeaturesEnabled());

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuidv4().safeParse((await params).id);
  if (!id.success) return integrationResponse({ message: checkoutLinkUnavailable }, 404);
  return forwardIntegrationRequest(request, {
    path: `/merchant/checkout/links/${id.data}/share`,
    output: allowedLink,
    unavailable: checkoutLinkUnavailable,
  });
}
