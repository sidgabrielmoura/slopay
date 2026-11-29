import type { NextRequest } from "next/server";
import { z } from "zod";
import { checkoutLinkResponse } from "@/features/checkout/checkout-gateway";
import { pixPaymentIdSchema } from "@/features/pix-receive/pix-receipt";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = pixPaymentIdSchema.safeParse((await params).id);
  if (!id.success) return integrationResponse({ message: "Cobrança indisponível." }, 404);
  return forwardIntegrationRequest(request, {
    path: `/merchant/checkout/charges/${id.data}/link`, input: z.strictObject({}),
    output: checkoutLinkResponse, unavailable: "Não foi possível gerar o link do checkout.",
  });
}
