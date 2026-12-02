import type { NextRequest } from "next/server";
import { poolCredentialBodyMaxBytes } from "@/features/admin/admin-inter-credentials";
import { livePoolConfirmationSchema, livePoolDraftSchema, livePoolUnavailable } from "@/features/admin/admin-live-pool-accounts";
import { forwardIntegrationRequest, walletCredentialStorageUnavailable } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: "/admin/live-pool-accounts/options", input: livePoolDraftSchema, inputMaxBytes: poolCredentialBodyMaxBytes,
    output: livePoolConfirmationSchema, unavailable: livePoolUnavailable, unavailableError: walletCredentialStorageUnavailable,
  });
}
