import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { requestPixGateway } from "@/lib/pix-gateway-client";

export const dispatchReviewPath = (id: string) => `/admin/pix-charges/${id}/dispatch-review` as const;
export const dispatchReviewUnavailable = "Não foi possível consultar a operação. Atualize a tela e tente novamente.";
export const dispatchReviewDraft = z.strictObject({
  action: z.enum(["REROUTE", "CANCEL"]), walletId: z.uuid().optional(),
  reason: z.string().trim().min(8).max(200).regex(/^[^\p{Cc}\p{Cf}]+$/u),
});
export const dispatchReviewProof = dispatchReviewDraft.extend({ proof: integrationProofSchema });
export const dispatchReviewSaved = z.object({ saved: z.literal(true) });
export const dispatchReviewChoices = z.object({
  wallets: z.array(z.object({ id: z.uuid(), name: z.string(), providerCode: z.string(), costInCents: z.int().nonnegative().nullable() })),
  kind: z.enum(["CHARGE", "WITHDRAWAL"]), amountInCents: z.int().positive(), tariffInCents: z.int().nonnegative(),
});
export type DispatchReviewDraft = z.infer<typeof dispatchReviewDraft>;

function json(body: object) {
  return { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } };
}

export const adminPixDispatchReview = {
  choices: (id: string, signal: AbortSignal) => requestPixGateway(
    "/api" + dispatchReviewPath(id), dispatchReviewChoices, dispatchReviewUnavailable, { signal },
  ),
  options: (id: string, draft: DispatchReviewDraft) => requestPixGateway(
    "/api" + dispatchReviewPath(id) + "/options", passkeyOptionsSchema, dispatchReviewUnavailable, json(draft),
  ),
  decide: (id: string, draft: DispatchReviewDraft, proof: IntegrationProof) => requestPixGateway(
    "/api" + dispatchReviewPath(id), dispatchReviewSaved, dispatchReviewUnavailable, json({ ...draft, proof }),
  ),
};
