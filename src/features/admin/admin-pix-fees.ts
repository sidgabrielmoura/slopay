import { z } from "zod";
import { pixFeesSchema } from "@/features/account/pix-conditions";
import { walletProviderSchema } from "@/lib/payment-providers";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { operationalAccountItemSchema, operationalPage, operationalSearch } from "./admin-operational-accounts";
import { adminPaginationSchema } from "./admin-pending";
import { walletRateSummary } from "./admin-wallet-pix-pricing";

export const adminPixFeesPath = "/admin/taxas-e-limites";
export const adminPixFeesUnavailable = "Não foi possível consultar as tarifas Pix.";
export const adminPixFeeRefreshUnavailable = "Não foi possível atualizar as tarifas no provedor.";
const api = "/api/admin/pix-fees";

export const pixFeeCoverage = z.enum(["ALL", "RECORDED", "MISSING"]);
export const adminPixFeesQuery = z.strictObject({
  coverage: pixFeeCoverage.default("ALL"),
  search: operationalSearch.default(""),
  page: operationalPage.default(1),
});

const wallet = operationalAccountItemSchema.pick({ id: true, companyName: true, cnpj: true, walletSuffix: true }).extend({
  fees: pixFeesSchema.nullable(),
  checkedAt: z.iso.datetime({ offset: true }).nullable(),
  slopayWalletPricing: walletRateSummary.optional(),
});
export const adminPixFeeDetail = wallet.extend({
  status: operationalAccountItemSchema.shape.status,
  canRefresh: z.boolean(),
  feeSource: z.enum(["PROVIDER", "CONTRACT"]).default("PROVIDER"),
  withdrawalsConfigured: z.boolean(),
  // Older backends omit the wallet provider; the screen then shows no provider help link.
  providerCode: walletProviderSchema.optional(),
});
export const adminPixFeesList = z.object({
  summary: z.object({ total: z.int().nonnegative(), checked: z.int().nonnegative() }),
  limits: z.object({
    minimumChargeInCents: z.int().positive(),
    maxChargeInCents: z.int().positive().nullable().optional(),
    maxWithdrawalInCents: z.int().positive().nullable().optional(),
    maxDailyWithdrawalInCents: z.int().positive().nullable().optional(),
    pilotBatchLimits: z.object({ minimum: z.int().positive(), maximum: z.int().positive() }).nullable(),
  }),
  pagination: adminPaginationSchema,
  items: z.array(wallet).max(8),
});
export type PixFeesQuery = z.infer<typeof adminPixFeesQuery>;
export type PixFeeWallet = z.infer<typeof wallet>;
export type PixFeeLimits = z.infer<typeof adminPixFeesList>["limits"];

export function pixFeesQueryFrom(params: Pick<URLSearchParams, "get">): PixFeesQuery {
  return {
    coverage: pixFeeCoverage.catch("ALL").parse(params.get("coverage")),
    search: operationalSearch.catch("").parse(params.get("search")),
    page: operationalPage.catch(1).parse(params.get("page")),
  };
}

export function pixFeesParams(query: PixFeesQuery) {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.coverage !== "ALL") params.set("coverage", query.coverage);
  if (query.page > 1) params.set("page", String(query.page));
  return params.size ? "?" + params : "";
}

export function adminPixFeeWalletsHref(query: PixFeesQuery) {
  const params = new URLSearchParams(pixFeesParams(query));
  params.set("aba", "carteiras");
  return adminPixFeesPath + "?" + params.toString();
}

export const adminPixFeesListKey = (userId: string) => ["admin-pix-fees", userId] as const;
export const adminPixFeeDetailKey = (userId: string, id: string) => ["admin-pix-fee-account", userId, id] as const;

export const adminPixFees = {
  list: (query: PixFeesQuery, signal: AbortSignal) =>
    requestPixGateway(api + pixFeesParams(query), adminPixFeesList, adminPixFeesUnavailable, { signal }),
  detail: (id: string, signal: AbortSignal) =>
    requestPixGateway(`${api}/${id}`, adminPixFeeDetail, adminPixFeesUnavailable, { signal }),
  refresh: (id: string) =>
    requestPixGateway(`${api}/${id}/refresh`, adminPixFeeDetail, adminPixFeeRefreshUnavailable, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", timeoutMs: 16_000,
    }),
};
