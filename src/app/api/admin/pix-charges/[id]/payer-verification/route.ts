import type { NextRequest } from "next/server";
import { adminChargeId } from "@/features/admin/admin-pix-charges";
import { pixPayerReviewPath, pixPayerReviewProof, pixPayerReviewSaved, pixPayerReviewUnavailable } from "@/features/admin/admin-pix-payer-review";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = adminChargeId.safeParse((await params).id);
  if (!id.success) return integrationResponse({ message: "Cobrança Pix não encontrada." }, 404);
  return forwardIntegrationRequest(request, { path: pixPayerReviewPath(id.data),
    input: pixPayerReviewProof, output: pixPayerReviewSaved, unavailable: pixPayerReviewUnavailable });
}
