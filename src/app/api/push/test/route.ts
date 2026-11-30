import type { NextRequest } from "next/server";
import { developmentFeaturesEnabled } from "@/config/development";
import { pushTestInput, pushTestResponse } from "@/features/push/push-contract";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  if (!developmentFeaturesEnabled()) return integrationResponse({ message: "Recurso não encontrado." }, 404);
  return forwardIntegrationRequest(request, {
    path: "/push/test",
    input: pushTestInput,
    output: pushTestResponse,
    inputMaxBytes: 256,
    unavailable: "Não foi possível solicitar a notificação de teste.",
  });
}
