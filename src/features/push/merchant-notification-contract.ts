import { z } from "zod";

export const notificationPageSchema = z.coerce.number().int().min(1).max(100_000);
export const notificationUnavailable = "As notificações estão temporariamente indisponíveis.";
export const notificationReadUnavailable = "Não foi possível marcar as notificações como lidas.";

export const pushKindSchema = z.enum([
  "SALE_CONFIRMED", "PAYMENT_REFUNDED", "CARD_DISPUTED", "WITHDRAWAL_PENDING", "WITHDRAWAL_APPROVED", "WITHDRAWAL_COMPLETED",
  "WITHDRAWAL_FAILED", "WITHDRAWAL_CANCELLED", "WITHDRAWAL_BATCH_FINISHED", "OPENING_APPROVED",
  "OPENING_CHANGES_REQUESTED", "OPENING_REJECTED", "WEBHOOK_INTERRUPTED", "PIX_MED_BLOCKED", "PIX_MED_UNBLOCKED",
  "AUTHENTICATOR_CHANGED", "AUTHENTICATOR_DISABLED", "PASSKEY_REPLACED", "SPLIT_INVITE_RECEIVED", "SPLIT_INVITE_ACCEPTED", "TEST",
]);

const merchantNotificationSchema = z.object({
  id: z.uuid(),
  title: z.string().min(1).max(100),
  message: z.string().min(1).max(240),
  tone: z.enum(["info", "success", "warning"]),
  href: z.enum(["/movimentacoes", "/aprovacoes", "/pix/saques-em-lote", "/abertura-da-conta", "/integracoes/webhooks", "/conta/seguranca", "/pix/split"]),
  amountInCents: z.int().nonnegative().nullable(),
  createdAt: z.iso.datetime(),
  read: z.boolean(),
});

export const merchantNotificationsSchema = z.object({
  page: z.int().positive(),
  pageSize: z.literal(10),
  total: z.int().nonnegative(),
  unread: z.int().nonnegative(),
  items: z.array(merchantNotificationSchema).max(10),
});

export const markMerchantNotificationsSchema = z.union([
  z.strictObject({ all: z.literal(true) }),
  z.strictObject({ id: z.uuidv4() }),
]);
export const readMerchantNotificationsSchema = z.object({ updated: z.literal(true) });
export type MarkMerchantNotifications = z.infer<typeof markMerchantNotificationsSchema>;

export function merchantNotificationKey(accountId: string | undefined) {
  return ["merchant-notifications", accountId] as const;
}
