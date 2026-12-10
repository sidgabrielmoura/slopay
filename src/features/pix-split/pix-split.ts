import { z } from "zod";

export const pixSplitPath = "/pix/split";
export const pixSplitApiPath = "/api/merchant/pix-split";
export const selectableSplitRules = z.object({ rules: z.array(z.object({
  id: z.uuidv4(), name: z.string().max(80), version: z.int().positive(),
})) });
export const maxSplitCents = 2_147_483_647;
const cents = z.number().int().min(0).max(maxSplitCents);
export const splitId = z.uuidv4();
export const splitTerm = z.strictObject({
  recipientId: splitId,
  type: z.enum(["PERCENTAGE", "FIXED"]),
  value: cents.min(1),
});
const recipient = z.object({
  id: splitId,
  issuerCompanyId: splitId,
  recipientCompanyId: splitId,
  issuerName: z.string(),
  recipientName: z.string().nullable(),
  status: z.enum(["PENDING", "ACTIVE", "REVOKED"]),
});
export const splitRuleInput = z.strictObject({
  name: z.string().trim().min(1).max(80),
  terms: z.array(splitTerm).min(1).max(10),
  replaceRuleId: splitId.optional(),
});
export const splitRule = z.object({
  id: splitId,
  familyId: splitId,
  name: z.string(),
  version: z.number().int().positive(),
  terms: z.array(splitTerm),
  archivedAt: z.iso.datetime().nullable(),
});
export const splitList = z.object({
  companyId: splitId,
  recipients: z.array(recipient),
  rules: z.array(splitRule),
  recipientsPage: z.number().int().positive(),
  rulesPage: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalRecipients: z.number().int().nonnegative(),
  totalRules: z.number().int().nonnegative(),
  /** Received invites awaiting acceptance across every page, newest first. Optional until the backend sends it. */
  pendingReceived: z.array(recipient).max(50).optional(),
  pendingReceivedCount: z.number().int().nonnegative().optional(),
  availability: z.object({
    enabled: z.boolean(), maxRecipients: z.number().int().min(1).max(10), maxAmountInCents: cents.min(500),
  }).optional(),
});
export const splitInviteInput = z.strictObject({ recipientCompanyId: splitId });
export const splitRecipientAction = z.strictObject({ id: splitId, action: z.enum(["ACCEPT", "REVOKE"]) });
export const splitRecord = z.object({ id: splitId });
export const splitRuleReference = z.strictObject({ ruleId: splitId });
export const splitPreviewInput = splitRuleReference.extend({ grossInCents: cents.min(500), feesInCents: cents });
export const splitPreview = z.object({
  ruleId: splitId,
  version: z.number().int().positive(),
  grossInCents: cents,
  feesInCents: cents,
  distributedInCents: cents,
  issuerNetInCents: cents,
  allocations: z.array(z.object({ recipientId: splitId, recipientName: z.string(), amountInCents: cents })),
});
