import type { NextRequest } from "next/server";
import { merchantNotificationsSchema, notificationPageSchema, notificationUnavailable } from "@/features/push/merchant-notification-contract";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const page = notificationPageSchema.safeParse(query.get("page") ?? 1);
  if (!page.success || query.size > 1 || (query.size && !query.has("page"))) {
    return integrationResponse({ message: "Selecione uma página válida." }, 400);
  }
  return forwardIntegrationRequest(request, {
    path: "/merchant/notifications", output: merchantNotificationsSchema, unavailable: notificationUnavailable,
    searchParams: new URLSearchParams({ page: String(page.data) }),
  });
}
