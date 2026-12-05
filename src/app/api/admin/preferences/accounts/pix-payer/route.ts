import type { NextRequest } from "next/server";
import { pixPayerPolicyPath, pixPayerPolicyProof, pixPayerPolicySaved, pixPayerPolicyScope,
  pixPayerPolicyUnavailable, pixPayerPolicyView } from "@/features/admin/admin-pix-payer-policy";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  if (params.size > 1 || !pixPayerPolicyScope.safeParse(Object.fromEntries(params)).success) {
    return integrationResponse({ message: "Confira a empresa selecionada." }, 400);
  }
  return forwardIntegrationRequest(request, { path: pixPayerPolicyPath,
    output: pixPayerPolicyView, searchParams: params, unavailable: pixPayerPolicyUnavailable });
}

export function POST(request: NextRequest) {
  return forwardIntegrationRequest(request, { path: pixPayerPolicyPath,
    input: pixPayerPolicyProof, output: pixPayerPolicySaved, unavailable: pixPayerPolicyUnavailable });
}
