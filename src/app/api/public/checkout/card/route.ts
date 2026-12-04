import { NextResponse, type NextRequest } from "next/server";
import { developmentFeaturesEnabled } from "@/config/development";
import { checkoutCardRequestTimeoutMs, checkoutCardStartInput, checkoutCardUnavailable, checkoutLinkUnavailable, hostedCheckoutResponse } from "@/features/checkout/checkout-gateway";
import { requestBackend } from "@/lib/server/auth-backend";
import { checkoutReturnCookie } from "@/lib/server/checkout-card-security";
import { pixResponse, requestTurnstileToken, turnstileFailure, validatePixPostOrigin } from "@/lib/server/pix-payments";
import { readJson } from "@/lib/server/request-json";

export const maxDuration = 30;

export async function POST(request: NextRequest) {
  const originError = validatePixPostOrigin(request, checkoutCardUnavailable);
  if (originError) return originError;
  const input = checkoutCardStartInput.safeParse(await readJson(request, 128).catch(() => null));
  if (!input.success) return pixResponse({ message: checkoutLinkUnavailable }, 400);
  try {
    const response = await requestBackend("/checkout/card", {
      method: "POST", body: input.data, signal: request.signal, timeoutMs: checkoutCardRequestTimeoutMs,
      turnstileToken: requestTurnstileToken(request),
    });
    const turnstile = await turnstileFailure(response);
    if (turnstile) return turnstile;
    if (response.ok) {
      const result = hostedCheckoutResponse.safeParse(await response.json());
      if (result.success && (!result.data.sandbox || developmentFeaturesEnabled())) {
        const reply = NextResponse.json(result.data, { headers: { "Cache-Control": "private, no-store" } });
        reply.cookies.set(checkoutReturnCookie(result.data.attemptId), input.data.shareToken, {
          httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 7_200,
        });
        return reply;
      }
    } else {
      const body = await response.json().catch(() => null);
      if (response.status === 404) return pixResponse({ message: checkoutLinkUnavailable }, 404);
      if (body?.code === "CHECKOUT_CARD_LINK_EXPIRING")
        return pixResponse({ message: "Este link está perto de expirar. Peça um novo link ao vendedor." }, 409);
      if (response.status === 409) return pixResponse({ message: "Este link já tem um pagamento em andamento." }, 409);
      if (response.status === 429) return pixResponse({ message: "Aguarde um instante e tente novamente." }, 429);
      if (body?.code === "CHECKOUT_CARD_ROUTE_UNAVAILABLE")
        return pixResponse({ message: "O checkout de cartão está indisponível. Tente novamente em instantes." }, 503);
    }
  } catch {
    return pixResponse({ message: checkoutCardUnavailable }, 503);
  }
  return pixResponse({ message: checkoutCardUnavailable }, 503);
}
