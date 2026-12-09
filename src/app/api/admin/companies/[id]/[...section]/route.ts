import { NextResponse, type NextRequest } from "next/server";
import { setAuthCookie } from "@/lib/server/session";
import { supportScopeCookie } from "@/lib/support-scope";
import { z } from "zod";
import { companyLimitDraftSchema, companyLimitProofSchema, companyLimitsPath, companyWithdrawalLimitsSchema,
  limitSavedSchema, limitsUnavailable } from "@/features/account/automatic-withdrawal-limits";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { supportProofSchema, supportRequestSchema, supportStartedSchema } from "@/features/admin/account-support";
import { companyAuditSchema, companyChangeSchema, companyOperationsSchema, companyPage, companyProofSchema, companyUpdatedSchema } from "@/features/admin/admin-companies";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";
import { forwardPixPricing } from "@/lib/server/pix-pricing-request";
import { clientUserClosedSchema, clientUserDeletedSchema, clientUserDeletionOptions, clientUserDeletionRequest, clientUserDeletionSchema } from "@/features/admin/admin-client-users";

type Context = { params: Promise<{ id: string; section: string[] }> };

export async function GET(request: NextRequest, { params }: Context) {
  const path = await params;
  const id = z.uuid().safeParse(path.id);
  const section = path.section[0];
  if (id.success && path.section.length === 1 && section === "pix-pricing") return forwardPixPricing(request, id.data);
  if (id.success && path.section.length === 1 && section === "withdrawal-limits") {
    return forwardIntegrationRequest(request, {
      path: companyLimitsPath(id.data), output: companyWithdrawalLimitsSchema, unavailable: limitsUnavailable,
    });
  }
  if (!id.success || path.section.length !== 1 || (section !== "operations" && section !== "audit")) {
    return integrationResponse({ message: "Consulta não encontrada." }, 404);
  }
  const search = request.nextUrl.searchParams;
  const page = z.strictObject({ page: companyPage.default(1) }).safeParse(Object.fromEntries(search));
  if (!page.success || search.getAll("page").length > 1) return integrationResponse({ message: "Página inválida." }, 400);
  return forwardIntegrationRequest(request, {
    path: `/admin/companies/${id.data}/${section}`,
    searchParams: new URLSearchParams({ page: String(page.data.page) }),
    output: section === "operations" ? companyOperationsSchema : companyAuditSchema,
    unavailable: section === "operations" ? "Movimentações indisponíveis." : "Auditoria indisponível.",
  });
}

export async function POST(request: NextRequest, { params }: Context) {
  const path = await params;
  const id = z.uuid().safeParse(path.id);
  const action = path.section.join("/");
  if (id.success && /^(?:close|delete)(?:\/options)?$/.test(action)) {
    const options = action.endsWith("/options");
    return forwardIntegrationRequest(request, {
      path: `/admin/companies/${id.data}/${action}`,
      input: options ? clientUserDeletionSchema : clientUserDeletionRequest,
      output: options ? clientUserDeletionOptions : action === "close" ? clientUserClosedSchema : clientUserDeletedSchema,
      unavailable: "Não foi possível concluir a operação da empresa.",
    });
  }
  if (id.success && (action === "pix-pricing" || action === "pix-pricing/options")) {
    return forwardPixPricing(request, id.data, action.endsWith("/options"));
  }
  if (id.success && (action === "withdrawal-limits" || action === "withdrawal-limits/options")) {
    const key = z.uuid().safeParse(request.headers.get("idempotency-key"));
    if (!key.success) return integrationResponse({ message: "Reabra a revisão para atualizar os limites." }, 400);
    const options = action.endsWith("/options");
    return forwardIntegrationRequest(request, {
      path: options ? `${companyLimitsPath(id.data)}/options` : companyLimitsPath(id.data),
      input: options ? companyLimitDraftSchema : companyLimitProofSchema,
      output: options ? passkeyOptionsSchema : limitSavedSchema,
      idempotencyKey: key.data, unavailable: limitsUnavailable,
    });
  }
  if (id.success && (action === "support" || action === "support/options")) {
    const options = action === "support/options";
    const response = await forwardIntegrationRequest(request, {
      path: `/admin/companies/${id.data}/${action}`,
      input: options ? supportRequestSchema : supportProofSchema,
      output: options ? passkeyOptionsSchema : supportStartedSchema,
      unavailable: "Não foi possível acessar a conta.",
    });
    if (options || !response.ok) return response;
    const session = supportStartedSchema.parse(await response.json());
    const accepted = NextResponse.json(session, { headers: { "Cache-Control": "private, no-store" } });
    setAuthCookie(accepted, supportScopeCookie, session.id, 30 * 60);
    return accepted;
  }
  if (!id.success || (action !== "change" && action !== "change/options")) {
    return integrationResponse({ message: "Operação não encontrada." }, 404);
  }
  const options = action === "change/options";
  return forwardIntegrationRequest(request, {
    path: `/admin/companies/${id.data}/${action}`,
    input: options ? companyChangeSchema : companyProofSchema,
    output: options ? passkeyOptionsSchema : companyUpdatedSchema,
    unavailable: options ? "Não foi possível preparar a confirmação." : "Confira o cadastro antes de tentar salvar novamente.",
  });
}
