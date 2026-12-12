import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { formatCentsToBrl } from "@/lib/money";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { maxFixedPixFee, pixPricingSaved } from "./admin-pix-pricing";

export const walletRateModes = {
  INHERIT: "Seguir tarifa global",
  PERCENTAGE: "Somente percentual",
  FIXED: "Somente fixo",
  COMBINED: "Fixo + percentual",
} as const;

const rate = z.object({
  fixedCents: z.int().min(0).max(maxFixedPixFee),
  percentageUnits: z.int().min(0).max(1_000_000),
  minimumCents: z.int().min(0).max(maxFixedPixFee),
});
export const walletRateSummary = rate.extend({ mode: z.enum(["INHERIT", "PERCENTAGE", "FIXED", "COMBINED"]) });
export const walletRateDraft = walletRateSummary.strict().extend({ version: z.int().min(0).max(2_000_000_000) });
export const walletRateProof = walletRateDraft.extend({ proof: integrationProofSchema });
export const walletRateView = walletRateDraft.strip().extend({
  editable: z.boolean(),
  updatedAt: z.iso.datetime().nullable(),
  global: rate,
});
export type WalletRateDraft = z.infer<typeof walletRateDraft>;
export type WalletRateView = z.infer<typeof walletRateView>;
export type WalletRateSummary = z.infer<typeof walletRateSummary>;

const percentFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 });
export const formatWalletRatePercentage = (units: number) => percentFormat.format(units / 10_000);

export function describeWalletRate(rule: WalletRateSummary) {
  if (rule.mode === "INHERIT") return "Tarifa global";
  const fixed = formatCentsToBrl(rule.fixedCents);
  const percentage = formatWalletRatePercentage(rule.percentageUnits) + "%";
  if (rule.mode === "FIXED") return fixed;
  if (rule.mode === "PERCENTAGE") return percentage;
  return fixed + " + " + percentage;
}

export const walletRateUnavailable = "Não foi possível consultar a tarifa SloPay da carteira.";
const path = (id: string) => `/api/admin/pix-fees/${id}/slopay-pricing`;
const post = (body: object) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
export const adminWalletPixPricing = {
  read: (id: string, signal: AbortSignal) => requestPixGateway(path(id), walletRateView, walletRateUnavailable, { signal }),
  options: (id: string, draft: WalletRateDraft) => requestPixGateway(path(id) + "/options",
    passkeyOptionsSchema, "Não foi possível preparar a confirmação.", post(draft)),
  save: (id: string, draft: WalletRateDraft, proof: IntegrationProof) => requestPixGateway(path(id), pixPricingSaved,
    "Não foi possível salvar a tarifa SloPay da carteira.", post({ ...draft, proof })),
};
