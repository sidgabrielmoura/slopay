import type { NextRequest } from "next/server";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { pixPayerPolicyDraft, pixPayerPolicyPath, pixPayerPolicyUnavailable } from "@/features/admin/admin-pix-payer-policy";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, { path: `${pixPayerPolicyPath}/options`,
    input: pixPayerPolicyDraft, output: passkeyOptionsSchema, unavailable: pixPayerPolicyUnavailable });
}
