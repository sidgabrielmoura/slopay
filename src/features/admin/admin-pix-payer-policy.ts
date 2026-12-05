import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { requestPixGateway } from "@/lib/pix-gateway-client";

export const pixPayerPolicyPath = "/admin/preferences/accounts/pix-payer";
export const pixPayerPolicyUnavailable = "Não foi possível consultar ou salvar a verificação de CPF.";
export const pixPayerPolicyScope = z.strictObject({ companyId: z.uuid().optional() });
const version = z.int().min(0).max(2_147_483_647);
export const pixPayerPolicyView = z.object({
  environment: z.enum(["sandbox", "live"]), globalRequired: z.boolean(), exempt: z.boolean(),
  required: z.boolean(), globalVersion: version, version,
});
export const pixPayerPolicyDraft = pixPayerPolicyScope.extend({
  value: z.boolean(), globalVersion: version.max(2_147_483_646), version: version.max(2_147_483_646),
});
export const pixPayerPolicyProof = pixPayerPolicyDraft.extend({ proof: integrationProofSchema });
export const pixPayerPolicySaved = z.object({ saved: z.literal(true) });
export type PixPayerPolicyView = z.infer<typeof pixPayerPolicyView>;
export type PixPayerPolicyDraft = z.infer<typeof pixPayerPolicyDraft>;

const path = "/api" + pixPayerPolicyPath;
const json = (body: object) => ({
  body: JSON.stringify(body), method: "POST", headers: { "Content-Type": "application/json" },
});

export const adminPixPayerPolicy = {
  read: (companyId: string | undefined, signal: AbortSignal) =>
    requestPixGateway(path + (companyId ? "?" + new URLSearchParams({ companyId }) : ""),
      pixPayerPolicyView, pixPayerPolicyUnavailable, { signal }),
  options: (draft: PixPayerPolicyDraft) =>
    requestPixGateway(path + "/options", passkeyOptionsSchema, pixPayerPolicyUnavailable, json(draft)),
  save: (draft: PixPayerPolicyDraft, proof: IntegrationProof) =>
    requestPixGateway(path, pixPayerPolicySaved, pixPayerPolicyUnavailable, json({ ...draft, proof })),
};
