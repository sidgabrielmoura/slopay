import { z } from "zod";
import { walletProviderSchema, type WalletProviderCode } from "@/lib/payment-providers";

export const MAX_PIX_AMOUNT_IN_CENTS = 2_147_483_647;
/** Platform minimum for a Pix charge, used until the backend reports `minimumChargeInCents`. */
export const MIN_PIX_AMOUNT_IN_CENTS = 500;
/** Efí Homologação confirms charges up to this amount automatically; it has no simulation endpoint. */
export const EFI_SANDBOX_AUTO_CONFIRM_LIMIT_IN_CENTS = 1_000;
export const pixMinimumMessage = "O valor mínimo para receber Pix é R$ 5,00.";

export const pixAmountSchema = z.int().min(1).max(MAX_PIX_AMOUNT_IN_CENTS);
export const pixPaymentIdSchema = z.uuidv4();
export const pixExternalIdSchema = z.string().regex(/^[\x21-\x7e]{1,128}$/);
export const pixSimulationSchema = z.object({ accepted: z.literal(true) });
export const pixReceiptDatesSchema = z.object({
  paidDate: z.iso.date().nullable(),
  paidAt: z.iso.datetime().nullable(),
  recordedAt: z.iso.datetime(),
});
const pixPayerVerificationIssueSchema = z.enum(["PIX_PAYER_CPF_MISMATCH", "PIX_PAYER_CPF_UNVERIFIED"]);
type PixPayerVerificationIssue = z.infer<typeof pixPayerVerificationIssueSchema>;

export const pixPayerVerificationMessages: Record<PixPayerVerificationIssue, string> = {
  PIX_PAYER_CPF_MISMATCH: "O CPF do titular da conta que fez o Pix é diferente do CPF informado. A cobrança está em revisão.",
  PIX_PAYER_CPF_UNVERIFIED: "Ainda não foi possível confirmar o CPF de quem fez o Pix. A cobrança está em revisão.",
};

export const pixPaymentSchema = z.object({
  id: pixPaymentIdSchema,
  environment: z.enum(["sandbox", "live"]),
  providerCode: walletProviderSchema.optional(),
  amountInCents: pixAmountSchema,
  splitRuleId: z.uuidv4().optional(),
  externalId: pixExternalIdSchema.nullish(),
  currency: z.literal("BRL"),
  state: z.enum(["QUEUED", "SUBMITTING", "RECONCILING", "OPEN", "RECEIVED", "REVIEW"]),
  status: z.enum(["PENDING", "PROCESSING", "PAID", "FAILED", "CANCELLED"]),
  dueDate: z.iso.date(),
  qrCodeAvailable: z.boolean(),
  createdAt: z.iso.datetime().optional(),
  receipt: pixReceiptDatesSchema.nullish(),
  payerVerificationIssue: pixPayerVerificationIssueSchema.nullish(),
  settlementPending: z.boolean().optional(),
  feeInCents: z.int().nonnegative().nullish(),
  netInCents: z.int().nonnegative().nullish(),
  refund: z.object({ completedInCents: z.int().nonnegative(), pending: z.boolean() }).optional(),
});
export const pixQrCodeSchema = z.object({
  encodedImage: z.string().max(384 * 1024).regex(/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/),
  payload: z.string().regex(/^000201[ -~]{20,506}$/),
  expirationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})?)?$/),
});
export const pixCreatedPaymentSchema = pixPaymentSchema.extend({ qrCode: pixQrCodeSchema.nullish() });

export type PixReceiptStatus = "preparing" | "pending" | "paid" | "review" | "expired" | "cancelled" | "failed" | "unavailable"
  | "refund-pending" | "refunded" | "partially-refunded";

export type PixReceipt = {
  id: string;
  amountInCents: number;
  status: PixReceiptStatus;
  qrCodeAvailable: boolean;
  providerCode?: WalletProviderCode;
  externalId?: string | null;
  qrCode?: PixReceiptCode | null;
  payerVerificationIssue?: PixPayerVerificationIssue | null;
  settlementPending?: boolean;
  feeInCents?: number | null;
  netInCents?: number | null;
};

export type PixReceiptCode = z.infer<typeof pixQrCodeSchema>;

export const pixPayerSchema = z.strictObject({
  name: z.string().trim().min(3).max(100),
  document: z.string().regex(/^\d{11}(?:\d{3})?$/),
  email: z.email().max(254).optional(),
});
export type PixPayer = z.infer<typeof pixPayerSchema>;

export type PixReceiveGateway = {
  create: (amountInCents: number, key: string, payer?: PixPayer, externalId?: string, splitRuleId?: string) => Promise<PixReceipt>;
  get: (id: string, signal?: AbortSignal) => Promise<PixReceipt>;
  qrCode?: (id: string, signal?: AbortSignal) => Promise<PixReceiptCode>;
  simulate?: (id: string) => Promise<PixReceipt>;
  requestSimulation?: (id: string) => Promise<void>;
  requestReconciliation?: (id: string) => Promise<unknown>;
};
