import type { NextRequest } from "next/server";
import { z } from "zod";
import { pixPricingSaved } from "@/features/admin/admin-pix-pricing";
import { walletRateDraft, walletRateProof, walletRateUnavailable, walletRateView } from "@/features/admin/admin-wallet-pix-pricing";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

type Context = { params: Promise<{ id: string; action?: string[] }> };

export async function GET(request: NextRequest, { params }: Context) {
  const { id, action } = await params;
  if (!z.uuid().safeParse(id).success || action?.length) return integrationResponse({ message: "Tarifa não encontrada." }, 404);
  return forwardIntegrationRequest(request, {
    path: `/admin/pix-fees/${id}/slopay-pricing`, output: walletRateView, unavailable: walletRateUnavailable,
  });
}

export async function POST(request: NextRequest, { params }: Context) {
  const { id, action } = await params;
  const options = action?.length === 1 && action[0] === "options";
  if (!z.uuid().safeParse(id).success || (action?.length && !options)) {
    return integrationResponse({ message: "Tarifa não encontrada." }, 404);
  }
  return forwardIntegrationRequest(request, {
    path: `/admin/pix-fees/${id}/slopay-pricing${options ? "/options" : ""}`,
    input: options ? walletRateDraft : walletRateProof, output: options ? passkeyOptionsSchema : pixPricingSaved,
    unavailable: "Não foi possível salvar a tarifa SloPay da carteira.",
  });
}
