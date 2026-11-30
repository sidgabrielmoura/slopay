import type { NextRequest } from "next/server";
import {
  markMerchantNotificationsSchema, notificationReadUnavailable, readMerchantNotificationsSchema,
} from "@/features/push/merchant-notification-contract";
import { forwardIntegrationRequest } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, {
    path: "/merchant/notifications/read", input: markMerchantNotificationsSchema, output: readMerchantNotificationsSchema,
    inputMaxBytes: 128, unavailable: notificationReadUnavailable,
  });
}
