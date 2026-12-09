import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { requestPixGateway } from "@/lib/pix-gateway-client";

export const accountLimitsPath = "/merchant/withdrawal-limits";
export const queueLimitsPath = "/admin/withdrawal-limits";
export const companyLimitsPath = (companyId: string) => `/admin/companies/${companyId}/withdrawal-limits` as const;
export const limitsUnavailable = "Não foi possível consultar ou atualizar os limites de saque automático.";
export const automaticLimitMax = 2_147_483_647;
export const accountWithdrawalLimitsKey = (merchantId: string) => ["automatic-withdrawal-limits", merchantId] as const;

const limit = z.int().min(100).max(automaticLimitMax);
export const limitDraftSchema = z.strictObject({ dailyCents: limit, perWithdrawalCents: limit });
export const limitRequestSchema = limitDraftSchema.extend({ proof: integrationProofSchema });
export const limitDecisionSchema = z.strictObject({ decision: z.enum(["APPROVED", "REJECTED"]) });
export const limitDecisionProofSchema = limitDecisionSchema.extend({ proof: integrationProofSchema });
export const limitPageSchema = z.strictObject({ page: z.coerce.number().int().min(1).max(1_000_000) });
export const limitSavedSchema = z.object({ saved: z.literal(true) });
const activeLimits = z.object(limitDraftSchema.shape);
/** LIVE ceiling for every withdrawal; null in the sandbox or with LIVE withdrawals off. Optional until the backend publishes it. */
const platformLimits = z.object({ dailyCents: z.int().nonnegative(), perWithdrawalCents: z.int().nonnegative() }).nullish();
const requestDetails = activeLimits.extend({ id: z.uuid(), status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  createdAt: z.iso.datetime(), decidedAt: z.iso.datetime().nullable() });
export const accountWithdrawalLimitsSchema = z.object({ limits: activeLimits, pending: requestDetails.nullable(),
  lastDecision: requestDetails.nullable(), usedCents: z.int().nonnegative(), automaticAvailable: z.boolean(),
  environment: z.enum(["sandbox", "live"]), platformLimits });
export const withdrawalLimitQueueSchema = z.object({ items: z.array(requestDetails.extend({ companyName: z.string(), current: activeLimits })),
  pagination: z.object({ total: z.int().nonnegative(), page: z.int().positive(), pageSize: z.int().positive() }), platformLimits });
export const companyWithdrawalLimitsSchema = z.object({
  limits: activeLimits.extend({ id: z.uuid().nullable() }),
  pending: requestDetails.nullable(),
  environment: z.enum(["sandbox", "live"]),
  canUpdate: z.boolean(),
  platformLimits,
});
export const companyLimitDraftSchema = limitDraftSchema.extend({ currentId: z.uuid().nullable() });
export const companyLimitProofSchema = companyLimitDraftSchema.extend({ proof: integrationProofSchema });

export type LimitDraft = z.infer<typeof limitDraftSchema>;
export type WithdrawalLimitState = z.infer<typeof accountWithdrawalLimitsSchema>;
export type LimitQueueItem = z.infer<typeof withdrawalLimitQueueSchema>["items"][number];
export type PlatformLimits = NonNullable<z.infer<typeof platformLimits>>;
export type LimitDecision = z.infer<typeof limitDecisionSchema>["decision"];
export type CompanyWithdrawalLimits = z.infer<typeof companyWithdrawalLimitsSchema>;
export type CompanyLimitDraft = z.infer<typeof companyLimitDraftSchema>;

const json = (body: object, key?: string) => ({ method: "POST", body: JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...(key && { "Idempotency-Key": key }) } });

export const automaticWithdrawalLimits = {
  read: (signal: AbortSignal) => requestPixGateway(`/api${accountLimitsPath}`, accountWithdrawalLimitsSchema, limitsUnavailable, { signal }),
  options: (draft: LimitDraft, key: string) => requestPixGateway(`/api${accountLimitsPath}/options`, passkeyOptionsSchema, limitsUnavailable, json(draft, key)),
  submit: (draft: LimitDraft, proof: IntegrationProof, key: string) => requestPixGateway(`/api${accountLimitsPath}`, limitSavedSchema, limitsUnavailable, json({ ...draft, proof }, key)),
  queue: (page: number, signal: AbortSignal) => requestPixGateway(`/api${queueLimitsPath}?page=${page}`, withdrawalLimitQueueSchema, limitsUnavailable, { signal }),
  decisionOptions: (id: string, decision: LimitDecision) => requestPixGateway(`/api${queueLimitsPath}/${id}/options`, passkeyOptionsSchema, limitsUnavailable, json({ decision })),
  decide: (id: string, decision: LimitDecision, proof: IntegrationProof) => requestPixGateway(`/api${queueLimitsPath}/${id}`, limitSavedSchema, limitsUnavailable, json({ decision, proof })),
  company: (id: string, signal: AbortSignal) => requestPixGateway(`/api${companyLimitsPath(id)}`, companyWithdrawalLimitsSchema, limitsUnavailable, { signal }),
  companyOptions: (id: string, draft: CompanyLimitDraft, key: string) => requestPixGateway(`/api${companyLimitsPath(id)}/options`, passkeyOptionsSchema, limitsUnavailable, json(draft, key)),
  saveCompany: (id: string, draft: CompanyLimitDraft, proof: IntegrationProof, key: string) => requestPixGateway(
    `/api${companyLimitsPath(id)}`, limitSavedSchema, limitsUnavailable, json({ ...draft, proof }, key)),
};

/** True when a draft passes the platform ceiling, which the backend rejects with AUTOMATIC_WITHDRAWAL_LIMIT_ABOVE_PLATFORM. */
export function exceedsPlatformLimits(draft: LimitDraft, ceiling: PlatformLimits | null | undefined) {
  return Boolean(ceiling && (draft.dailyCents > ceiling.dailyCents || draft.perWithdrawalCents > ceiling.perWithdrawalCents));
}
