import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { requestPixGateway } from "@/lib/pix-gateway-client";

export const dispatchReviewPath = (id: string) => `/admin/pix-charges/${id}/dispatch-review` as const;
export const dispatchReviewUnavailable = "Não foi possível consultar a operação. Atualize a tela e tente novamente.";
export const dispatchReviewDraft = z.strictObject({
  action: z.enum(["REROUTE", "CANCEL", "RETRY", "MANUAL_PAID"]), walletId: z.uuid().optional(),
  /** Only with MANUAL_PAID: End-to-End of the Pix the Slopay paid by hand. */
  endToEndId: z.string().regex(/^E[0-9A-Za-z]{31}$/).optional(),
  reason: z.string().trim().min(8).max(200).regex(/^[^\p{Cc}\p{Cf}]+$/u),
});
export const dispatchReviewProof = dispatchReviewDraft.extend({ proof: integrationProofSchema });
export const dispatchReviewSaved = z.object({ saved: z.literal(true) });
export const dispatchReviewChoices = z.object({
  wallets: z.array(z.object({ id: z.uuid(), name: z.string(), providerCode: z.string(), costInCents: z.int().nonnegative().nullable() })),
  kind: z.enum(["CHARGE", "WITHDRAWAL"]), amountInCents: z.int().positive(),
  /** Null for sandbox withdrawals held before dispatch. */
  tariffInCents: z.int().nonnegative().nullable(),
  reason: z.string().max(80).nullish(),
  /** Withdrawals only: the stored authorization still allows sending through the same wallet. */
  retryAvailable: z.boolean().optional(),
  /** Withdrawals only; null without the admin.approvals.manualpayout permission. */
  manualPayout: z.object({
    pixKey: z.string().min(1).max(140), pixKeyType: z.string().max(20), amountInCents: z.int().positive(),
    company: z.object({ name: z.string(), legalName: z.string().nullish(), cnpj: z.string().nullish() }),
    requester: z.object({ kind: z.enum(["USER", "API_KEY"]), name: z.string().nullish(), email: z.string().nullish() }),
    requestedAt: z.iso.datetime({ offset: true }),
  }).nullish(),
});
export type DispatchReviewChoices = z.infer<typeof dispatchReviewChoices>;
export const dispatchReviewReasons: Record<string, string> = {
  PROVIDER_INSUFFICIENT_BALANCE: "A conta do provedor de saque está sem saldo.",
  INSUFFICIENT_BALANCE: "A conta do provedor de saque está sem saldo.",
};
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
