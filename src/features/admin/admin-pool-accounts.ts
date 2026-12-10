import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { providerWebhookPathSchema, walletProviderCodes, walletProviderSchema, type WalletProviderCode } from "@/lib/payment-providers";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { adminPaginationSchema } from "./admin-pending";
import { efiCredentialsSchema } from "./admin-efi-credentials";
import { interCredentialsSchema } from "./admin-inter-credentials";
import { mercadoPagoCredentialsSchema, mercadoPagoSellerId, mercadoPagoWebhookSecret } from "./admin-mercado-pago-credentials";
import { wooviAccountId, wooviCredentialsSchema } from "./admin-woovi-credentials";

export const poolAccountsUnavailable = "Não foi possível consultar as contas bolsão.";
export const poolOwnersUnavailable = "Não foi possível consultar o roteamento dos titulares.";
export const poolOptionsUnavailable = "Não foi possível preparar a confirmação.";
export const poolWriteUnavailable = "Confira a configuração atual antes de tentar novamente.";
const api = "/api/admin/pool-accounts";
const id = z.uuid();
const version = z.int().min(0).max(2_000_000_000);
const name = z.string().trim().min(1).max(100).regex(/^[^\p{Cc}\p{Cf}]*$/u);
const apiKey = z.string().trim().regex(/^\$aact_hmlg_[!-~]{10,500}$/);
const webhookPath = z.union([
  providerWebhookPathSchema("pool-accounts", { providers: ["ASAAS"] }),
  providerWebhookPathSchema("sandbox", { providers: ["MERCADO_PAGO", "PAGBANK", "WOOVI"] }),
]);
export const poolPage = z.coerce.number().int().min(1).max(10_000);
export const poolOwnerSearch = z.string().trim().max(120).regex(/^[^\p{Cc}\p{Cf}]*$/u);
export const poolAccountsQuery = z.strictObject({ page: poolPage.default(1) });
export const poolOwnerModeFilter = z.enum(["RANDOM", "FIXED", "RESTRICTED"]);
/** RANDOM lists owners without their own rule, so it cannot be combined with a wallet. */
export const poolOwnersQuery = poolAccountsQuery.extend({
  search: poolOwnerSearch.default(""), mode: poolOwnerModeFilter.optional(), walletId: z.uuid().optional(),
}).refine(({ mode, walletId }) => !walletId || mode !== "RANDOM");
export type PoolOwnersFilter = { page: number; search: string; mode?: z.infer<typeof poolOwnerModeFilter>; walletId?: string };
export function poolOwnersParams({ page, search, mode, walletId }: PoolOwnersFilter) {
  const params = new URLSearchParams({ search, page: String(page) });
  if (mode) params.set("mode", mode);
  if (mode !== "RANDOM" && walletId) params.set("walletId", walletId);
  return params;
}

const walletId = z.union([id, mercadoPagoSellerId, z.string().regex(/^pgb_[a-f0-9]{60}$/), wooviAccountId]);
const poolAccountIdentity = z.object({ id, name, walletId, active: z.boolean(), providerCode: walletProviderSchema.optional() });
const poolAccountChoice = poolAccountIdentity.extend({ receives: z.boolean().optional(), withdraws: z.boolean().optional() });
export const poolOperationMode = z.enum(["PIX", "WITHDRAWAL", "BOTH"]);
const poolAccount = poolAccountIdentity.extend({
  verifiedAt: z.iso.datetime({ offset: true }), webhookPath: webhookPath.nullable(), payoutConfigured: z.boolean().optional(),
  defaultRoutingEnabled: z.boolean().default(true), operationMode: poolOperationMode.default("BOTH"),
});
const poolMode = z.enum(["RANDOM", "FIXED", "RESTRICTED"]);
export const poolWithdrawalMode = z.enum(["FIXED", "RESTRICTED"]);
const owner = z.object({
  id, name: z.string(), email: z.email(), mode: poolMode,
  accountIds: z.array(id).max(100), version,
  /** Production only: set when Pix and withdrawals use their own wallets. */
  withdrawalMode: poolWithdrawalMode.nullish(),
  withdrawalAccountIds: z.array(id).max(100).optional(),
});

const list = z.object({ available: z.boolean(), pagination: adminPaginationSchema });
export const poolAccountsList = list.extend({
  registrationProviders: z.array(walletProviderSchema).max(walletProviderCodes.length).default(["ASAAS"]),
  items: z.array(poolAccount).max(8),
});
export const poolOwnersList = list.extend({ items: z.array(owner).max(8) });
export const poolEligibleList = z.object({ items: z.array(poolAccountChoice).max(100) });

export const asaasPoolDraft = z.strictObject({
  name, walletId: id, customerId: z.string().trim().regex(/^cus_[A-Za-z0-9]{1,60}$/), apiKey,
});
export const efiPoolDraft = z.strictObject({ name, walletId: id, provider: z.literal("EFI"), efi: efiCredentialsSchema });
export const interPoolDraft = z.strictObject({ name, walletId: id, provider: z.literal("INTER"), inter: interCredentialsSchema });
export const mercadoPagoPoolDraft = z.strictObject({
  name, walletId: mercadoPagoSellerId, provider: z.literal("MERCADO_PAGO"), mercadoPago: mercadoPagoCredentialsSchema,
});
export const pagBankPoolDraft = z.strictObject({
  name, provider: z.literal("PAGBANK"),
  pagBank: z.strictObject({
    accessToken: z.string().trim().regex(/^[A-Za-z0-9._~+/-]{16,510}={0,2}$/),
    proofOrderId: z.string().trim().regex(/^ORDE_[A-Fa-f0-9]{8}(?:-[A-Fa-f0-9]{4}){3}-[A-Fa-f0-9]{12}$/),
  }),
});
export const wooviPoolDraft = z.strictObject({ name, walletId: wooviAccountId, provider: z.literal("WOOVI"), woovi: wooviCredentialsSchema });
export const poolAccountInput = z.union([asaasPoolDraft, efiPoolDraft, interPoolDraft, mercadoPagoPoolDraft, pagBankPoolDraft, wooviPoolDraft]);
export const poolCreateInput = z.union([asaasPoolDraft.extend({ proof: integrationProofSchema }),
  efiPoolDraft.extend({ proof: integrationProofSchema }), interPoolDraft.extend({ proof: integrationProofSchema }),
  mercadoPagoPoolDraft.extend({ proof: integrationProofSchema }), pagBankPoolDraft.extend({ proof: integrationProofSchema }),
  wooviPoolDraft.extend({ proof: integrationProofSchema })]);

/** Provider of a validated draft. Asaas drafts carry no `provider` field in the backend contract. */
export function poolDraftProvider(draft: PoolAccountInput): WalletProviderCode {
  return "provider" in draft ? draft.provider : "ASAAS";
}
export const poolCreateResult = z.object({
  account: poolAccount,
  webhookToken: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
});
export const poolStatusInput = z.strictObject({ active: z.boolean() });
export const poolStatusProof = poolStatusInput.extend({ proof: integrationProofSchema });
const defaultRoutingConfig = z.strictObject({ defaultRoutingEnabled: z.boolean() });
const poolOperationConfig = z.strictObject({ operationMode: poolOperationMode });
export const poolRoutingConfigInput = z.union([defaultRoutingConfig, poolOperationConfig]);
export const poolRoutingConfigProof = z.union([
  defaultRoutingConfig.extend({ proof: integrationProofSchema }), poolOperationConfig.extend({ proof: integrationProofSchema }),
]);
const poolPolicy = z.strictObject({
  mode: poolMode, accountIds: z.array(id).max(100), version,
  /** Divides Pix and withdrawals between their own accounts; the Pix side must then be explicit too. */
  withdrawal: z.strictObject({ mode: z.enum(["FIXED", "RESTRICTED"]), accountIds: z.array(id).max(100) }).optional(),
});
function validAccounts(mode: PoolMode, accountIds: string[]) {
  if (mode === "RANDOM") return accountIds.length === 0;
  if (mode === "FIXED") return accountIds.length === 1;
  return accountIds.length >= 2 && new Set(accountIds.map((id) => id.toLowerCase())).size === accountIds.length;
}
function validPoolPolicy({ mode, accountIds, withdrawal }: z.infer<typeof poolPolicy>) {
  return validAccounts(mode, accountIds) && (!withdrawal || mode !== "RANDOM" && validAccounts(withdrawal.mode, withdrawal.accountIds));
}
export const poolPolicyInput = poolPolicy.refine(validPoolPolicy);
export const poolPolicyProof = poolPolicy.extend({ proof: integrationProofSchema }).refine(validPoolPolicy);
export const poolUpdated = z.object({ updated: z.literal(true) });
export const poolDeleteDraft = z.strictObject({
  reason: z.string().trim().min(1).max(600).regex(/^(?:[^\p{Cc}\p{Cf}]|[\r\n])*$/u),
});
export const poolDeleteProof = poolDeleteDraft.extend({ proof: integrationProofSchema });
export const poolDeleted = z.object({ deleted: z.literal(true) });
/** `null` removes the Mercado Pago webhook secret; the access token stays as it is. */
export const poolWebhookSecretInput = z.strictObject({ webhookSecret: mercadoPagoWebhookSecret.nullable() });
export const poolWebhookSecretProof = poolWebhookSecretInput.extend({ proof: integrationProofSchema });
export const poolWebhookSecretUpdated = poolUpdated.extend({ webhookSecretConfigured: z.boolean() });
const payoutCredential = z.string().trim().regex(/^[\x21-\x39\x3b-\x7e]{8,256}$/);
export const pagBankPayoutDraft = z.strictObject({
  apiKey: payoutCredential,
  secretKey: payoutCredential,
  proofReference: z.string().trim().regex(/^[A-Za-z0-9-]{1,64}$/),
  testPixKey: z.string().trim().toLowerCase().pipe(z.email().max(77)),
  payeeName: name.min(3),
  payeeDocument: z.string().trim().regex(/^\d{11}(?:\d{3})?$/),
});
export const poolPagBankPayoutInput = z.strictObject({ pagBankPayout: pagBankPayoutDraft });
export const poolPagBankPayoutProof = poolPagBankPayoutInput.extend({ proof: integrationProofSchema });
export type PagBankPayoutDraft = z.infer<typeof pagBankPayoutDraft>;

export type PoolAccount = z.infer<typeof poolAccount>;
export type PoolAccountChoice = z.infer<typeof poolAccountChoice>;
export type PoolOwner = z.infer<typeof owner>;
export type PoolMode = z.infer<typeof poolMode>;
export type PoolAccountInput = z.infer<typeof poolAccountInput>;
export type PoolCreateResult = z.infer<typeof poolCreateResult>;
export type PoolPolicyInput = z.infer<typeof poolPolicyInput>;
export type PoolWithdrawalMode = z.infer<typeof poolWithdrawalMode>;
/** Same shape in production; the live BFF renames `accountIds` to `poolIds`. */
export type LivePoolPolicyInput = PoolPolicyInput;
export type PoolOperationMode = z.infer<typeof poolOperationMode>;
export type PoolRoutingConfigInput = z.infer<typeof poolRoutingConfigInput>;

export const poolOperationLabels: Record<PoolOperationMode, string> = {
  PIX: "Pix",
  WITHDRAWAL: "Saque",
  BOTH: "Pix e saque",
};

export const poolModeLabels: Record<PoolMode, string> = {
  RANDOM: "Sorteio padrão",
  FIXED: "Conta fixa",
  RESTRICTED: "Sorteio restrito",
};

function post(body: object, timeoutMs?: number) {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), timeoutMs };
}

export const poolAccounts = {
  list: (page: number, signal: AbortSignal) =>
    requestPixGateway(`${api}?page=${page}`, poolAccountsList, poolAccountsUnavailable, { signal }),
  owners: (filter: PoolOwnersFilter, signal: AbortSignal) =>
    requestPixGateway(`${api}/owners?${poolOwnersParams(filter)}`, poolOwnersList, poolOwnersUnavailable, { signal }),
  deleteOptions: (id: string, reason: string) =>
    requestPixGateway(`${api}/${id}/delete/options`, passkeyOptionsSchema, "Não foi possível preparar a exclusão.", post({ reason })),
  delete: (id: string, reason: string, proof: IntegrationProof) =>
    requestPixGateway(`${api}/${id}/delete`, poolDeleted, "Não foi possível excluir a carteira.", post({ reason, proof })),
  eligible: (signal: AbortSignal) =>
    requestPixGateway(`${api}/eligible`, poolEligibleList, poolAccountsUnavailable, { signal }),
  registrationOptions: (data: PoolAccountInput) =>
    requestPixGateway(`${api}/options`, passkeyOptionsSchema, poolOptionsUnavailable, post(data)),
  register: (data: PoolAccountInput, proof: IntegrationProof) =>
    requestPixGateway(api, poolCreateResult, poolWriteUnavailable, post({ ...data, proof }, 40_000)),
  statusOptions: (id: string, active: boolean) =>
    requestPixGateway(`${api}/${id}/status/options`, passkeyOptionsSchema, poolOptionsUnavailable, post({ active })),
  setStatus: (id: string, active: boolean, proof: IntegrationProof) =>
    requestPixGateway(`${api}/${id}/status`, poolUpdated, poolWriteUnavailable, post({ active, proof })),
  routingConfigOptions: (id: string, data: PoolRoutingConfigInput) =>
    requestPixGateway(`${api}/${id}/routing-config/options`, passkeyOptionsSchema, poolOptionsUnavailable, post(data)),
  setRoutingConfig: (id: string, data: PoolRoutingConfigInput, proof: IntegrationProof) =>
    requestPixGateway(`${api}/${id}/routing-config`, poolUpdated, poolWriteUnavailable, post({ ...data, proof })),
  webhookSecretOptions: (id: string, webhookSecret: string | null) =>
    requestPixGateway(`${api}/${id}/webhook-secret/options`, passkeyOptionsSchema, poolOptionsUnavailable, post({ webhookSecret })),
  setWebhookSecret: (id: string, webhookSecret: string | null, proof: IntegrationProof) =>
    requestPixGateway(`${api}/${id}/webhook-secret`, poolWebhookSecretUpdated, poolWriteUnavailable, post({ webhookSecret, proof })),
  pagBankPayoutOptions: (id: string, pagBankPayout: PagBankPayoutDraft) =>
    requestPixGateway(`${api}/${id}/pagbank-payout/options`, passkeyOptionsSchema, poolOptionsUnavailable, post({ pagBankPayout })),
  setPagBankPayout: (id: string, pagBankPayout: PagBankPayoutDraft, proof: IntegrationProof) =>
    requestPixGateway(`${api}/${id}/pagbank-payout`, poolUpdated, poolWriteUnavailable, post({ pagBankPayout, proof }, 22_000)),
  policyOptions: (ownerId: string, data: PoolPolicyInput) =>
    requestPixGateway(`${api}/owners/${ownerId}/options`, passkeyOptionsSchema, poolOptionsUnavailable, post(data)),
  setPolicy: (ownerId: string, data: PoolPolicyInput, proof: IntegrationProof) =>
    requestPixGateway(`${api}/owners/${ownerId}`, poolUpdated, poolWriteUnavailable, post({ ...data, proof })),
};
