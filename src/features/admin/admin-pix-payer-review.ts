import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { isValidCPF } from "@/lib/validators";

export function pixPayerReviewPath(id: string) {
  return `/admin/pix-charges/${id}/payer-verification` as const;
}

export const pixPayerReviewUnavailable = "Não foi possível confirmar o CPF. Atualize os detalhes da cobrança.";
export const pixPayerReviewDraft = z.strictObject({
  payerCpf: z.string().length(11).regex(/^\d{11}$/).refine(isValidCPF),
  endToEndId: z.string().length(32).regex(/^E[A-Za-z0-9]{31}$/),
  checkedReceipt: z.literal(true),
});
export const pixPayerReviewProof = pixPayerReviewDraft.extend({ proof: integrationProofSchema });
export const pixPayerReviewSaved = z.object({ saved: z.literal(true) });
export type PixPayerReviewDraft = z.infer<typeof pixPayerReviewDraft>;

const json = (body: object) => ({
  method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" },
});

export const adminPixPayerReview = {
  options: (id: string, draft: PixPayerReviewDraft) =>
    requestPixGateway("/api" + pixPayerReviewPath(id) + "/options", passkeyOptionsSchema, pixPayerReviewUnavailable, json(draft)),
  save: (id: string, draft: PixPayerReviewDraft, proof: IntegrationProof) =>
    requestPixGateway("/api" + pixPayerReviewPath(id), pixPayerReviewSaved, pixPayerReviewUnavailable, json({ ...draft, proof })),
};
