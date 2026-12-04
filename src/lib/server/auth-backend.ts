import "server-only";

import { captureException, flush } from "@sentry/nextjs";
import { isIP } from "node:net";
import { cookies, headers as requestHeaders } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { sentryDsn } from "@/config/sentry";
import { adminSessionAccessSchema } from "@/features/admin/admin-access";
import { backendFailureMessage } from "@/lib/sentry-options";
import { turnstileHeader } from "@/lib/turnstile";
import { isSupportBackendPath, supportApiRequestHeader, supportContextChanged, supportPanelSessionSchema, supportScopeCookie, supportScopeHeader } from "@/lib/support-scope";

const requestTimeoutMs = 8_000;
const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

function reportBackendFailure(path: string, status?: number) {
  if (!sentryDsn) return;
  captureException(new Error(backendFailureMessage), {
    tags: { "backend.area": path.startsWith("/auth/") ? "auth" : "api", "backend.status": status },
  });
  after(async () => { await flush(2000); });
}

const validOrigin = (value: string): URL => {
  const url = new URL(value);
  const allowHttp = process.env.NODE_ENV !== "production" && url.protocol === "http:";
  if ((url.protocol !== "https:" && !allowHttp) ||
      url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("A origem precisa ser uma URL HTTPS sem caminho.");
  }
  return url;
};

export function appOrigin(requestUrl: string, requestHost?: string | null): string {
  const origin = process.env.SLOPAY_APP_ORIGIN;
  if (origin) return validOrigin(origin).origin;
  if (process.env.NODE_ENV !== "production") {
    const internal = new URL(requestUrl);
    if (requestHost) {
      const incoming = validOrigin(internal.protocol + "//" + requestHost);
      // Next dev may normalize request.url to localhost when the browser uses a loopback IP.
      if (loopbackHosts.has(internal.hostname) && loopbackHosts.has(incoming.hostname) &&
          incoming.port === internal.port) return incoming.origin;
    }
    return internal.origin;
  }
  throw new Error("SLOPAY_APP_ORIGIN ausente.");
}


export const sessionUserSchema = z.object({
  id: z.string(),
  fullName: z.string().optional(),
  email: z.string(),
  role: z.enum(["ADMIN", "MERCHANT", "OPERATOR", "AUDITOR"]),
  adminAccess: adminSessionAccessSchema.optional(),
  status: z.enum(["ACTIVE", "PENDING_VERIFICATION", "SUSPENDED", "LOCKED"]),
  isEmailVerified: z.boolean(),
  onboardingRequired: z.boolean().optional(),
  isTwoFactorEnabled: z.boolean(),
  mfaVerified: z.boolean(),
  merchantId: z.string().nullish(),
  support: supportPanelSessionSchema.optional(),
});

export const authTokensSchema = z.object({
  accessToken: z.string().min(1).max(3000),
  refreshToken: z.string().min(1).max(3000),
  expiresIn: z.number().int().positive().max(86400),
  absoluteExpiresAt: z.iso.datetime().optional(),
});

export type SessionUser = z.infer<typeof sessionUserSchema>;
export type AuthTokens = z.infer<typeof authTokensSchema>;

type BackendRequest = {
  method: "GET" | "POST" | "PATCH";
  body?: unknown;
  rawBody?: Uint8Array<ArrayBuffer>;
  accessToken?: string;
  idempotencyKey?: string;
  searchParams?: URLSearchParams;
  signal?: AbortSignal;
  stream?: boolean;
  timeoutMs?: number;
  merchantSupport?: boolean;
  /** Cloudflare Turnstile token from the browser, already checked with validTurnstileToken. */
  turnstileToken?: string;
};

function configuredBackendOrigin() {
  return process.env.SLOPAY_BACKEND_URL ||
    (process.env.NODE_ENV !== "production" ? "http://127.0.0.1:3333" : "");
}

export function publicIntegrationApiOrigin(): string | null {
  try {
    return validOrigin(process.env.SLOPAY_PUBLIC_API_URL || configuredBackendOrigin()).origin;
  } catch {
    return null;
  }
}

export async function requestBackend(path: `/${string}`, options: BackendRequest) {
  const url = validOrigin(configuredBackendOrigin());
  url.pathname = path;
  if (options.searchParams) url.search = options.searchParams.toString();
  const headers = new Headers({
    Accept: options.stream ? "text/event-stream" : "application/json",
    "X-Correlation-ID": crypto.randomUUID(),
  });

  const trustedClientIpHeader = process.env.SLOPAY_TRUSTED_CLIENT_IP_HEADER?.trim().toLowerCase();
  if (trustedClientIpHeader) {
    if (!/^[a-z0-9-]{1,64}$/.test(trustedClientIpHeader)) {
      throw new Error("SLOPAY_TRUSTED_CLIENT_IP_HEADER inválido.");
    }
    const clientIp = (await requestHeaders()).get(trustedClientIpHeader)?.trim();
    if (clientIp && isIP(clientIp)) headers.set("X-Forwarded-For", clientIp);
  }

  if (options.rawBody) headers.set("Content-Type", "application/octet-stream");
  else if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (options.accessToken) {
    headers.set("Authorization", `Bearer ${options.accessToken}`);
    if (options.merchantSupport || isSupportBackendPath(path)) {
      const incoming = await requestHeaders();
      const scope = supportPanelSessionSchema.shape.id.safeParse((await cookies()).get(supportScopeCookie)?.value).data;
      const supplied = incoming.get(supportScopeHeader);
      if (incoming.get(supportApiRequestHeader) === "1" && (scope ?? null) !== supplied) {
        return Response.json({ code: supportContextChanged, message: "A conta em suporte mudou. Abra a conta novamente." }, { status: 409 });
      }
      if (scope) headers.set(supportScopeHeader, scope);
    }
  }
  if (options.idempotencyKey) headers.set("Idempotency-Key", options.idempotencyKey);
  if (options.turnstileToken) headers.set(turnstileHeader, options.turnstileToken);

  const timeout = AbortSignal.timeout(options.timeoutMs ?? (options.stream ? 65_000 : requestTimeoutMs));
  const response = await fetch(url, {
    method: options.method,
    headers,
    body: options.rawBody ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    cache: "no-store",
    redirect: "error",
    signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
  }).catch((error: unknown) => {
    if (!options.signal?.aborted) reportBackendFailure(path);
    throw error;
  });
  if (response.status >= 500) reportBackendFailure(path, response.status);
  return response;
}

export function requestAuthBackend(path: string, options: BackendRequest) {
  return requestBackend(`/auth/${path}`, options);
}
