import { z } from "zod";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { adminDatePeriod } from "./admin-date-period";
import { operationalPage, operationalSearch } from "./admin-operational-accounts";
import { adminPaginationSchema } from "./admin-pending";

export const adminAuditPath = "/admin/auditoria";
export const adminAuditUnavailable = "Não foi possível consultar a trilha de auditoria.";
export const adminAuditEventUnavailable = "Não foi possível consultar este evento de auditoria.";
const defaultPeriod = "LAST_30_DAYS";
const category = z.enum(["ACCESS", "ADMINISTRATION", "PIX", "INTEGRATIONS"]);
const outcome = z.enum(["COMPLETED", "ALERT", "RECORDED"]);

export const auditCategoryFilter = z.enum(["ALL", ...category.options]);
export const auditOutcomeFilter = z.enum(["ALL", ...outcome.options]);
const auditDate = z.iso.date().refine(value => !value.startsWith("0000"));
const auditIdentifier = z.uuid().optional();
const operationIdentifier = z.string().regex(/^[\w.-]{1,120}$/).optional();

export function validAuditRange(from?: string, to?: string) {
  if (!from && !to) return true;
  if (!from || !to || !auditDate.safeParse(from).success || !auditDate.safeParse(to).success) return false;
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  return days >= 0 && days < 366;
}

export const adminAuditQuery = z.strictObject({
  search: operationalSearch.default(""),
  category: auditCategoryFilter.default("ALL"),
  outcome: auditOutcomeFilter.default("ALL"),
  period: adminDatePeriod.default(defaultPeriod),
  page: operationalPage.default(1),
  from: auditDate.optional(),
  to: auditDate.optional(),
  companyId: auditIdentifier,
  actorId: auditIdentifier,
  operationId: operationIdentifier,
}).refine(({ from, to }) => validAuditRange(from, to), { path: ["from"] });

const auditEntry = z.object({
  id: z.uuid(), eventType: z.string().regex(/^[A-Z_]+$/).max(64), label: z.string(),
  createdAt: z.iso.datetime({ offset: true }), category, outcome,
  actor: z.object({ name: z.string(), role: z.enum(["ADMIN", "MERCHANT", "OPERATOR", "AUDITOR"]) }).nullable(),
});
export const adminAuditSchema = z.object({
  items: z.array(auditEntry).max(8), pagination: adminPaginationSchema, historyFiltersAvailable: z.boolean().optional(),
});
export const adminAuditEventSchema = auditEntry.extend({
  target: z.object({ id: z.guid(), label: z.string() }).nullable(),
  environment: z.enum(["SANDBOX", "LIVE"]).nullable(), change: z.string().nullable(), reason: z.string().max(600).nullable(),
  support: z.object({
    status: z.enum(["ACTIVE", "ENDED", "EXPIRED"]), adminId: z.uuid(),
    startedAt: z.iso.datetime({ offset: true }), endedAt: z.iso.datetime({ offset: true }).nullable(),
    durationSeconds: z.int().min(0).max(1800),
  }).nullish(),
});

export type AdminAuditQuery = z.infer<typeof adminAuditQuery>;
export type AdminAuditEntry = z.infer<typeof auditEntry>;

export const auditCategoryLabels = { ALL: "Todos os módulos", ACCESS: "Acesso e segurança", ADMINISTRATION: "Administração", PIX: "Operações Pix", INTEGRATIONS: "Integrações" } as const;
export const auditOutcomeLabels = { ALL: "Todos os resultados", COMPLETED: "Concluído", ALERT: "Alerta", RECORDED: "Registrado" } as const;
export const auditActorRoles = { ADMIN: "Superadmin", MERCHANT: "Titular", OPERATOR: "Operador", AUDITOR: "Auditor" } as const;

export function adminAuditQueryFrom(params: Pick<URLSearchParams, "get">): AdminAuditQuery {
  return {
    search: operationalSearch.catch("").parse(params.get("search")),
    category: auditCategoryFilter.catch("ALL").parse(params.get("category")),
    outcome: auditOutcomeFilter.catch("ALL").parse(params.get("outcome")),
    period: adminDatePeriod.catch(defaultPeriod).parse(params.get("period")),
    page: operationalPage.catch(1).parse(params.get("page")),
    from: auditDate.optional().catch(undefined).parse(params.get("from") ?? undefined),
    to: auditDate.optional().catch(undefined).parse(params.get("to") ?? undefined),
    companyId: auditIdentifier.catch(undefined).parse(params.get("companyId") ?? undefined),
    actorId: auditIdentifier.catch(undefined).parse(params.get("actorId") ?? undefined),
    operationId: operationIdentifier.catch(undefined).parse(params.get("operationId") ?? undefined),
  };
}

export function adminAuditParams(query: AdminAuditQuery) {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.category !== "ALL") params.set("category", query.category);
  if (query.outcome !== "ALL") params.set("outcome", query.outcome);
  if (!query.from && !query.to && query.period !== defaultPeriod) params.set("period", query.period);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.companyId) params.set("companyId", query.companyId);
  if (query.actorId) params.set("actorId", query.actorId);
  if (query.operationId) params.set("operationId", query.operationId);
  if (query.page > 1) params.set("page", String(query.page));
  return params;
}

export function adminAuditHref(query: AdminAuditQuery) {
  const params = adminAuditParams(query);
  return adminAuditPath + (params.size ? "?" + params : "");
}

const auditApi = "/api/admin/audit";
const exportApi = auditApi + "/exports";
const auditJob = z.object({
  id: z.uuid(),
  status: z.enum(["PENDING", "READY", "TOO_MANY_EVENTS", "FAILED"]),
  requestedAt: z.iso.datetime({ offset: true }),
  expiresAt: z.iso.datetime({ offset: true }),
});
export const auditExportRequest = adminAuditQuery.safeExtend({ requestId: z.uuidv4() })
  .refine(({ from, to }) => Boolean(from && to));
export const auditExportJob = auditJob;
export const auditExportLatest = z.object({ job: auditJob.nullable() });
export const auditExportFile = z.object({ rows: z.array(z.tuple([
  z.uuid(), z.iso.datetime({ offset: true }), z.string(), z.string(), z.string(), z.string(),
])).max(5_000) });
export const auditExportUnavailable = "Não foi possível acessar a exportação da auditoria.";

export const adminAudit = {
  list: (query: AdminAuditQuery, signal: AbortSignal) =>
    requestPixGateway(auditApi + "?" + adminAuditParams(query), adminAuditSchema, adminAuditUnavailable, { signal }),
  event: (id: string, signal: AbortSignal) =>
    requestPixGateway(`${auditApi}/${id}`, adminAuditEventSchema, adminAuditEventUnavailable, { signal }),
  latestExport: (signal: AbortSignal) => requestPixGateway(exportApi, auditExportLatest, auditExportUnavailable, { signal }),
  requestExport: (query: AdminAuditQuery, requestId: string) =>
    requestPixGateway(exportApi, auditExportJob, auditExportUnavailable, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...query, requestId }),
    }),
  exportFile: (id: string) => requestPixGateway(`${exportApi}/${id}`, auditExportFile, auditExportUnavailable),
};
