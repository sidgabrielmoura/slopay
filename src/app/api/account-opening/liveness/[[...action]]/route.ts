import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { developmentFeaturesEnabled } from "@/config/development";
import {
  captureTokenSchema, livenessCameraIssueInput, livenessCameraIssueResult, livenessCaptureSchema, livenessFrames, livenessReference, livenessResult,
  livenessStartInput, livenessStartSchema, livenessStatusSchema,
} from "@/features/account-validation/opening-liveness";
import { requestBackend } from "@/lib/server/auth-backend";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";
import { isOpeningDocumentOrigin } from "@/lib/server/opening-document-upload";
import { readJson, RequestBodyError } from "@/lib/server/request-json";

const root = "/account-opening/liveness";
const deviceCookie = "slopay_liveness_capture";
const unavailable = "A prova de vida está temporariamente indisponível.";
const invalid = () => integrationResponse({ message: "Prova de vida indisponível." }, 404);
const expired = () => integrationResponse({ code: "OPENING_LIVENESS_EXPIRED", message: "A sessão de captura expirou. Gere um novo link." }, 401);
const claimInput = z.strictObject({ pairing: captureTokenSchema });
type Context = { params: Promise<{ action?: string[] }> };

export async function GET(request: NextRequest, context: Context) {
  if (!developmentFeaturesEnabled() || (await context.params).action) return invalid();
  return forwardIntegrationRequest(request, { path: root, output: livenessStatusSchema, unavailable });
}

export async function POST(request: NextRequest, context: Context) {
  if (!developmentFeaturesEnabled()) return invalid();
  const action = (await context.params).action?.join("/");
  if (action === "start") return forwardIntegrationRequest(request, {
    path: "/account-opening/liveness/start", input: livenessStartInput, output: livenessStartSchema, unavailable,
  });
  if (action === "capture") return forwardIntegrationRequest(request, {
    path: "/account-opening/liveness/capture", input: livenessFrames, output: livenessResult,
    inputMaxBytes: 600_000, timeoutMs: 44_000, unavailable,
  });
  if (action === "camera-issue") return forwardIntegrationRequest(request, {
    path: "/account-opening/liveness/camera-issue", input: livenessCameraIssueInput,
    output: livenessCameraIssueResult, inputMaxBytes: 512, unavailable,
  });
  if (action !== "mobile/claim" && action !== "mobile/alternate" && action !== "mobile/capture" &&
      action !== "mobile/camera-issue") return invalid();

  try {
    if (!isOpeningDocumentOrigin(request)) return integrationResponse({ message: "Origem da solicitação inválida." }, 403);
    const claim = action === "mobile/claim";
    const capture = action === "mobile/capture";
    const cameraIssue = action === "mobile/camera-issue";
    const device = captureTokenSchema.safeParse(request.cookies.get(deviceCookie)?.value).data;
    if (!claim && !device) return expired();
    const schema = claim ? claimInput : capture ? livenessFrames : cameraIssue ? livenessCameraIssueInput : livenessReference;
    const input = schema.safeParse(await readJson(request, capture ? 600_000 : 512));
    if (!input.success) return integrationResponse({ message: "Dados da captura inválidos." }, 400);
    const response = await requestBackend(`${root}/${action}`, {
      method: "POST", accessToken: claim ? undefined : device, body: input.data,
      signal: request.signal, timeoutMs: capture ? 44_000 : undefined,
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 401 || response.status === 409) return expired();
      const status = response.status === 429 ? 429 : 503;
      return integrationResponse({ message: status === 429 ? "Aguarde um instante e tente novamente." : unavailable }, status);
    }
    const data: unknown = await response.json();
    if (!claim) {
      const result = (capture ? livenessResult : cameraIssue ? livenessCameraIssueResult : livenessCaptureSchema).safeParse(data);
      if (result.success) return integrationResponse(result.data);
    } else {
      const result = livenessCaptureSchema.extend({ device: captureTokenSchema }).safeParse(data);
      if (result.success) {
        const { device: bearer, ...session } = result.data;
        const maxAge = Math.floor((Date.parse(session.expiresAt) - Date.now()) / 1000);
        if (maxAge <= 0) return expired();
        const reply = NextResponse.json(session, { headers: { "Cache-Control": "private, no-store" } });
        reply.cookies.set(deviceCookie, bearer, {
          httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "strict",
          path: livenessCookiePath, maxAge,
        });
        return reply;
      }
    }
  } catch (error) {
    if (error instanceof RequestBodyError) return integrationResponse({ message: error.message }, error.status);
  }
  return integrationResponse({ message: unavailable }, 503);
}

const livenessCookiePath = "/api/account-opening/liveness";
