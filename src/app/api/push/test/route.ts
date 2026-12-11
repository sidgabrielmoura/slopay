import type { NextRequest } from "next/server";
import { pushTestInput, pushTestResponse } from "@/features/push/push-contract";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: "/push/test",
    input: pushTestInput,
    output: pushTestResponse,
    inputMaxBytes: 256,
    unavailable: "Não foi possível solicitar a notificação de teste.",
  });
}
