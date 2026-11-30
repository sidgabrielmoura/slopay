"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";
import {
  merchantNotificationKey, merchantNotificationsSchema, notificationReadUnavailable, notificationUnavailable,
  readMerchantNotificationsSchema, type MarkMerchantNotifications,
} from "./merchant-notification-contract";

export function useMerchantNotifications(accountId?: string) {
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();
  const key = merchantNotificationKey(accountId);
  const inbox = useQuery({
    queryKey: [...key, page],
    enabled: Boolean(accountId),
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/merchant/notifications?page=${page}`, { signal, cache: "no-store" });
      const json: unknown = await response.json().catch(() => null);
      const result = merchantNotificationsSchema.safeParse(json);
      if (!response.ok || !result.success) throw new ApiError(notificationUnavailable, response.status);
      return result.data;
    },
    placeholderData: (previous, query) => query?.queryKey[1] === accountId ? previous : undefined,
    staleTime: 15_000,
    refetchInterval: (query) => {
      const error = query.state.error;
      return error instanceof ApiError && [401, 403, 404].includes(error.status) ? false : 30_000;
    },
    retry: false,
  });
  const read = useMutation({
    mutationFn: async (input: MarkMerchantNotifications) => {
      const response = await fetch("/api/merchant/notifications/read", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), cache: "no-store",
      });
      const json: unknown = await response.json().catch(() => null);
      if (!response.ok || !readMerchantNotificationsSchema.safeParse(json).success) {
        throw new ApiError(notificationReadUnavailable, response.status);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  return { inbox, read, setPage };
}
