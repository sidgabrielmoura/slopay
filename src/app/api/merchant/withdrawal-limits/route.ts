import type { NextRequest } from "next/server";
import { z } from "zod";
import { accountLimitsPath, accountWithdrawalLimitsSchema, limitRequestSchema, limitSavedSchema, limitsUnavailable } from "@/features/account/automatic-withdrawal-limits";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export function GET(request: NextRequest) {
  return forwardIntegrationRequest(request, { path: accountLimitsPath, output: accountWithdrawalLimitsSchema, unavailable: limitsUnavailable });
}

export function POST(request: NextRequest) {
  const key = z.uuid().safeParse(request.headers.get("idempotency-key"));
  if (!key.success) return integrationResponse({ message: "Reabra a revisão para enviar a solicitação." }, 400);
  return forwardIntegrationRequest(request, { path: accountLimitsPath, input: limitRequestSchema, output: limitSavedSchema,
    idempotencyKey: key.data, unavailable: limitsUnavailable });
}
