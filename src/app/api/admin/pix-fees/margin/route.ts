import type { NextRequest } from "next/server";
import { pixMarginParams, pixMarginQuery, pixMarginReport, pixMarginUnavailable } from "@/features/admin/admin-pix-margin";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const parsed = pixMarginQuery.safeParse(Object.fromEntries(params));
  if (!parsed.success || Array.from(params.keys()).some(key => params.getAll(key).length > 1)) {
    return integrationResponse({ message: "Confira os filtros da margem Pix." }, 400);
  }
  return forwardIntegrationRequest(request, {
    path: "/admin/pix-fees/margin", output: pixMarginReport, unavailable: pixMarginUnavailable, searchParams: pixMarginParams(parsed.data),
  });
}
