import type { NextRequest } from "next/server";
import { z } from "zod";
import { pixAmountSchema, pixCreatedPaymentSchema, pixExternalIdSchema, pixPayerSchema, pixPaymentIdSchema } from "@/features/pix-receive/pix-receipt";
import { forwardPixRequest, pixResponse, validatePixPostOrigin } from "@/lib/server/pix-payments";
import { readJson, RequestBodyError } from "@/lib/server/request-json";

export const maxDuration = 30;

const bodySchema = z.strictObject({
  amountInCents: pixAmountSchema, payer: pixPayerSchema.optional(), externalId: pixExternalIdSchema.optional(),
  splitRuleId: z.uuidv4().optional(),
});

export async function POST(request: NextRequest) {
  const originError = validatePixPostOrigin(request);
  if (originError) return originError;

  const key = pixPaymentIdSchema.safeParse(request.headers.get("idempotency-key"));
  if (!key.success) return pixResponse({ message: "A solicitação precisa de uma chave de idempotência válida." }, 400);

  try {
    const body = bodySchema.safeParse(await readJson(request, 1024));
    if (!body.success) return pixResponse({ message: "Confira os dados da cobrança." }, 400);
    return forwardPixRequest(request, "/payments/pix", pixCreatedPaymentSchema, {
      ...body.data,
      idempotencyKey: key.data,
    });
  } catch (error) {
    if (error instanceof RequestBodyError) return pixResponse({ message: error.message }, error.status);
    return pixResponse({ message: "Confira os dados da cobrança." }, 400);
  }
}
