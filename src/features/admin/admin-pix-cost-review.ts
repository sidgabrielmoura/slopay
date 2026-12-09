import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { MAX_PIX_AMOUNT_IN_CENTS } from "@/features/pix-receive/pix-receipt";
import { requestPixGateway } from "@/lib/pix-gateway-client";

export const pixCostReviewPath = (id: string) => `/admin/pix-charges/${id}/provider-cost` as const;
export const pixCostReviewUnavailable = "Não foi possível registrar o custo. Atualize a operação e tente novamente.";
export const pixCostReviewDraft = z.strictObject({
  costInCents: z.int().min(0).max(MAX_PIX_AMOUNT_IN_CENTS),
  reason: z.string().trim().min(8).max(200).regex(/^[^\p{Cc}\p{Cf}]+$/u),
});
export const pixCostReviewProof = pixCostReviewDraft.extend({ proof: integrationProofSchema });
export const pixCostReviewSaved = z.object({ saved: z.literal(true) });
export type PixCostReviewDraft = z.infer<typeof pixCostReviewDraft>;

function json(body: object) {
  return { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } };
}

export const adminPixCostReview = {
  options: (id: string, draft: PixCostReviewDraft) => requestPixGateway(
    "/api" + pixCostReviewPath(id) + "/options", passkeyOptionsSchema, pixCostReviewUnavailable, json(draft),
  ),
  save: (id: string, draft: PixCostReviewDraft, proof: IntegrationProof) => requestPixGateway(
    "/api" + pixCostReviewPath(id), pixCostReviewSaved, pixCostReviewUnavailable, json({ ...draft, proof }),
  ),
};
