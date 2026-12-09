import type { NextRequest } from "next/server";
import { adminChargeId } from "@/features/admin/admin-pix-charges";
import { dispatchReviewDraft, dispatchReviewPath, dispatchReviewUnavailable } from "@/features/admin/admin-pix-dispatch-review";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = adminChargeId.safeParse((await params).id);
  if (!id.success) return integrationResponse({ message: "Operação Pix não encontrada." }, 404);
  return forwardIntegrationRequest(request, { path: `${dispatchReviewPath(id.data)}/options`, input: dispatchReviewDraft,
    output: passkeyOptionsSchema, unavailable: dispatchReviewUnavailable });
}
