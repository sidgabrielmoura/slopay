import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { adminPaginationSchema } from "./admin-pending";
import { adminApprovalsPath, adminApprovalId, adminApprovalSearch } from "./admin-withdrawal-approvals";

const api = "/api/admin/withdrawal-approvals/operational-queue";
export const withdrawalReviewUnavailable = "A fila de revisão de saques está temporariamente indisponível.";
export const withdrawalReviewTab = "revisao-operacional";
const reason = z.enum(["WALLET_UNAVAILABLE", "BANK_APPROVAL", "RECONCILIATION"]);
const providerCode = z.string().regex(/^[A-Z][A-Z0-9_]{1,31}$/);
const date = z.iso.datetime({ offset: true });
const simulationProvider = z.enum(["EFI", "INTER"]);
export const simulationRefusalReasons = z.enum(["NO_SAFE_ROUTE", "DESTINATION_INVALID", "CANCELLED_BY_REQUEST"]);
const simulationDraftBase = { id: adminApprovalId, version: z.int().min(1).max(2_147_483_646) };
export const withdrawalSimulationDraft = z.discriminatedUnion("action", [
  z.strictObject({ ...simulationDraftBase, action: z.literal("REROUTE"), provider: simulationProvider }),
  z.strictObject({ ...simulationDraftBase, action: z.literal("REFUSE"), reason: simulationRefusalReasons }),
  z.strictObject({ ...simulationDraftBase, action: z.literal("RECONCILE") }),
]);
export const withdrawalSimulationAction = z.strictObject({ draft: withdrawalSimulationDraft, proof: integrationProofSchema });
export const withdrawalSimulationUnavailable = "Não foi possível confirmar a decisão. Atualize a fila e tente novamente.";
export type WithdrawalSimulationDraft = z.infer<typeof withdrawalSimulationDraft>;

export const withdrawalReviewReasonLabels = {
  WALLET_UNAVAILABLE: "Carteira indisponível",
  BANK_APPROVAL: "Aguardando aprovação no banco",
  RECONCILIATION: "Aguardando conciliação",
} as const;

export const withdrawalReviewReasonFilter = z.enum(["ALL", ...reason.options]);
export const withdrawalReviewQuery = z.strictObject({
  reason: withdrawalReviewReasonFilter.default("ALL"),
  provider: z.union([providerCode, z.literal("")]).default(""),
  search: adminApprovalSearch.default(""),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

const item = z.object({
  id: adminApprovalId, batchId: z.uuid().nullable(), company: z.string(),
  createdAt: date, updatedAt: date, amountInCents: z.int().positive(), reservedInCents: z.int().nonnegative(),
  destination: z.string().max(80).nullable(), wallet: z.string(), providerCode, providerName: z.string(), reason,
  preDispatchReview: z.boolean().optional(),
  simulation: z.object({
    version: simulationDraftBase.version,
    state: z.enum(["READY", "UNCERTAIN", "BANK_APPROVAL", "PAID", "REFUSED"]),
    customerStatus: z.enum(["PENDING", "COMPLETED", "REJECTED"]),
    candidates: z.array(z.object({ code: simulationProvider, name: z.string(), wallet: z.string() })).max(2),
    attempts: z.array(z.object({ version: z.int().positive(), provider: providerCode,
      outcome: z.enum(["FAILED", "UNCERTAIN", "PAID"]), createdAt: date, resolvedAt: date.nullable() })).max(8),
  }).optional(),
});

export const withdrawalReviewReport = z.object({
  environment: z.enum(["live", "sandbox"]), canReview: z.boolean().optional(), pagination: adminPaginationSchema, items: z.array(item).max(8),
});

export const withdrawalSimulationResult = z.object({
  outcome: z.enum(["FAILED", "UNCERTAIN", "PAID", "REFUSED", "RECONCILED_FAILED"]), item,
});
export type WithdrawalSimulationResult = z.infer<typeof withdrawalSimulationResult>;

export type WithdrawalReviewItem = z.infer<typeof item>;
export type WithdrawalReviewQuery = z.infer<typeof withdrawalReviewQuery>;

export function withdrawalReviewQueryFrom(params: Pick<URLSearchParams, "get">): WithdrawalReviewQuery {
  return {
    reason: withdrawalReviewReasonFilter.catch("ALL").parse(params.get("reason")),
    provider: providerCode.catch("").parse(params.get("provider")),
    search: adminApprovalSearch.catch("").parse(params.get("search")),
    page: withdrawalReviewQuery.shape.page.catch(1).parse(params.get("page")),
  };
}

export function withdrawalReviewParams(query: WithdrawalReviewQuery) {
  const params = new URLSearchParams();
  if (query.reason !== "ALL") params.set("reason", query.reason);
  if (query.provider) params.set("provider", query.provider);
  if (query.search) params.set("search", query.search);
  if (query.page > 1) params.set("page", String(query.page));
  return params;
}

export function withdrawalReviewHref(query: WithdrawalReviewQuery = withdrawalReviewQuery.parse({})) {
  const params = withdrawalReviewParams(query);
  params.set("aba", withdrawalReviewTab);
  return adminApprovalsPath + "?" + params;
}

export function listWithdrawalReview(query: WithdrawalReviewQuery, signal: AbortSignal) {
  return requestPixGateway(api + "?" + withdrawalReviewParams(query), withdrawalReviewReport, withdrawalReviewUnavailable, { signal });
}

export function withdrawalSimulationOptions(draft: WithdrawalSimulationDraft) {
  return requestPixGateway(api + "/simulations/options", passkeyOptionsSchema, withdrawalSimulationUnavailable, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft),
  });
}

export function applyWithdrawalSimulation(draft: WithdrawalSimulationDraft, proof: IntegrationProof) {
  return requestPixGateway(api + "/simulations/action", withdrawalSimulationResult, withdrawalSimulationUnavailable, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ draft, proof }),
  });
}
