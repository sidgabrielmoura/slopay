import { z } from "zod";
import { passkeyAssertionSchema, passkeyOptionsSchema, sessionConfirmationTokenSchema } from "@/features/auth/passkey-contract";
import { expenseCategorySchema } from "@/features/expenses/expenses";
import type { IntegrationProof } from "@/features/integrations/integration-proof";
import { MAX_PIX_AMOUNT_IN_CENTS, pixAmountSchema, pixPaymentIdSchema } from "@/features/pix-receive/pix-receipt";
import { cleanDocument, formatBrazilianInput, pixKeyInputMask } from "@/lib/validators";

export const pixKeyLabels = {
  EMAIL: "E-mail",
  CPF: "CPF",
  CNPJ: "CNPJ",
  PHONE: "Telefone",
  EVP: "Chave aleatória",
} as const;

export const pixKeyTypeSchema = z.enum(["EMAIL", "CPF", "CNPJ", "PHONE", "EVP"]);
export type PixKeyType = z.infer<typeof pixKeyTypeSchema>;

const emailKeyPattern = /^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const randomKeyPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function normalizeWithdrawalKey(type: PixKeyType, input: string): string | null {
  const key = input.trim();
  if (type === "EMAIL") return key.length <= 77 && emailKeyPattern.test(key) ? key.toLowerCase() : null;
  if (type === "EVP") return randomKeyPattern.test(key) ? key.toLowerCase() : null;
  const mask = pixKeyInputMask(type);
  if (!mask) return key;
  const formatted = formatBrazilianInput(mask, key);
  if (!formatted) return null;
  if (type === "CPF") {
    const digits = cleanDocument(formatted);
    return /^\d{11}$/.test(digits) ? digits : null;
  }
  if (type === "CNPJ") {
    const document = formatted.replace(/[./-]/g, "");
    return /^[A-Z0-9]{12}\d{2}$/.test(document) ? document : null;
  }
  const digits = cleanDocument(formatted);
  const national = formatted.startsWith("+") ? digits.slice(2) : digits;
  return /^[1-9]\d{9,10}$/.test(national) ? "+55" + national : null;
}

export const withdrawalFeeSchema = z.int().min(0).max(MAX_PIX_AMOUNT_IN_CENTS);
export const withdrawalPricingSchema = z.object({
  fixedCents: withdrawalFeeSchema,
  minimumCents: withdrawalFeeSchema,
  percentageUnits: z.int().min(0).max(1_000_000),
  monthlyFreeRemaining: z.int().min(0).max(1_000_000),
});

export function slopayWithdrawalFee(pricing: z.infer<typeof withdrawalPricingSchema> | undefined, amounts: readonly number[]) {
  if (!pricing) return undefined;
  return amounts.reduce((total, amount, index) => index < pricing.monthlyFreeRemaining ? total
    : total + Math.max(pricing.minimumCents, pricing.fixedCents + Math.floor((amount * pricing.percentageUnits + 500_000) / 1_000_000)), 0);
}

type WithdrawalPricing = z.infer<typeof withdrawalPricingSchema> | undefined;

/** Fees of one withdrawal of `amount`: the wallet fee ceiling plus the Slopay fee (the next free withdrawal costs nothing). */
export function withdrawalFees(amount: number, pricing: WithdrawalPricing, walletFee = 0) {
  return walletFee + (slopayWithdrawalFee(pricing, [amount]) ?? 0);
}

/**
 * Largest amount whose debit (amount and fees) fits the balance and the debit ceiling; 0 when not even 1 cent fits.
 * The fees never decrease as the amount grows, so a binary search finds it.
 */
export function maxWithdrawableAmount(balance: number, pricing: WithdrawalPricing, walletFee = 0) {
  const fits = (amount: number) => {
    const debit = amount + withdrawalFees(amount, pricing, walletFee);
    return debit <= balance && debit <= MAX_PIX_AMOUNT_IN_CENTS;
  };
  let low = 0;
  let high = Math.min(balance, MAX_PIX_AMOUNT_IN_CENTS);
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (fits(middle)) low = middle;
    else high = middle - 1;
  }
  return low;
}

export const withdrawalDraftSchema = z.strictObject({
  amountInCents: pixAmountSchema,
  pixKeyType: pixKeyTypeSchema,
  pixKey: z.string().trim().min(1).max(120).optional(),
  simulate: z.boolean(),
  feeLimitInCents: withdrawalFeeSchema.optional(),
  slopayFeeInCents: withdrawalFeeSchema.optional(),
  expenseCategory: expenseCategorySchema.nullable().optional(),
});
export const withdrawalReviewSchema = z.string().regex(/^\d{13}\.[0-9a-f]{64}$/);
export const withdrawalPasskeyOptionsSchema = passkeyOptionsSchema.extend({ review: withdrawalReviewSchema.optional() });
export const withdrawalInputSchema = z.union([
  withdrawalDraftSchema.extend({ verificationCode: z.string().regex(/^\d{6}$/), review: withdrawalReviewSchema.optional() }),
  withdrawalDraftSchema.extend({ credential: passkeyAssertionSchema }),
  withdrawalDraftSchema.extend({ sessionConfirmation: sessionConfirmationTokenSchema }),
]);
export type WithdrawalDraftInput = z.infer<typeof withdrawalDraftSchema>;
export type WithdrawalInput = z.infer<typeof withdrawalInputSchema>;
export type WithdrawalProof = IntegrationProof;

export const withdrawalOptionsSchema = z.object({
  availableBalanceInCents: z.int().nonnegative(),
  feeLimitInCents: withdrawalFeeSchema.nullish(),
  inclusivePricing: z.boolean().optional(),
  slopayPricing: withdrawalPricingSchema.optional(),
  simulationAvailable: z.boolean(),
  simulationDestination: z.string().max(120).nullable(),
});

const withdrawalStatusLabels = {
  QUEUED: "Preparando saque",
  SUBMITTING: "Enviando saque",
  RECONCILING: "Verificando envio",
  PENDING: "Aguardando confirmação",
  IN_BANK_PROCESSING: "Em processamento",
  BLOCKED: "Saque bloqueado",
  DONE: "Saque concluído",
  FAILED: "Saque recusado",
  CANCELLED: "Saque cancelado",
  REVIEW: "Saque em revisão",
} as const;

/** A pending withdrawal whose bank asked for a manual approval (Inter with approval for API payments turned on). */
export const providerApprovalReason = "PROVIDER_APPROVAL_REQUIRED";
export const providerApprovalLabel = "Aguardando aprovação no banco";
export const providerApprovalGuidance = "O banco da carteira pediu uma aprovação adicional. Acompanhe a situação deste saque pelo mesmo registro.";
export const adminProviderApprovalGuidance = "Aprove o pagamento no Internet Banking do Inter, em Aprovar → Gestão de Aprovações. O saque será atualizado após a confirmação do banco.";

type WithdrawalReasonState = { state: string; reason?: string | null };

/** Only a PENDING withdrawal waits for the bank; past the deadline it moves to REVIEW with the same reason. */
export function awaitsProviderApproval(withdrawal: WithdrawalReasonState | undefined) {
  return withdrawal?.state === "PENDING" && withdrawal.reason === providerApprovalReason;
}

const reviewHints: Record<string, { label: string; hint: string }> = {
  PROVIDER_APPROVAL_REQUIRED: {
    label: "Aprovação no banco vencida",
    hint: "A aprovação no banco passou do prazo de 30 minutos. O saque ainda pode concluir se for aprovado no Inter.",
  },
  PROVIDER_RESPONSE_UNCONFIRMED: {
    label: "Confirmação pendente no banco",
    hint: "Confirmação pendente no banco. O Slopay está conferindo o envio. Não repita o saque.",
  },
};

/** Explanation of a withdrawal in REVIEW whose reason the panel knows. */
export function withdrawalReviewHint(withdrawal: WithdrawalReasonState | undefined) {
  return withdrawal?.state === "REVIEW" ? reviewHints[withdrawal.reason ?? ""] : undefined;
}

/** Short reason shown beside the status in lists, when the reason changes what the operator should expect. */
export function withdrawalReasonLabel(withdrawal: WithdrawalReasonState | undefined) {
  return awaitsProviderApproval(withdrawal) ? providerApprovalLabel : withdrawalReviewHint(withdrawal)?.label;
}

const withdrawalReasons: Record<string, string> = {
  INSUFFICIENT_BALANCE: "Saldo disponível insuficiente para o saque.",
  POOL_WITHDRAWAL_UNAVAILABLE: "A carteira de origem ficou indisponível antes do envio. Consulte as condições atuais e inicie um novo saque.",
  AUTHORIZATION_EXPIRED: "A autorização expirou antes do envio. Revise os dados e inicie um novo saque.",
  PROVIDER_REJECTED: "A transferência foi recusada. Confira o saldo e a chave Pix.",
  PROVIDER_FAILED: "A transferência falhou.",
  PROVIDER_ACCESS_DENIED: "A transferência está indisponível para a carteira.",
  PROVIDER_BALANCE_OR_FEE_CHANGED: "A checagem de saldo e tarifa da carteira de pagamentos impediu o envio do saque.",
  PROVIDER_INSUFFICIENT_BALANCE: "O saldo da carteira de pagamentos é insuficiente para cobrir o saque e a tarifa.",
  PROVIDER_FEE_UNAVAILABLE: "A tarifa do saque está temporariamente indisponível.",
  PROVIDER_FEE_LIMIT_EXCEEDED: "A tarifa do saque ultrapassou o limite configurado para a carteira.",
};

export const withdrawalSchema = z.object({
  id: pixPaymentIdSchema,
  environment: z.enum(["sandbox", "live"]),
  state: z.enum(Object.keys(withdrawalStatusLabels) as Array<keyof typeof withdrawalStatusLabels>),
  amountInCents: pixAmountSchema,
  currency: z.literal("BRL"),
  // Provider transfer ID: an Asaas UUID or a Mercado Pago payout item (TOP…). Shown as "ID no provedor".
  asaasTransferId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).nullable(),
  feeInCents: z.int().nonnegative().nullable(),
  expenseCategory: expenseCategorySchema.nullable().optional(),
  destination: z.string().max(80),
  pixKeyType: pixKeyTypeSchema,
  simulated: z.boolean(),
  createdAt: z.iso.datetime(),
  effectiveDate: z.iso.date().nullable(),
  effectiveAt: z.iso.datetime().nullable(),
  confirmedAt: z.iso.datetime().nullable(),
  reason: z.string().max(64).nullable(),
  /** SLOPAY when the withdrawal was paid by hand after a hold. */
  paidBy: z.enum(["PROVIDER", "SLOPAY"]).nullish(),
  manualEndToEndId: z.string().max(64).nullish(),
});
export type PixWithdrawal = z.infer<typeof withdrawalSchema>;
export const recentWithdrawalsSchema = z.object({ withdrawals: z.array(withdrawalSchema).max(6) });

export function isWithdrawalFinal(state: PixWithdrawal["state"]) {
  return state === "DONE" || state === "FAILED" || state === "CANCELLED";
}

export function withdrawalStatusLabel(withdrawal: Pick<PixWithdrawal, "state"> & { reason?: string | null }) {
  return awaitsProviderApproval(withdrawal) ? providerApprovalLabel : withdrawalStatusLabels[withdrawal.state];
}

export function withdrawalIssue(withdrawal: Pick<PixWithdrawal, "state" | "reason"> | undefined) {
  if (!withdrawal) return null;
  if (withdrawal.state === "REVIEW") return withdrawalReviewHint(withdrawal)?.hint ?? "Acompanhe a revisão deste saque antes de solicitar outro.";
  if (withdrawal.state === "FAILED") {
    return withdrawalReasons[withdrawal.reason ?? ""] ?? "O saque foi encerrado. Consulte os detalhes da operação.";
  }
  return null;
}

export const withdrawalUnavailable = "O serviço de saque Pix está temporariamente indisponível.";
