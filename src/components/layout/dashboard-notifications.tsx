"use client";

import { ArrowDownLeft, ArrowUpRight, Bell } from "lucide-react";
import type { Notification } from "@/types/domain";
import { usePushDevice } from "@/features/push/use-push-device";
import { PushDeviceControls } from "@/features/push/push-device-controls";
import { PushPermissionDialog } from "@/features/push/push-permission-dialog";
import { useMerchantNotifications } from "@/features/push/use-merchant-notifications";
import { notificationReadUnavailable, notificationUnavailable } from "@/features/push/merchant-notification-contract";
import { useDevelopmentFeatures } from "@/providers/app-providers";
import { pixNoticeKey, useDashboardPixNotices } from "./dashboard-pix-notices";
import { NotificationCenter, type NotificationCenterItem } from "./notification-center";

const demoHeadlines: Record<Notification["type"], string> = {
  CHARGE_PAID: "Mais frutos",
  WITHDRAWAL_COMPLETED: "Na outra margem",
  APPROVAL_PENDING: "Antes de seguir o curso",
  OPERATION_FAILED: "Fluxo interrompido",
};

export function DashboardNotifications({ otherNotices = [], onReadOther, markingOther = false, pushAccountId }: {
  otherNotices?: Notification[]; onReadOther?: () => void; markingOther?: boolean; pushAccountId?: string;
}) {
  const { store, notices } = useDashboardPixNotices();
  const development = useDevelopmentFeatures();
  const pushDevice = usePushDevice(pushAccountId);
  const { inbox, read, setPage } = useMerchantNotifications(pushAccountId);
  if (pushAccountId) {
    const data = inbox.data;
    return <><NotificationCenter items={(data?.items ?? []).map((item) => ({
      ...item, amountInCents: item.amountInCents ?? undefined, prefix: development ? "Sandbox · " : undefined,
      icon: <Bell className="size-4" />, onRead: item.read ? undefined : () => read.mutate({ id: item.id }),
    }))} unread={data?.unread ?? 0} marking={read.isPending} loading={inbox.isPending}
      error={inbox.isError ? notificationUnavailable : read.isError ? notificationReadUnavailable : undefined}
      onRetry={inbox.isError ? () => void inbox.refetch() : undefined}
      pagination={data && (data.total > data.pageSize || data.page > 1) ? {
        page: data.page, pageSize: data.pageSize, total: data.total, busy: inbox.isPlaceholderData, onPageChange: setPage,
      } : undefined}
      settings={<PushDeviceControls device={pushDevice} className="shrink-0 px-4 pb-3" />}
      onMarkAll={() => read.mutate({ all: true })} />
      <PushPermissionDialog accountId={pushAccountId} device={pushDevice} />
    </>;
  }

  const items: NotificationCenterItem[] = notices.map((notice) => {
    const key = pixNoticeKey(notice);
    const receiving = notice.kind === "receive";
    const Icon = receiving ? ArrowDownLeft : ArrowUpRight;
    return {
      id: key, title: notice.tone === "success" ? (receiving ? "Mais frutos" : "Na outra margem")
        : notice.tone === "warning" ? "Atenção ao fluxo" : "Fluxo em andamento",
      message: notice.title, createdAt: new Date(notice.receivedAt).toISOString(), read: notice.read,
      tone: notice.tone, icon: <Icon className="size-4" />, amountInCents: notice.amountInCents,
      prefix: notice.simulated ? "Saque simulado · " : undefined,
      href: store?.mode === "demo" && receiving ? "/pix/cobrancas/" + encodeURIComponent(notice.id)
        : "/movimentacoes/" + (receiving ? "" : "saque-") + encodeURIComponent(notice.id),
      onRead: () => store?.markRead(key), getAction: () => store?.getAction(key),
    };
  });
  items.push(...otherNotices.map((notice) => ({
    id: "demo:" + notice.id, title: demoHeadlines[notice.type], message: notice.message || notice.title,
    createdAt: notice.createdAt, read: notice.read,
  })));
  return <NotificationCenter items={items} unread={items.filter((item) => !item.read).length} marking={markingOther}
    onMarkAll={() => { store?.markRead(); if (otherNotices.some((notice) => !notice.read)) onReadOther?.(); }} />;
}
