import type { NextRequest } from "next/server";
import { z } from "zod";
import { limitDecisionProofSchema, limitSavedSchema, limitsUnavailable, queueLimitsPath } from "@/features/account/automatic-withdrawal-limits";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return integrationResponse({ message: "Solicitação inválida." }, 400);
  return forwardIntegrationRequest(request, { path: `${queueLimitsPath}/${id}`, input: limitDecisionProofSchema,
    output: limitSavedSchema, unavailable: limitsUnavailable });
}
