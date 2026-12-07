import type { NextRequest } from "next/server";
import { z } from "zod";
import { developmentFeaturesEnabled } from "@/config/development";
import { confirmedLivenessReview, livenessReview } from "@/features/account-validation/opening-liveness";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { requestBackend } from "@/lib/server/auth-backend";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";
import { accessCookie } from "@/lib/server/session";

type Context = { params: Promise<{ id: string; action?: string[] }> };
const unavailable = "Não foi possível consultar a prova de vida.";

export async function POST(request: NextRequest, { params }: Context) {
  const { id, action } = await params;
  const options = action?.length === 1 && action[0] === "options";
  if (!developmentFeaturesEnabled() || (action && !options) || !z.uuid().safeParse(id).success || request.nextUrl.search) {
    return integrationResponse({ message: unavailable }, 404);
  }
  const path = `/admin/account-openings/${id}/liveness` as const;
  if (options) return forwardIntegrationRequest(request, {
    path: `${path}/options`, input: livenessReview, output: passkeyOptionsSchema,
    unavailable: "Não foi possível preparar a confirmação.",
  });
  return forwardIntegrationRequest(request, {
    path, input: confirmedLivenessReview,
    output: z.object({ updated: z.literal(true) }), unavailable: "Não foi possível registrar a revisão.",
  });
}

export async function GET(request: NextRequest, { params }: Context) {
  const { id, action } = await params;
  const [operation, captureId] = action ?? [];
  if (!developmentFeaturesEnabled() || action?.length !== 2 || operation !== "evidence" ||
    !z.uuid().safeParse(id).success || !z.uuidv4().safeParse(captureId).success || request.nextUrl.search) {
    return integrationResponse({ message: unavailable }, 404);
  }
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return integrationResponse({ message: unavailable }, 403);
  const accessToken = request.cookies.get(accessCookie)?.value;
  if (!accessToken) return integrationResponse({ message: unavailable }, 401);
  try {
    const response = await requestBackend(`/admin/account-openings/${id}/liveness/evidence/${captureId}`, { method: "GET", accessToken, signal: request.signal });
    const length = Number(response.headers.get("content-length"));
    if (response.ok && response.body && response.headers.get("content-type") === "image/jpeg" &&
      Number.isSafeInteger(length) && length > 0 && length <= 3 * 1024 * 1024) {
      return new Response(response.body, { headers: {
        "Content-Type": "image/jpeg", "Content-Length": String(length), "Content-Disposition": "inline",
        "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; sandbox",
      } });
    }
    await response.body?.cancel();
    if ([401, 403, 404, 429].includes(response.status)) return integrationResponse({ message: unavailable }, response.status);
  } catch {
    return integrationResponse({ message: unavailable }, 503);
  }
  return integrationResponse({ message: unavailable }, 503);
}
