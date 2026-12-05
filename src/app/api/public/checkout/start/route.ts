import type { NextRequest } from "next/server";
import { checkoutCardRequestTimeoutMs, checkoutLinkUnavailable, checkoutStartInput, checkoutStartResponse, checkoutStartUnavailable } from "@/features/checkout/checkout-gateway";
import { requestBackend } from "@/lib/server/auth-backend";
import { pixResponse, requestTurnstileToken, turnstileFailure, validatePixPostOrigin } from "@/lib/server/pix-payments";
import { readJson } from "@/lib/server/request-json";

export const maxDuration = 30;

export async function POST(request: NextRequest) {
  const originError = validatePixPostOrigin(request, checkoutStartUnavailable);
  if (originError) return originError;
  const input = checkoutStartInput.safeParse(await readJson(request, 2048).catch(() => null));
  if (!input.success) return pixResponse({ message: "Confira os dados do pagador." }, 400);
  try {
    const response = await requestBackend("/checkout/start", {
      method: "POST", body: input.data, signal: request.signal, timeoutMs: checkoutCardRequestTimeoutMs,
      turnstileToken: requestTurnstileToken(request),
    });
    const turnstile = await turnstileFailure(response);
    if (turnstile) return turnstile;
    if (response.ok) {
      const result = checkoutStartResponse.safeParse(await response.json());
      if (result.success) return pixResponse(result.data, 202);
    } else if (response.status === 503) {
      const error = await response.json().catch(() => null);
      if (error?.code === "CHECKOUT_PIX_ROUTE_UNAVAILABLE") {
        return pixResponse({ message: "A carteira de recebimento deste Pix está indisponível. Peça um novo link ao vendedor." }, 503);
      }
      if (error?.code === "CHECKOUT_CARD_CANCELLATION_UNAVAILABLE") {
        return pixResponse({ message: "Não foi possível encerrar o link de cartão. Aguarde um instante e tente gerar o Pix novamente." }, 503);
      }
    } else {
      if (response.status === 409 || response.status === 422) {
        const error = await response.clone().json().catch(() => null);
        if (error?.code === "PIX_CHECKOUT_EXPIRATION_TOO_SHORT")
          return pixResponse({ message: "O prazo deste link é insuficiente para gerar um Pix. Peça um novo link ao vendedor." }, 409);
        if (error?.code === "PIX_PAYER_EMAIL_REQUIRED")
          return pixResponse({ message: "Informe o e-mail do pagador." }, 422);
        if (error?.code === "PIX_PAYER_NUMERIC_DOCUMENT_REQUIRED")
          return pixResponse({ message: "Informe um CPF ou CNPJ numérico para pagar com Pix." }, 422);
        if (error?.code === "PIX_PAYER_VERIFICATION_UNAVAILABLE")
          return pixResponse({ message: "A carteira deste checkout não permite verificar o CPF do pagador. Peça um novo link ao vendedor." }, 422);
      }
      if (response.status === 400) {
        const error = await response.clone().json().catch(() => null);
        if (error?.code === "PIX_PAYER_CPF_REQUIRED")
          return pixResponse({ message: "Informe o CPF válido do titular da conta que vai pagar este Pix." }, 400);
      }
      await response.body?.cancel().catch(() => undefined);
      if (response.status === 404) return pixResponse({ message: checkoutLinkUnavailable }, 404);
      if (response.status === 400) return pixResponse({ message: "Confira os dados do pagador." }, 400);
      if (response.status === 409) return pixResponse({ message: "Este link já tem outro pagamento em andamento." }, 409);
      if (response.status === 429) return pixResponse({ message: "Aguarde um instante e tente novamente." }, 429);
    }
  } catch {
    return pixResponse({ message: checkoutStartUnavailable }, 503);
  }
  return pixResponse({ message: checkoutStartUnavailable }, 503);
}
