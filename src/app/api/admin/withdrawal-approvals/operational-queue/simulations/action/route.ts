import type { NextRequest } from "next/server";
import { withdrawalSimulationAction, withdrawalSimulationResult, withdrawalSimulationUnavailable } from "@/features/admin/admin-withdrawal-review";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: "/admin/withdrawal-approvals/operational-queue/simulations/action", input: withdrawalSimulationAction,
    output: withdrawalSimulationResult, unavailable: withdrawalSimulationUnavailable,
  });
}
