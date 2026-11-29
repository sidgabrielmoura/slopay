import type { NextRequest } from "next/server";
import { z } from "zod";
import { developmentFeaturesEnabled } from "@/config/development";
import { checkoutLinkUnavailable, checkoutQueryUnavailable, checkoutTokenSchema,
  publicCheckoutResponse, publicCheckoutStatus } from "@/features/checkout/checkout-gateway";
import { requestBackend } from "@/lib/server/auth-backend";
import { pixResponse, validatePixPostOrigin } from "@/lib/server/pix-payments";
import { readJson } from "@/lib/server/request-json";

const lookup = z.strictObject({ shareToken: checkoutTokenSchema, statusOnly: z.boolean().optional() });

export async function POST(request: NextRequest) {
  const originError = validatePixPostOrigin(request, checkoutQueryUnavailable);
  if (originError) return originError;
  const input = lookup.safeParse(await readJson(request, 128).catch(() => null));
  if (!input.success) return pixResponse({ message: checkoutLinkUnavailable }, 404);
  try {
    const response = await requestBackend("/checkout/resolve", { method: "POST", body: input.data, signal: request.signal });
    if (response.ok) {
      const result = (input.data.statusOnly ? publicCheckoutStatus : publicCheckoutResponse).safeParse(await response.json());
      if (result.success) {
        if (result.data.sandbox && !developmentFeaturesEnabled()) return pixResponse({ message: checkoutLinkUnavailable }, 404);
        return pixResponse(result.data);
      }
    } else {
      await response.body?.cancel().catch(() => undefined);
      if (response.status === 404) return pixResponse({ message: checkoutLinkUnavailable }, 404);
      if (response.status === 429) return pixResponse({ message: "Aguarde um instante antes de consultar novamente." }, 429);
    }
  } catch {
    return pixResponse({ message: checkoutQueryUnavailable }, 503);
  }
  return pixResponse({ message: checkoutQueryUnavailable }, 503);
}
