import "server-only";

import type { NextRequest } from "next/server";
import type { ZodType } from "zod";
import { appOrigin, requestBackend } from "./auth-backend";
import { readJson, RequestBodyError } from "./request-json";
import { accessCookie } from "./session";

type UnavailableError = { code: string; message: string };

export const walletCredentialStorageUnavailable = {
  code: "WALLET_CREDENTIAL_STORAGE_UNAVAILABLE",
  message: "O armazenamento privado das credenciais de carteira está indisponível.",
};

/** Provider verification outages that keep their own message instead of the generic one. */
export const providerVerificationUnavailable = {
  efi: {
    code: "EFI_VERIFICATION_UNAVAILABLE",
    message: "A verificação da carteira com a Efí em Homologação está temporariamente indisponível. Tente novamente em instantes.",
  },
  inter: { code: "INTER_VERIFICATION_UNAVAILABLE", message: "O Inter está indisponível para verificar a carteira. Tente novamente em instantes." },
  woovi: { code: "WOOVI_SANDBOX_VERIFICATION_UNAVAILABLE", message: "A Woovi está indisponível para verificar a carteira. Tente novamente em instantes." },
  pagBank: { code: "PAGBANK_SANDBOX_VERIFICATION_UNAVAILABLE", message: "O PagBank Sandbox está indisponível para verificar a carteira. Tente novamente em instantes." },
  pagBankLive: { code: "PAGBANK_LIVE_VERIFICATION_UNAVAILABLE", message: "O PagBank está indisponível para verificar a carteira de produção. Tente novamente em instantes." },
  mercadoPago: {
    code: "MERCADO_PAGO_SANDBOX_VERIFICATION_UNAVAILABLE",
    message: "O Mercado Pago está indisponível para verificar a carteira. Tente novamente em instantes.",
  },
  wooviLive: { code: "WOOVI_VERIFICATION_UNAVAILABLE", message: "A Woovi está indisponível para verificar a carteira de produção. Tente novamente em instantes." },
  mercadoPagoLive: {
    code: "MERCADO_PAGO_VERIFICATION_UNAVAILABLE",
    message: "O Mercado Pago está indisponível para verificar a carteira de produção. Tente novamente em instantes.",
  },
} satisfies Record<string, UnavailableError>;

export function integrationResponse(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function forwardIntegrationRequest(request: NextRequest, operation: {
  path: `/${string}`;
  output: ZodType<object>;
  input?: ZodType<object>;
  inputMaxBytes?: number;
  searchParams?: URLSearchParams;
  timeoutMs?: number;
  idempotencyKey?: string;
  unavailable: string;
  unavailableError?: UnavailableError | UnavailableError[];
}) {
  if (operation.input) {
    try {
      const fetchSite = request.headers.get("sec-fetch-site");
      if ((fetchSite && fetchSite !== "same-origin") ||
          request.headers.get("origin") !== appOrigin(request.url, request.headers.get("host"))) {
        return integrationResponse({ message: "Origem da solicitação inválida." }, 403);
      }
    } catch {
      return integrationResponse({ message: operation.unavailable }, 503);
    }
  }

  const accessToken = request.cookies.get(accessCookie)?.value;
  if (!accessToken) return integrationResponse({ message: "Sua sessão expirou. Entre novamente." }, 401);

  let input: object | undefined;
  if (operation.input) {
    try {
      const result = operation.input.safeParse(await readJson(request, operation.inputMaxBytes ?? 20_480));
      if (!result.success) return integrationResponse({ message: "Confira os dados informados." }, 400);
      input = result.data;
    } catch (error) {
      return error instanceof RequestBodyError
        ? integrationResponse({ message: error.message }, error.status)
        : integrationResponse({ message: "Os dados enviados são inválidos." }, 400);
    }
  }

  try {
    const response = await requestBackend(operation.path, {
      method: operation.input ? "POST" : "GET", body: input, accessToken, searchParams: operation.searchParams,
      idempotencyKey: operation.idempotencyKey,
      timeoutMs: operation.timeoutMs, signal: request.signal,
    });
    if (response.status >= 500) {
      if (response.status === 503 && operation.unavailableError) {
        const body: unknown = await response.json().catch(() => null);
        const code = body && typeof body === "object" && "code" in body ? body.code : undefined;
        const known = [operation.unavailableError].flat().find(error => error.code === code);
        if (known) return integrationResponse(known, 503);
      } else {
        await response.body?.cancel();
      }
      return integrationResponse({ message: operation.unavailable }, 503);
    }
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const details = body && typeof body === "object" ? body : {};
      const code = "code" in details && typeof details.code === "string" ? details.code : undefined;
      const message = "message" in details && typeof details.message === "string" ? details.message : null;
      return integrationResponse({
        code,
        message: response.status === 429 ? "Aguarde um instante antes de tentar novamente."
          : code === "REAUTHENTICATION_REQUIRED" ? "Confirme sua identidade para concluir esta operação."
          : code === "OPENING_LIVENESS_EXPIRED" ? "A sessão de captura expirou. Gere uma nova captura."
          : response.status === 401 ? "Sua sessão expirou. Entre novamente."
          : message?.slice(0, 240) || "A operação foi recusada.",
      }, response.status);
    }
    const result = operation.output.safeParse(body);
    if (result.success) return integrationResponse(result.data, response.status);
  } catch {
    return integrationResponse({ message: operation.unavailable }, 503);
  }
  return integrationResponse({ message: operation.unavailable }, 503);
}

