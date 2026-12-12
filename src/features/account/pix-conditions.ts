import { z } from "zod";

export const taxesAndLimitsPath = "/conta/taxas-e-limites";
export const pixConditionsUnavailable = "Não foi possível consultar taxas e limites.";

const cents = z.int().nonnegative();
const promotion = z.object({
  cents,
  expiresAt: z.union([z.iso.date(), z.iso.datetime()]).nullable(),
}).nullable();

export const pixFeesSchema = z.object({
  receipt: z.object({
    fixedInCents: cents.nullable(),
    percentage: z.number().min(0).max(100).nullable(),
    minimumInCents: cents.nullable(),
    maximumInCents: cents.nullable(),
    monthlyFreeReceipts: z.int().positive().nullable(),
    promotion,
  }).nullable(),
  transfer: z.object({
    feeInCents: cents.nullable(),
    monthlyFreeTransfers: z.int().positive().nullable(),
    promotion,
  }).nullable(),
});

export type PixFees = z.infer<typeof pixFeesSchema>;

const platformPixFeeSchema = z.object({ fixed: cents, minimum: cents, percent: cents.max(1_000_000), monthly: cents });
const platformPixFeesSchema = z.object({ receipt: platformPixFeeSchema.nullable(), transfer: platformPixFeeSchema.nullable() });
export type PlatformPixFees = z.infer<typeof platformPixFeesSchema>;

export const pixConditionsSchema = z.union([
  z.object({ environment: z.null() }),
  z.object({
    environment: z.enum(["sandbox", "live"]),
    minimumChargeInCents: cents.positive(),
    payerEmailSupported: z.boolean().optional(),
    payerEmailRequired: z.boolean().nullish(),
    payerCpfRequired: z.boolean().optional(),
    platformFees: platformPixFeesSchema.optional(),
    inclusivePricing: z.boolean().optional(),
    receiptPricingVaries: z.boolean().optional(),
    batchLimits: z.object({ minimum: z.int().positive(), maximum: z.int().positive() })
      .refine(({ minimum, maximum }) => minimum <= maximum).nullable(),
    fees: pixFeesSchema.nullable(),
    availableBalanceInCents: cents.nullable(),
    checkedAt: z.iso.datetime().nullable(),
  }),
]);
