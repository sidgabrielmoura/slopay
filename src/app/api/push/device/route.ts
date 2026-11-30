import type { NextRequest } from "next/server";
import { pushDeviceInput, pushDeviceResponse } from "@/features/push/push-contract";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: "/push/device",
    input: pushDeviceInput,
    output: pushDeviceResponse,
    inputMaxBytes: 512,
    unavailable: "Não foi possível consultar ou atualizar as notificações deste dispositivo.",
  });
}
