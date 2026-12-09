import type { NextRequest } from "next/server";
import { limitPageSchema, limitsUnavailable, queueLimitsPath, withdrawalLimitQueueSchema } from "@/features/account/automatic-withdrawal-limits";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  if (searchParams.size !== 1 || !limitPageSchema.safeParse(Object.fromEntries(searchParams)).success) {
    return integrationResponse({ message: "Confira a página selecionada." }, 400);
  }
  return forwardIntegrationRequest(request, { path: queueLimitsPath, searchParams, output: withdrawalLimitQueueSchema, unavailable: limitsUnavailable });
}
