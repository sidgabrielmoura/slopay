import type { NextRequest } from "next/server";
import { withdrawalSimulationDraft, withdrawalSimulationUnavailable } from "@/features/admin/admin-withdrawal-review";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: "/admin/withdrawal-approvals/operational-queue/simulations/options", input: withdrawalSimulationDraft,
    output: passkeyOptionsSchema, unavailable: withdrawalSimulationUnavailable,
  });
}
