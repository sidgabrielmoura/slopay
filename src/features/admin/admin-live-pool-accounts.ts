import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import {
  providersWithWithdrawalValidation, providerWebhookPathSchema, walletProviderCodes, walletProviderSchema,
} from "@/lib/payment-providers";
import { approvalRulesParams, approvalRulesQuery, ruleStatusFilter, type ApprovalRulesQuery } from "./admin-approval-rules";
import { adminPaginationSchema } from "./admin-pending";
import { efiCredentialsSchema } from "./admin-efi-credentials";
import { interCredentialsSchema } from "./admin-inter-credentials";
import { mercadoPagoLiveCredentialsSchema, mercadoPagoSellerId } from "./admin-mercado-pago-credentials";
import { wooviAccountId, wooviCredentialsSchema } from "./admin-woovi-credentials";
import {
  pagBankPoolDraft, poolEligibleList, poolOwnersList, poolOwnersParams, poolUpdated, type LivePoolPolicyInput, type PoolOwnersFilter,
} from "./admin-pool-accounts";

const endpoint = "/api/admin/live-pool-accounts";
const account = z.object({ id: z.uuid(), name: z.string(), walletId: z.union([z.uuid(), mercadoPagoSellerId, wooviAccountId]),
  providerCode: walletProviderSchema.default("ASAAS"), verifiedAt: z.iso.datetime({ offset: true }),
  mercadoPagoPublicKey: z.string().max(512).nullish() });
const confirmation = z.string().max(1024).regex(/^[\w-]+\.[\w-]+\.[\w-]+$/);
const walletIdentity = {
  name: z.string().trim().min(1).max(100).regex(/^[^\p{Cc}\p{Cf}]+$/u),
  walletId: z.uuid(),
};
const asaasCredential = z.strictObject({
  provider: z.literal("ASAAS").optional(),
  apiKey: z.string().trim().regex(/^\$aact_prod_[!-~]{10,500}$/),
});
const efiCredential = z.strictObject({
  provider: z.literal("EFI"),
  efi: efiCredentialsSchema,
});
const interCredential = z.strictObject({
  provider: z.literal("INTER"),
  inter: interCredentialsSchema,
});
const mercadoPagoCredential = z.strictObject({
  provider: z.literal("MERCADO_PAGO"),
  mercadoPago: mercadoPagoLiveCredentialsSchema,
});
const wooviCredential = z.strictObject({
  provider: z.literal("WOOVI"),
  woovi: wooviCredentialsSchema,
});
const pagBankCredential = z.strictObject({
  provider: z.literal("PAGBANK"),
  pagBank: pagBankPoolDraft.shape.pagBank.pick({ accessToken: true }),
});
const asaasWalletDraft = asaasCredential.extend(walletIdentity);
const efiWalletDraft = efiCredential.extend(walletIdentity);
const interWalletDraft = interCredential.extend(walletIdentity);
const mercadoPagoWalletDraft = mercadoPagoCredential.extend({ ...walletIdentity, walletId: mercadoPagoSellerId });
const wooviWalletDraft = wooviCredential.extend({ ...walletIdentity, walletId: wooviAccountId });
const pagBankWalletDraft = pagBankCredential.extend({ ...walletIdentity,
  walletId: z.string().startsWith("ORDE_").refine(value => walletIdentity.walletId.safeParse(value.slice(5)).success),
});
export const livePoolDraftSchema = z.union([asaasWalletDraft, efiWalletDraft, interWalletDraft, mercadoPagoWalletDraft, wooviWalletDraft, pagBankWalletDraft]);
export const livePoolConfirmationSchema = passkeyOptionsSchema.extend({ confirmation });
export const livePoolKeyDraft = z.union([asaasCredential, efiCredential, interCredential, mercadoPagoCredential, wooviCredential, pagBankCredential]);
const confirmationFields = { confirmation, proof: integrationProofSchema };
export const livePoolKeyProof = z.union([asaasCredential.extend(confirmationFields), efiCredential.extend(confirmationFields),
  interCredential.extend(confirmationFields), mercadoPagoCredential.extend(confirmationFields), wooviCredential.extend(confirmationFields),
  pagBankCredential.extend(confirmationFields)]);
export const liveWalletCloseDraft = z.strictObject({
  reason: z.string().trim().min(1).max(600).regex(/^(?:[^\p{Cc}\p{Cf}]|[\r\n])*$/u),
});
export const liveWalletCloseProof = liveWalletCloseDraft.extend({ proof: integrationProofSchema });
export const liveWalletClosed = z.object({ closed: z.literal(true) });
export const liveWalletDeleted = z.object({ deleted: z.literal(true) });
export const livePoolRegisterSchema = z.union([asaasWalletDraft.extend(confirmationFields), efiWalletDraft.extend(confirmationFields),
  interWalletDraft.extend(confirmationFields), mercadoPagoWalletDraft.extend(confirmationFields), wooviWalletDraft.extend(confirmationFields),
  pagBankWalletDraft.extend(confirmationFields)]);
export const livePoolCreatedSchema = z.object({ account });
export const livePoolListSchema = z.object({ available: z.boolean(), canRotate: z.boolean().default(false),
  items: z.array(account.extend({ receives: z.boolean().default(false), withdraws: z.boolean().default(false) })).max(8),
  pagination: adminPaginationSchema,
});
const balanceInCents = z.string().regex(/^-?\d+$/);
export const liveWalletPositionsQuery = approvalRulesQuery;
export const liveWalletPositionsSchema = z.object({
  available: z.boolean().default(false),
  canRotate: z.boolean().default(false),
  registrationProviders: z.array(walletProviderSchema).max(walletProviderCodes.length).default(["ASAAS"]),
  pagination: adminPaginationSchema,
  items: z.array(account.extend({
    verifiedAt: account.shape.verifiedAt.optional(),
    closedAt: z.iso.datetime({ offset: true }).nullish(),
    receives: z.boolean().default(false), withdraws: z.boolean().default(false),
    pagBankReceivingSupported: z.boolean().optional(),
    defaultRoutingEnabled: z.boolean().optional(), paused: z.boolean().optional(),
    withdrawalStatus: ruleStatusFilter.exclude(["ALL"]).optional(),
    bookedCents: balanceInCents, reservedCents: balanceInCents, providerCents: balanceInCents.nullable(),
    platformRevenueCents: balanceInCents.default("0"),
    providerCostCents: balanceInCents.default("0"),
    differenceCents: balanceInCents.nullable(), checkedAt: z.iso.datetime({ offset: true }).nullable(),
  })).max(8),
});
export type LiveWalletPosition = z.infer<typeof liveWalletPositionsSchema>["items"][number];
export const livePoolUnavailable = "Cadastro de carteiras de produção indisponível.";
export type LivePoolDraft = z.infer<typeof livePoolDraftSchema>;
export type LivePoolCredential = z.infer<typeof livePoolKeyDraft>;

function post(body: object, timeoutMs?: number) {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), timeoutMs };
}

export const livePoolAccounts = {
  options: (draft: LivePoolDraft) =>
    requestPixGateway(endpoint + "/options", livePoolConfirmationSchema, livePoolUnavailable, post(draft)),
  register: (draft: LivePoolDraft, confirmation: string, proof: IntegrationProof) =>
    requestPixGateway(endpoint, livePoolCreatedSchema, livePoolUnavailable, post({ ...draft, confirmation, proof }, 40_000)),
  rotationOptions: (id: string, credential: LivePoolCredential) =>
    requestPixGateway(endpoint + '/' + id + '/key/options', livePoolConfirmationSchema, livePoolUnavailable, post(credential)),
  rotate: (id: string, credential: LivePoolCredential, confirmation: string, proof: IntegrationProof) =>
    requestPixGateway(endpoint + '/' + id + '/key', poolUpdated, livePoolUnavailable, post({ ...credential, confirmation, proof }, 40_000)),
};

export const walletControlsSchema = z.object({
  receives: z.boolean(), withdraws: z.boolean(), feeLimit: z.int().nonnegative().nullable(),
  eventsConfigured: z.boolean(), validationConfigured: z.boolean(),
  providerCode: walletProviderSchema.default("ASAAS"),
  eventsPath: providerWebhookPathSchema("live"),
  validationPath: providerWebhookPathSchema("live", {
    providers: providersWithWithdrawalValidation, suffix: "\\/withdrawal-authorization",
  }).nullable(),
  eventsUrl: z.url({ protocol: /^https$/ }).nullish(),
  efiReceiptFixedFeeCents: z.int().nonnegative().nullish(),
  efiReceiptFeeBps: z.int().nonnegative().nullish(),
  // Neutral contract fees (EFI and INTER); older backends only send efiReceipt*.
  contractReceiptFixedFeeCents: z.int().nonnegative().nullish(),
  contractReceiptFeeBps: z.int().nonnegative().nullish(),
  // Woovi only: bounds of the contract receipt fee.
  contractReceiptMinFeeCents: z.int().nonnegative().nullish(),
  contractReceiptMaxFeeCents: z.int().nonnegative().nullish(),
  wooviWebhookConfigured: z.boolean().optional(),
  withdrawalsSupported: z.boolean().optional(),
  mercadoPagoSignatureConfirmed: z.boolean().optional(),
  mercadoPagoPublicKey: z.string().max(512).nullish(),
  credentialVersion: z.int().positive().optional(),
});
const callbackToken = z.string().regex(/^(?!\$aact_)[!-~]{32,255}$/).optional();
export const liveWalletControlDraft = z.strictObject({
  poolId: z.uuidv4(), receives: z.boolean(), withdraws: z.boolean(), feeLimit: z.int().min(0).max(100000).optional(),
  eventsToken: callbackToken, validationToken: callbackToken,
  efiReceiptFixedFeeCents: z.int().min(0).max(100000).optional(),
  efiReceiptFeeBps: z.int().min(0).max(9999).optional(),
  contractReceiptFixedFeeCents: z.int().min(0).max(100000).optional(),
  contractReceiptFeeBps: z.int().min(0).max(9999).optional(),
  contractReceiptMinFeeCents: z.int().min(0).max(100000).optional(),
  contractReceiptMaxFeeCents: z.int().min(0).max(100000).optional(),
  mercadoPagoSignatureConfirmed: z.boolean().optional(),
  mercadoPagoWebhookConfirmed: z.boolean().optional(),
  mercadoPagoCredentialVersion: z.int().positive().optional(),
});
export const liveWalletControlProof = liveWalletControlDraft.extend({ confirmation, proof: integrationProofSchema });
export const liveWalletRoutingSettings = z.strictObject({
  poolId: z.uuidv4(), setting: z.enum(["DEFAULT_ROUTING", "PAUSED"]), enabled: z.boolean(),
});
export const liveWalletRoutingSettingsProof = liveWalletRoutingSettings.extend({ confirmation, proof: integrationProofSchema });
export type LiveWalletRoutingSettings = z.infer<typeof liveWalletRoutingSettings>;
const liveRoutingFields = z.strictObject({
  merchantId: z.uuidv4(), mode: z.enum(["RANDOM", "FIXED", "RESTRICTED"]),
  poolIds: z.array(z.uuidv4()).max(100), version: z.int().min(0).max(2_000_000_000),
  withdrawal: z.strictObject({ mode: z.enum(["FIXED", "RESTRICTED"]), poolIds: z.array(z.uuidv4()).min(1).max(100) }).optional(),
});
/** Divided routing names the Pix and withdrawal wallets explicitly: no random draw on either side. */
function explicitDivision({ mode, withdrawal }: z.infer<typeof liveRoutingFields>) {
  if (!withdrawal) return true;
  const ids = withdrawal.poolIds;
  return mode !== "RANDOM" && (withdrawal.mode === "FIXED" ? ids.length === 1
    : ids.length >= 2 && new Set(ids.map(id => id.toLowerCase())).size === ids.length);
}
export const liveRoutingDraft = liveRoutingFields.refine(explicitDivision);
export const liveRoutingProof = liveRoutingFields.extend({ confirmation, proof: integrationProofSchema }).refine(explicitDivision);
export type LiveWalletControlDraft = z.infer<typeof liveWalletControlDraft>;

export const liveWalletPositions = {
  list: (query: ApprovalRulesQuery, signal: AbortSignal) =>
    requestPixGateway(endpoint + "/positions?" + approvalRulesParams(query),
      liveWalletPositionsSchema, "Não foi possível consultar as carteiras.", { signal }),
  refresh: (id: string) =>
    requestPixGateway(endpoint + "/positions/" + id + "/refresh", poolUpdated, "Não foi possível consultar o saldo do provedor.", post({})),
  closeOptions: (id: string, reason: string) =>
    requestPixGateway(endpoint + `/${id}/close/options`, passkeyOptionsSchema, "Não foi possível preparar o encerramento.", post({ reason })),
  close: (id: string, reason: string, proof: IntegrationProof) =>
    requestPixGateway(endpoint + `/${id}/close`, liveWalletClosed, "Não foi possível confirmar o encerramento.", post({ reason, proof }, 18_000)),
  deleteOptions: (id: string, reason: string) =>
    requestPixGateway(endpoint + `/${id}/delete/options`, passkeyOptionsSchema, "Não foi possível preparar a exclusão.", post({ reason })),
  delete: (id: string, reason: string, proof: IntegrationProof) =>
    requestPixGateway(endpoint + `/${id}/delete`, liveWalletDeleted, "Não foi possível excluir a carteira.", post({ reason, proof })),
};

const liveOptions = (section: "controls" | "routing" | "wallet-routing", draft: object) =>
  requestPixGateway(endpoint + "/" + section + "/options", livePoolConfirmationSchema, livePoolUnavailable, post(draft));

const liveApply = (section: "controls" | "routing" | "wallet-routing", draft: object, confirmation: string, proof: IntegrationProof) =>
  requestPixGateway(endpoint + "/" + section, poolUpdated, livePoolUnavailable,
    post({ ...draft, confirmation, proof }, section === "controls" ? 45_000 : undefined));

function routingInput(merchantId: string, draft: LivePoolPolicyInput) {
  return { merchantId, mode: draft.mode, poolIds: draft.accountIds, version: draft.version,
    ...(draft.withdrawal && { withdrawal: { mode: draft.withdrawal.mode, poolIds: draft.withdrawal.accountIds } }) };
}

export const livePoolControls = {
  wallet: (id: string, signal: AbortSignal) =>
    requestPixGateway(endpoint + "/controls/" + id, walletControlsSchema, livePoolUnavailable, { signal }),
  options: (draft: LiveWalletControlDraft) => liveOptions("controls", draft),
  apply: (draft: LiveWalletControlDraft, confirmation: string, proof: IntegrationProof) =>
    liveApply("controls", draft, confirmation, proof),
  settingsOptions: (draft: LiveWalletRoutingSettings) => liveOptions("wallet-routing", draft),
  settingsApply: (draft: LiveWalletRoutingSettings, confirmation: string, proof: IntegrationProof) =>
    liveApply("wallet-routing", draft, confirmation, proof),
  owners: (filter: PoolOwnersFilter, signal: AbortSignal) =>
    requestPixGateway(endpoint + "/owners?" + poolOwnersParams(filter), poolOwnersList, livePoolUnavailable, { signal }),
  eligible: (signal: AbortSignal) =>
    requestPixGateway(endpoint + "/eligible", poolEligibleList, livePoolUnavailable, { signal }),
  routingOptions: (id: string, draft: LivePoolPolicyInput) => liveOptions("routing", routingInput(id, draft)),
  routingApply: (id: string, draft: LivePoolPolicyInput, confirmation: string, proof: IntegrationProof) =>
    liveApply("routing", routingInput(id, draft), confirmation, proof),
};
