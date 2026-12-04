import type { NextRequest } from "next/server";
import { z } from "zod";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { poolCredentialBodyMaxBytes } from "@/features/admin/admin-inter-credentials";
import {
  livePoolConfirmationSchema, livePoolKeyDraft, livePoolKeyProof, liveRoutingDraft, liveRoutingProof, liveWalletCloseDraft, liveWalletCloseProof, liveWalletClosed, liveWalletControlDraft, liveWalletControlProof, liveWalletDeleted, liveWalletPositionsQuery, liveWalletPositionsSchema,
  liveWalletRoutingSettings, liveWalletRoutingSettingsProof, walletControlsSchema,
} from "@/features/admin/admin-live-pool-accounts";
import { poolEligibleList, poolOwnersList, poolOwnersQuery, poolUpdated } from "@/features/admin/admin-pool-accounts";
import { forwardIntegrationRequest, integrationResponse, providerVerificationUnavailable, walletCredentialStorageUnavailable } from "@/lib/server/integration-request";

type Context = { params: Promise<{ operation: string[] }> };
const base = "/admin/live-pool-accounts";
const unavailable = "A configuração das contas bolsão está temporariamente indisponível.";

export async function GET(request: NextRequest, context: Context) {
  const { operation } = await context.params;
  const [section, id] = operation;
  if (operation.length === 1 && (section === "owners" || section === "positions")) {
    const params = request.nextUrl.searchParams;
    if (Array.from(params.keys()).some(key => params.getAll(key).length !== 1))
      return integrationResponse({ message: "Confira os filtros da consulta." }, 400);
    const filters = Object.fromEntries(params);
    if (section === "positions") {
      const query = liveWalletPositionsQuery.safeParse(filters);
      if (!query.success) return integrationResponse({ message: "Confira os filtros da consulta." }, 400);
      const { search, page, status } = query.data;
      const searchParams = new URLSearchParams({ search, page: String(page) });
      if (status !== "ALL") searchParams.set("status", status);
      return forwardIntegrationRequest(request, { path: `${base}/positions`, searchParams, output: liveWalletPositionsSchema, unavailable });
    }
    const query = poolOwnersQuery.safeParse(filters);
    if (!query.success) return integrationResponse({ message: "Confira os filtros da consulta." }, 400);
    return forwardIntegrationRequest(request, { path: `${base}/owners`,
      searchParams: new URLSearchParams({ search: query.data.search, page: String(query.data.page) }), output: poolOwnersList, unavailable });
  }
  if (operation.length === 1 && section === "eligible")
    return forwardIntegrationRequest(request, { path: "/admin/live-pool-accounts/eligible", output: poolEligibleList, unavailable });
  if (operation.length === 2 && section === "controls" && z.uuidv4().safeParse(id).success)
    return forwardIntegrationRequest(request, { path: `${base}/controls/${id.toLowerCase()}`, output: walletControlsSchema, unavailable });
  return integrationResponse({ message: "Consulta não encontrada." }, 404);
}

export async function POST(request: NextRequest, context: Context) {
  const { operation } = await context.params;
  const [section, action] = operation;
  if (operation.length === 3 && section === "positions" && operation[2] === "refresh" && z.uuidv4().safeParse(action).success)
    return forwardIntegrationRequest(request, { path: `${base}/positions/${action.toLowerCase()}/refresh`, input: z.strictObject({}), output: poolUpdated, unavailable });
  const rotationOptions = operation.length === 3 && operation[2] === "options";
  if ((action === "close" || action === "delete") && z.uuidv4().safeParse(section).success && (operation.length === 2 || rotationOptions))
    return forwardIntegrationRequest(request, {
      path: `${base}/${section.toLowerCase()}/${action}${rotationOptions ? "/options" : ""}`,
      input: rotationOptions ? liveWalletCloseDraft : liveWalletCloseProof,
      output: rotationOptions ? passkeyOptionsSchema : action === "close" ? liveWalletClosed : liveWalletDeleted,
      unavailable: action === "close" ? "Não foi possível encerrar esta carteira." : "Não foi possível excluir esta carteira.",
    });
  if (action === "key" && z.uuidv4().safeParse(section).success && (operation.length === 2 || rotationOptions))
    return forwardIntegrationRequest(request, { path: `${base}/${section.toLowerCase()}/key${rotationOptions ? "/options" : ""}`,
      input: rotationOptions ? livePoolKeyDraft : livePoolKeyProof, inputMaxBytes: poolCredentialBodyMaxBytes,
      output: rotationOptions ? livePoolConfirmationSchema : poolUpdated, unavailable,
      timeoutMs: rotationOptions ? undefined : 35_000, unavailableError: [
        walletCredentialStorageUnavailable, providerVerificationUnavailable.inter, providerVerificationUnavailable.mercadoPagoLive,
        providerVerificationUnavailable.wooviLive, providerVerificationUnavailable.pagBankLive,
      ] });
  const options = operation.length === 2 && action === "options";
  if ((operation.length === 1 || options) && section === "wallet-routing")
    return forwardIntegrationRequest(request, { path: `${base}/wallet-routing${options ? "/options" : ""}`,
      input: options ? liveWalletRoutingSettings : liveWalletRoutingSettingsProof,
      output: options ? livePoolConfirmationSchema : poolUpdated, unavailable });
  if ((operation.length !== 1 && !options) || (section !== "controls" && section !== "routing"))
    return integrationResponse({ message: "Operação não encontrada." }, 404);
  const input = section === "controls"
    ? options ? liveWalletControlDraft : liveWalletControlProof
    : options ? liveRoutingDraft : liveRoutingProof;
  return forwardIntegrationRequest(request, { path: `${base}/${section}${options ? "/options" : ""}`,
    input, output: options ? livePoolConfirmationSchema : poolUpdated, unavailable,
    ...(section === "controls" && !options && { timeoutMs: 40_000,
      unavailableError: [
        walletCredentialStorageUnavailable,
        { code: "EFI_WEBHOOK_UNAVAILABLE", message: "A Efí está indisponível para configurar o webhook." },
        { code: "INTER_WEBHOOK_UNAVAILABLE", message: "O Inter está indisponível para configurar o webhook." },
        { code: "WOOVI_WEBHOOK_UNAVAILABLE", message: "A Woovi está indisponível para configurar o webhook. Tente novamente em instantes." },
      ] }) });
}
