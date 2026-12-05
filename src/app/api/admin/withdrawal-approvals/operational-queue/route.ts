import type { NextRequest } from "next/server";
import {
  withdrawalReviewParams, withdrawalReviewQuery, withdrawalReviewReport, withdrawalReviewUnavailable,
} from "@/features/admin/admin-withdrawal-review";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = withdrawalReviewQuery.safeParse(Object.fromEntries(params));
  if (!query.success || Array.from(params.keys()).some(key => params.getAll(key).length > 1)) {
    return integrationResponse({ message: "Confira os filtros da consulta." }, 400);
  }
  return forwardIntegrationRequest(request, {
    path: "/admin/withdrawal-approvals/operational-queue", output: withdrawalReviewReport,
    searchParams: withdrawalReviewParams(query.data), unavailable: withdrawalReviewUnavailable,
  });
}
