import type { NextRequest } from "next/server";
import { z } from "zod";
import { accountLimitsPath, limitDraftSchema, limitsUnavailable } from "@/features/account/automatic-withdrawal-limits";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  const key = z.uuid().safeParse(request.headers.get("idempotency-key"));
  if (!key.success) return integrationResponse({ message: "Reabra a revisão para enviar a solicitação." }, 400);
  return forwardIntegrationRequest(request, { path: `${accountLimitsPath}/options`, input: limitDraftSchema, output: passkeyOptionsSchema,
    idempotencyKey: key.data, unavailable: limitsUnavailable });
}
