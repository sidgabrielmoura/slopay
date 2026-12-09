import type { NextRequest } from "next/server";
import { adminChargeId } from "@/features/admin/admin-pix-charges";
import { dispatchReviewChoices, dispatchReviewPath, dispatchReviewProof, dispatchReviewSaved,
  dispatchReviewUnavailable } from "@/features/admin/admin-pix-dispatch-review";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Context) {
  const id = adminChargeId.safeParse((await params).id);
  if (!id.success) return integrationResponse({ message: "Operação Pix não encontrada." }, 404);
  return forwardIntegrationRequest(request, { path: dispatchReviewPath(id.data), output: dispatchReviewChoices,
    unavailable: dispatchReviewUnavailable });
}

export async function POST(request: NextRequest, { params }: Context) {
  const id = adminChargeId.safeParse((await params).id);
  if (!id.success) return integrationResponse({ message: "Operação Pix não encontrada." }, 404);
  return forwardIntegrationRequest(request, { path: dispatchReviewPath(id.data), input: dispatchReviewProof,
    output: dispatchReviewSaved, unavailable: dispatchReviewUnavailable });
}
