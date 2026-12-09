import type { NextRequest } from "next/server";
import { adminChargeId } from "@/features/admin/admin-pix-charges";
import { pixCostReviewPath, pixCostReviewProof, pixCostReviewSaved, pixCostReviewUnavailable } from "@/features/admin/admin-pix-cost-review";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = adminChargeId.safeParse((await params).id);
  if (!id.success) return integrationResponse({ message: "Operação Pix não encontrada." }, 404);
  return forwardIntegrationRequest(request, { path: pixCostReviewPath(id.data),
    input: pixCostReviewProof, output: pixCostReviewSaved, unavailable: pixCostReviewUnavailable });
}
