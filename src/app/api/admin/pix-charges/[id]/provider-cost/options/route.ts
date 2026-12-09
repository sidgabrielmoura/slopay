import type { NextRequest } from "next/server";
import { adminChargeId } from "@/features/admin/admin-pix-charges";
import { pixCostReviewDraft, pixCostReviewPath, pixCostReviewUnavailable } from "@/features/admin/admin-pix-cost-review";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = adminChargeId.safeParse((await params).id);
  if (!id.success) return integrationResponse({ message: "Operação Pix não encontrada." }, 404);
  return forwardIntegrationRequest(request, { path: `${pixCostReviewPath(id.data)}/options`,
    input: pixCostReviewDraft, output: passkeyOptionsSchema, unavailable: pixCostReviewUnavailable });
}
