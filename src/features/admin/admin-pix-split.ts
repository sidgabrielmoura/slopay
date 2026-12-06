import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { requestPixGateway } from "@/lib/pix-gateway-client";

export const adminPixSplitPath = "/admin/preferences/accounts/pix-split";
export const splitSettingsUnavailable = "Não foi possível consultar ou salvar a configuração do split Pix.";
const version = z.int().min(0).max(2_147_483_647);
const maxRecipients = z.int().min(1).max(10);
const maxAmountInCents = z.int().min(500).max(2_147_483_647);

export const splitSettingsScope = z.strictObject({
  scope: z.enum(["PLATFORM", "COMPANY", "WALLET"]),
  targetId: z.uuid().optional(),
});
export const splitSettingsDraft = splitSettingsScope.extend({
  version: version.max(2_147_483_646),
  globalVersion: version.optional(),
  enabled: z.boolean().nullable(),
  maxRecipients: maxRecipients.nullable().optional(),
  maxAmountInCents: maxAmountInCents.nullable().optional(),
}).refine(draft => draft.enabled !== null || (draft.scope === "COMPANY" && draft.maxRecipients === null && draft.maxAmountInCents === null));
export const splitSettingsSave = splitSettingsDraft.safeExtend({ proof: integrationProofSchema });
export const splitSettingsView = z.object({
  scope: splitSettingsScope.shape.scope,
  enabled: z.boolean().nullable(),
  version,
  maxRecipients: maxRecipients.nullable(),
  maxAmountInCents: maxAmountInCents.nullable(),
  eligible: z.boolean(),
  effectiveEnabled: z.boolean(),
  platform: z.object({ enabled: z.boolean(), version, maxRecipients, maxAmountInCents }),
});
export const splitSettingsSaved = z.object({ saved: z.literal(true) });

export type SplitSettingsDraft = z.infer<typeof splitSettingsDraft>;
export type SplitSettingsView = z.infer<typeof splitSettingsView>;

const api = "/api" + adminPixSplitPath;
const json = (body: object) => ({ body: JSON.stringify(body), method: "POST", headers: { "Content-Type": "application/json" } });
export const adminPixSplit = {
  readWallet: (walletId: string, signal: AbortSignal) =>
    requestPixGateway(api + "?" + new URLSearchParams({ scope: "WALLET", targetId: walletId }),
      splitSettingsView, splitSettingsUnavailable, { signal }),
  read: (companyId: string | undefined, signal: AbortSignal) => {
    const query = companyId ? { scope: "COMPANY", targetId: companyId } : { scope: "PLATFORM" };
    return requestPixGateway(api + "?" + new URLSearchParams(query as Record<string, string>), splitSettingsView, splitSettingsUnavailable, { signal });
  },
  options: (draft: SplitSettingsDraft) =>
    requestPixGateway(api + "/options", passkeyOptionsSchema, splitSettingsUnavailable, json(draft)),
  save: (draft: SplitSettingsDraft, proof: IntegrationProof) =>
    requestPixGateway(api, splitSettingsSaved, splitSettingsUnavailable, json({ ...draft, proof })),
};
