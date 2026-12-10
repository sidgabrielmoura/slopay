import type { NextRequest } from "next/server";
import { z } from "zod";
import { developmentFeaturesEnabled } from "@/config/development";
import {
  poolAccountInput, poolAccountsList, poolAccountsQuery, poolAccountsUnavailable, poolCreateInput, poolCreateResult,
  poolEligibleList, poolOptionsUnavailable, poolOwnersList, poolOwnersQuery, poolOwnersUnavailable, poolPolicyInput,
  poolPolicyProof, poolStatusInput, poolStatusProof, poolUpdated, poolWebhookSecretInput, poolWebhookSecretProof,
  poolWebhookSecretUpdated, poolWriteUnavailable,
  poolPagBankPayoutInput, poolPagBankPayoutProof,
  poolRoutingConfigInput, poolRoutingConfigProof, poolDeleteDraft, poolDeleteProof, poolDeleted,
} from "@/features/admin/admin-pool-accounts";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { poolCredentialBodyMaxBytes } from "@/features/admin/admin-inter-credentials";
import { forwardIntegrationRequest, integrationResponse, providerVerificationUnavailable, walletCredentialStorageUnavailable } from "@/lib/server/integration-request";

type Context = { params: Promise<{ operation?: string[] }> };
const base = "/admin/pool-accounts";

const reads = {
  "": { query: poolAccountsQuery, output: poolAccountsList, unavailable: poolAccountsUnavailable },
  owners: { query: poolOwnersQuery, output: poolOwnersList, unavailable: poolOwnersUnavailable },
  eligible: { query: z.strictObject({}), output: poolEligibleList, unavailable: poolAccountsUnavailable },
};

export async function GET(request: NextRequest, context: Context) {
  const { operation = [] } = await context.params;
  const name = operation.join("/") as keyof typeof reads;
  if (!Object.hasOwn(reads, name)) return integrationResponse({ message: "Consulta não encontrada." }, 404);
  const { query, ...config } = reads[name];
  const params = request.nextUrl.searchParams;
  const input = query.safeParse(Object.fromEntries(params));
  if (!input.success || Array.from(params.keys()).some((key) => params.getAll(key).length !== 1)) {
    return integrationResponse({ message: "Confira os filtros da consulta." }, 400);
  }
  const searchParams = new URLSearchParams(Object.entries(input.data).map(([key, value]) => [key, String(value)]));
  return forwardIntegrationRequest(request, { ...config, path: name ? `${base}/${name}` : base, searchParams });
}

export async function POST(request: NextRequest, context: Context) {
  if (!developmentFeaturesEnabled()) {
    return integrationResponse({ message: "Gestão de contas bolsão indisponível neste ambiente." }, 404);
  }
  const { operation = [] } = await context.params;
  const [first, second, third] = operation;
  if (operation.length === 0) {
    return forwardIntegrationRequest(request, {
      path: base, input: poolCreateInput, inputMaxBytes: poolCredentialBodyMaxBytes, output: poolCreateResult, unavailable: poolWriteUnavailable, timeoutMs: 35_000,
      unavailableError: [walletCredentialStorageUnavailable, providerVerificationUnavailable.efi, providerVerificationUnavailable.inter,
        providerVerificationUnavailable.mercadoPago, providerVerificationUnavailable.pagBank,
        providerVerificationUnavailable.woovi],
    });
  }
  if (operation.length === 1 && first === "options") {
    return forwardIntegrationRequest(request, {
      path: `${base}/options`, input: poolAccountInput, inputMaxBytes: poolCredentialBodyMaxBytes, output: passkeyOptionsSchema,
      unavailable: poolOptionsUnavailable, unavailableError: walletCredentialStorageUnavailable,
    });
  }
  if (operation.length === 2 || (operation.length === 3 && third === "options")) {
    const options = operation.length === 3;
    const output = options ? passkeyOptionsSchema : poolUpdated;
    const unavailable = options ? poolOptionsUnavailable : poolWriteUnavailable;
    const suffix = options ? "/options" : "";
    if (first === "owners" && z.uuid().safeParse(second).success) {
      return forwardIntegrationRequest(request, {
        path: `${base}/owners/${second.toLowerCase()}${suffix}`,
        input: options ? poolPolicyInput : poolPolicyProof, output, unavailable,
      });
    }
    if (second === "webhook-secret" && z.uuid().safeParse(first).success) {
      return forwardIntegrationRequest(request, {
        path: `${base}/${first.toLowerCase()}/webhook-secret${suffix}`,
        input: options ? poolWebhookSecretInput : poolWebhookSecretProof,
        output: options ? passkeyOptionsSchema : poolWebhookSecretUpdated, unavailable,
      });
    }
    if (second === "pagbank-payout" && z.uuid().safeParse(first).success) {
      return forwardIntegrationRequest(request, {
        path: `${base}/${first.toLowerCase()}/pagbank-payout${suffix}`,
        input: options ? poolPagBankPayoutInput : poolPagBankPayoutProof, output, unavailable, timeoutMs: 18_000,
        unavailableError: [
          { code: "PAGBANK_PAYOUT_WEBHOOK_UNAVAILABLE", message: "Configure uma origem HTTPS pública para o webhook do PagBank Sandbox." },
          { code: "PAGBANK_PAYOUT_VERIFICATION_UNAVAILABLE", message: "Não foi possível consultar a API de saques do PagBank Sandbox." },
        ],
      });
    }
    if (second === "status" && z.uuid().safeParse(first).success) {
      return forwardIntegrationRequest(request, {
        path: `${base}/${first.toLowerCase()}/status${suffix}`,
        input: options ? poolStatusInput : poolStatusProof, output, unavailable,
      });
    }
    if (second === "delete" && z.uuid().safeParse(first).success) {
      return forwardIntegrationRequest(request, {
        path: `${base}/${first.toLowerCase()}/delete${suffix}`,
        input: options ? poolDeleteDraft : poolDeleteProof, output: options ? passkeyOptionsSchema : poolDeleted,
        unavailable: options ? poolOptionsUnavailable : "Não foi possível excluir a carteira.",
      });
    }
    if (second === "routing-config" && z.uuid().safeParse(first).success) {
      return forwardIntegrationRequest(request, {
        path: `${base}/${first.toLowerCase()}/routing-config${suffix}`,
        input: options ? poolRoutingConfigInput : poolRoutingConfigProof, output, unavailable,
      });
    }
  }
  return integrationResponse({ message: "Operação não encontrada." }, 404);
}
