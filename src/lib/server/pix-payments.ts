import "server-only";

import type { NextRequest } from "next/server";
import type { ZodType } from "zod";
import { pixMinimumMessage, type PixPayer } from "@/features/pix-receive/pix-receipt";
import { developmentFeaturesEnabled } from "@/config/development";
import { appOrigin, requestBackend } from "./auth-backend";
import { turnstileHeader, turnstileMessage, validTurnstileToken } from "@/lib/turnstile";
import { accessCookie } from "./session";

export function pixResponse(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

const errors: Partial<Record<number, string>> = {
  400: "Confira o valor da cobrança.",
  401: "Sua sessão expirou. Entre novamente.",
  403: "Sua conta precisa estar ativa, com e-mail e autenticação em dois fatores verificados.",
  404: "Recebimento Pix indisponível para esta conta ou cobrança.",
  422: "O gateway não aceitou os dados da cobrança.",
  429: "Aguarde um instante e tente novamente.",
};

/** Turnstile token sent by the browser, or undefined when absent or malformed. */
export function requestTurnstileToken(request: NextRequest) {
  return validTurnstileToken(request.headers.get(turnstileHeader));
}

/** Maps a backend Turnstile rejection (403) or outage (503) to its fixed message; other responses return null. */
export async function turnstileFailure(response: Response) {
  if (response.status !== 403 && response.status !== 503) return null;
  const body: unknown = await response.clone().json().catch(() => null);
  const code = body && typeof body === "object" && "code" in body && typeof body.code === "string" ? body.code : "";
  const message = turnstileMessage(code);
  return message ? pixResponse({ code, message }, response.status) : null;
}

export function validatePixPostOrigin(
  request: NextRequest,
  unavailable = "O serviço de recebimento Pix está temporariamente indisponível.",
) {
  try {
    const fetchSite = request.headers.get("sec-fetch-site");
    if ((fetchSite && fetchSite !== "same-origin") ||
        request.headers.get("origin") !== appOrigin(request.url, request.headers.get("host"))) {
      return pixResponse({ message: "Origem da solicitação inválida." }, 403);
    }
  } catch {
    return pixResponse({ message: unavailable }, 503);
  }
}

export async function forwardPixRequest(
  request: NextRequest,
  path: `/payments/pix${string}`,
  schema: ZodType<object>,
  operation?: { amountInCents: number; idempotencyKey: string; payer?: PixPayer; externalId?: string; splitRuleId?: string } | "simulate" | "reconcile",
) {
  const accessToken = request.cookies.get(accessCookie)?.value;
  if (!accessToken) return pixResponse({ message: errors[401] }, 401);
  const simulation = operation === "simulate";
  const payload = typeof operation === "object" ? operation : undefined;
  const lookup = !operation && path.startsWith("/payments/pix/")
    ? path.endsWith("/qr-code") ? "qr-code" : "status"
    : null;
  const requestKind = payload ? "create" : lookup;
  let failure = "backend_error";
  let upstreamStatus: number | undefined;
  let upstreamCorrelationId: string | null = null;
  let validationFields: string[] | undefined;

  try {
    const response = await requestBackend(path, {
      method: operation ? "POST" : "GET",
      body: payload ? { amountInCents: payload.amountInCents, payer: payload.payer, externalId: payload.externalId,
        splitRuleId: payload.splitRuleId } : undefined,
      idempotencyKey: payload?.idempotencyKey,
      accessToken,
      timeoutMs: payload || simulation ? 26_000 : undefined,
    });
    upstreamStatus = response.status;
    upstreamCorrelationId = response.headers.get("x-correlation-id");
    if (response.ok) {
      failure = "invalid_response";
      const data = schema.safeParse(await response.json());
      if (data.success && (!("environment" in data.data) || data.data.environment !== "sandbox" || developmentFeaturesEnabled()))
        return pixResponse(data.data, response.status);
      if (data.success) failure = "sandbox_response_disabled";
      else validationFields = data.error.issues.slice(0, 8).map(issue => issue.path.join("."));
    } else {
      if (simulation && response.status === 409) {
        const data = await response.json().catch(() => null);
        const message = data?.code === "ASAAS_WEBHOOK_NOT_CONFIGURED"
          ? "Configure o token do webhook do provedor no backend para simular o pagamento."
          : data?.code === "PIX_SIMULATION_UNAVAILABLE"
            ? "O Mercado Pago aprova automaticamente as cobranças de teste."
          : data?.code === "ASAAS_SIMULATION_REJECTED" || data?.code === "INTER_SIMULATION_REJECTED" || data?.code === "WOOVI_SIMULATION_REJECTED"
            ? "O provedor recusou a simulação desta cobrança. Confira a situação no painel do provedor."
            : "A cobrança não está disponível para simulação.";
        return pixResponse({ message }, 409);
      }
      if (lookup === "qr-code" && response.status === 503) {
        const data = await response.clone().json().catch(() => null);
        if (data?.code === "INTER_SANDBOX_QR_UNAVAILABLE")
          return pixResponse({ message: "O sandbox do Inter não respondeu à consulta do QR Code. Tente novamente em instantes." }, 503);
      }
      if (simulation && response.status === 503) {
        const data = await response.json().catch(() => null);
        if (data?.code === "INTER_SIMULATION_UNAVAILABLE")
          return pixResponse({ message: "O sandbox do Inter está indisponível para simular o pagamento." }, 503);
        if (data?.code === "WOOVI_SIMULATION_UNAVAILABLE")
          return pixResponse({ message: "A Woovi Sandbox está indisponível para simular o pagamento. Tente novamente em instantes." }, 503);
      }
      if (payload && response.status === 422) {
        const data = await response.clone().json().catch(() => null);
        if (data?.code === "PIX_PAYER_EMAIL_REQUIRED")
          return pixResponse({ code: data.code, message: "Informe o e-mail do pagador para emitir Pix pela carteira selecionada." }, 422);
        if (data?.code === "PIX_PAYER_NUMERIC_DOCUMENT_REQUIRED")
          return pixResponse({ code: data.code, message: "Informe um CPF ou CNPJ numérico para emitir Pix pela carteira selecionada." }, 422);
        if (data?.code === "PIX_PAYER_VERIFICATION_UNAVAILABLE")
          return pixResponse({ code: data.code, message: "A carteira selecionada não permite verificar o CPF do pagador deste Pix." }, 422);
      }
      if (payload && response.status === 400) {
        const data = await response.json().catch(() => null);
        if (data?.code === "PIX_AMOUNT_BELOW_MINIMUM") {
          return pixResponse({ code: data.code, message: pixMinimumMessage }, 400);
        }
        if (data?.code === "PIX_PAYER_CPF_REQUIRED")
          return pixResponse({ code: data.code, message: "Informe o CPF válido do titular da conta que vai pagar este Pix." }, 400);
        if (["INVALID_PIX_PAYER", "PIX_PAYER_REQUIRED"].includes(data?.code))
          return pixResponse({ code: data.code, message: "Confira o nome e o CPF ou CNPJ do pagador." }, 400);
      } else {
        await response.body?.cancel().catch(() => undefined);
      }
      if (response.status === 409) {
        return pixResponse({
          message: payload
            ? "A cobrança precisa ser conferida no gateway antes de uma nova tentativa."
            : "O QR Code não está disponível para o estado atual da cobrança.",
        }, 409);
      }
      const message = errors[response.status];
      if (message) return pixResponse({ message }, response.status);
    }
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") failure = "timeout";
    else if (upstreamStatus === undefined) failure = "connection_failed";
  }
  if (requestKind) {
    console.warn("pix_request_unavailable", {
      requestKind,
      failure,
      validationFields,
      upstreamStatus,
      upstreamCorrelationId: upstreamCorrelationId && /^[a-f0-9-]{36}$/i.test(upstreamCorrelationId)
        ? upstreamCorrelationId : undefined,
    });
  }
  return pixResponse({ message: "O serviço de recebimento Pix está temporariamente indisponível." }, 503);
}
