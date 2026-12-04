import { z } from "zod";
import { integrationProofSchema, type IntegrationProof } from "@/features/integrations/integration-proof";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { livePoolConfirmationSchema } from "./admin-live-pool-accounts";
import { paymentProviderCode } from "./admin-movement-filters";
import { adminPaginationSchema } from "./admin-pending";
import { poolPage } from "./admin-pool-accounts";

export const providerPageQuery = z.strictObject({ page: poolPage.default(1) });
export const providerDraftSchema = z.strictObject({
  code: paymentProviderCode.refine(code => code !== "ALL"),
  name: z.string().trim().min(1).max(100).regex(/^[^\p{Cc}\p{Cf}]+$/u),
});
export const providerRegistration = providerDraftSchema.extend({
  confirmation: livePoolConfirmationSchema.shape.confirmation,
  proof: integrationProofSchema,
});
export const providerRecord = providerDraftSchema.extend({
  integrated: z.boolean(),
  supportedInEnvironment: z.boolean().optional(),
  registrationOnly: z.boolean().optional(),
  receivingOnly: z.boolean().optional(),
  // Older backends omit it; see providerIntegrationStatus.
  supportedEnvironments: z.array(z.enum(["SANDBOX", "LIVE"])).max(2).optional(),
});
export type ProviderRecord = z.infer<typeof providerRecord>;

/** Label of a provider in the catalog, naming the only environment where it works when it is not this one. */
export function providerIntegrationStatus(provider: ProviderRecord): { label: string; available: boolean; hint?: string } {
  if (!provider.integrated) return { label: "Aguardando integração", available: false };
  if (provider.registrationOnly) return {
    label: "Cadastro em produção", available: false,
    hint: "Carteiras reais podem ser cadastradas. A ativação das operações Pix será disponibilizada na próxima etapa.",
  };
  if (provider.receivingOnly) return { label: "Recebimento Pix", available: true, hint: "Habilite os recebimentos na configuração da carteira de produção." };
  if (provider.supportedInEnvironment !== false) return { label: "Integrado", available: true };
  // Older backends omit the environments; Mercado Pago only exists in the sandbox.
  const sandboxOnly = provider.supportedEnvironments ? !provider.supportedEnvironments.includes("LIVE") : provider.code === "MERCADO_PAGO";
  if (sandboxOnly) return {
    label: "Integrado no sandbox", available: false,
    hint: "Disponível só no ambiente de desenvolvimento. Cadastro de carteiras reais ainda não é suportado.",
  };
  return { label: "Integrado em produção", available: false };
}
export const providerReport = z.object({ pagination: adminPaginationSchema, items: z.array(providerRecord).max(8) });
export const providerUnavailable = "Não foi possível consultar ou cadastrar o provedor.";
export type ProviderDraft = z.infer<typeof providerDraftSchema>;

const endpoint = "/api/admin/payment-providers";
const post = (body: object) => ({
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});
export const adminPaymentProviders = {
  list: (page: number, signal: AbortSignal) => requestPixGateway(endpoint + "?page=" + page, providerReport, providerUnavailable, { signal }),
  options: (draft: ProviderDraft) => requestPixGateway(endpoint + "/options", livePoolConfirmationSchema, providerUnavailable, post(draft)),
  register: (draft: ProviderDraft, confirmation: string, proof: IntegrationProof) =>
    requestPixGateway(endpoint, providerRecord, providerUnavailable, post({ ...draft, confirmation, proof })),
};
