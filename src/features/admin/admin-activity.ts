import { z } from "zod";
import { ApiError } from "@/lib/api-client";
import type { AdminPreferences } from "./admin-preferences";
import { adminPaginationSchema, pendingKeySchema, pendingSummarySchema } from "./admin-pending";

export const adminActivityUnavailable = "As notificações estão temporariamente indisponíveis.";
export const adminNoticeTypes = [
  "ACCOUNT_READY", "ACCOUNT_UPDATED", "ACCOUNT_LINKED", "CHARGE_CREATED", "CHARGE_REVIEW", "CHARGE_REVIEW_CLEARED",
  "CHARGE_FAILED", "CHARGE_CANCELLED", "PIX_RECEIVED", "PIX_REFUNDED", "WITHDRAWAL_CREATED", "APPROVAL_REQUIRED",
  "PIX_SENT", "WITHDRAWAL_REVIEW", "WITHDRAWAL_PROCESSING", "WITHDRAWAL_FAILED", "WITHDRAWAL_CANCELLED",
  "WEBHOOK_INTERRUPTED", "WEBHOOK_QUEUE_CLEARED",
] as const;
export const adminNoticeSchema = z.object({
  id: z.uuid(), type: z.enum(adminNoticeTypes), company: z.string(), referenceKey: pendingKeySchema,
  sourceState: z.string().max(40), amountInCents: z.int().positive().nullable(),
  createdAt: z.iso.datetime({ offset: true }), read: z.boolean(),
});
export const adminActivitySchema = z.object({
  generatedAt: z.iso.datetime({ offset: true }), unread: z.int().nonnegative(),
  summary: pendingSummarySchema, queueRevision: z.string(), revision: z.string(),
  pagination: adminPaginationSchema, items: z.array(adminNoticeSchema).max(8),
});
export const markAdminNoticesSchema = z.union([
  z.object({ all: z.literal(true) }).strict(), z.object({ ids: z.array(z.uuid()).min(1).max(100) }).strict(),
]);
export const markAdminNoticesResultSchema = z.object({ updated: z.literal(true) });
export type AdminNotice = z.infer<typeof adminNoticeSchema>;
export type AdminActivity = z.infer<typeof adminActivitySchema>;
type Tone = "info" | "warning" | "success";

type NoticeCopy = { title: string; detail: string; tone: Tone; pending?: boolean };

const adminNoticePresentation: Record<AdminNotice["type"], NoticeCopy> = {
  ACCOUNT_READY: { title: "Novas raízes", detail: "Cadastro pronto para análise", tone: "info", pending: true },
  ACCOUNT_UPDATED: { title: "Raízes em formação", detail: "Situação do cadastro atualizada", tone: "info" },
  ACCOUNT_LINKED: { title: "Raízes conectadas", detail: "Empresa vinculada ao Sandbox", tone: "success" },
  CHARGE_CREATED: { title: "O fluxo começa", detail: "Cobrança Pix registrada", tone: "info" },
  CHARGE_REVIEW: { title: "Atenção à correnteza", detail: "Recebimento precisa de revisão", tone: "warning", pending: true },
  CHARGE_REVIEW_CLEARED: { title: "Fluxo atualizado", detail: "Revisão do recebimento atualizada", tone: "info" },
  CHARGE_FAILED: { title: "Fluxo interrompido", detail: "Cobrança Pix falhou", tone: "warning" },
  CHARGE_CANCELLED: { title: "Fluxo encerrado", detail: "Cobrança Pix cancelada", tone: "info" },
  PIX_RECEIVED: { title: "Mais frutos", detail: "Pix recebido", tone: "success" },
  PIX_REFUNDED: { title: "De volta à origem", detail: "Estorno Pix registrado", tone: "info" },
  WITHDRAWAL_CREATED: { title: "O fluxo começa", detail: "Saque Pix registrado", tone: "info" },
  APPROVAL_REQUIRED: { title: "Antes de seguir o curso", detail: "Saque aguarda aprovação do titular", tone: "warning", pending: true },
  PIX_SENT: { title: "Na outra margem", detail: "Saque Pix concluído", tone: "success" },
  WITHDRAWAL_REVIEW: { title: "Atenção à correnteza", detail: "Saque precisa de revisão", tone: "warning", pending: true },
  WITHDRAWAL_PROCESSING: { title: "Fluxo em andamento", detail: "Saque em processamento", tone: "info" },
  WITHDRAWAL_FAILED: { title: "Fluxo interrompido", detail: "Saque Pix falhou", tone: "warning" },
  WITHDRAWAL_CANCELLED: { title: "Fluxo encerrado", detail: "Saque Pix cancelado", tone: "info" },
  WEBHOOK_INTERRUPTED: { title: "Fluxo em pausa", detail: "Fila de webhook interrompida", tone: "warning", pending: true },
  WEBHOOK_QUEUE_CLEARED: { title: "Fluxo atualizado", detail: "Fila de webhook atualizada", tone: "info" },
};

const openingNotices: Record<string, NoticeCopy> = {
  UNDER_REVIEW: { title: "Raízes em formação", detail: "Cadastro em análise", tone: "info" },
  CHANGES_REQUESTED: { title: "Cuidar das raízes", detail: "Ajustes cadastrais solicitados", tone: "warning" },
  RESUBMITTED: { title: "De volta ao caminho", detail: "Cadastro reenviado para análise", tone: "info" },
  APPROVED: { title: "Raízes firmes", detail: "Cadastro aprovado", tone: "success" },
  REJECTED: { title: "Caminho interrompido", detail: "Recusa de cadastro registrada", tone: "warning" },
};

export function presentAdminNotice(notice: AdminNotice) {
  if (notice.type === "WITHDRAWAL_REVIEW" && notice.sourceState === "SIMULATED_FAILED") {
    return { ...adminNoticePresentation.WITHDRAWAL_REVIEW, detail: "Tentativa de saque simulado falhou" };
  }
  if (notice.type === "WITHDRAWAL_REVIEW" && notice.sourceState === "SIMULATED_UNCERTAIN") {
    return { ...adminNoticePresentation.WITHDRAWAL_REVIEW, detail: "Saque simulado aguarda conciliação" };
  }
  return notice.type === "ACCOUNT_UPDATED" && Object.hasOwn(openingNotices, notice.sourceState)
    ? openingNotices[notice.sourceState]
    : adminNoticePresentation[notice.type];
}

export function showAdminNoticeToast(notice: AdminNotice, preferences: AdminPreferences) {
  if (notice.referenceKey.startsWith("ACCOUNT:")) return preferences.notifyAccountOpenings;
  if (notice.referenceKey.startsWith("WEBHOOK:") || adminNoticePresentation[notice.type].tone === "warning") {
    return preferences.notifyOperationalWarnings;
  }
  return preferences.notifyPix && (notice.amountInCents ?? 0) >= preferences.pixMinimumInCents;
}

export async function fetchAdminActivity(page: number, signal: AbortSignal) {
  const response = await fetch(`/api/admin/notifications?page=${page}`, { signal, cache: "no-store" });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(body?.message ?? adminActivityUnavailable, response.status);
  const result = adminActivitySchema.safeParse(body);
  if (!result.success) throw new ApiError(adminActivityUnavailable, 503);
  return result.data;
}

export async function markAdminNotices(input: z.infer<typeof markAdminNoticesSchema>) {
  const response = await fetch("/api/admin/notifications/read", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), cache: "no-store",
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !markAdminNoticesResultSchema.safeParse(body).success) {
    throw new ApiError(body?.message ?? "Não foi possível marcar as notificações como lidas.", response.status);
  }
}
