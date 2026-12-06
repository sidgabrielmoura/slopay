import type { NextRequest } from "next/server";
import { z } from "zod";
import { livePixSplitEnabled, pixSplitScreensEnabled } from "@/config/development";
import {
  splitId, splitInviteInput, splitList, splitPreview, splitPreviewInput, splitRecipientAction, splitRecord, splitRule,
  splitRuleInput, splitRuleReference, selectableSplitRules,
} from "@/features/pix-split/pix-split";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

const root = "/merchant/pix-split";
const unavailable = "Não foi possível acessar o split Pix.";
const pages = z.strictObject({
  recipientsPage: z.coerce.number().int().min(1).max(10_000),
  rulesPage: z.coerce.number().int().min(1).max(10_000),
});
type Context = { params: Promise<{ action?: string[] }> };
const notFound = () => integrationResponse({ message: "Split Pix indisponível." }, 404);
const actions = new Map<string, { path: `/${string}`; input: z.ZodType<object>; output: z.ZodType<object> }>([
  ["recipients", { path: "/merchant/pix-split/recipients", input: splitInviteInput, output: splitRecord }],
  ["recipients/action", { path: "/merchant/pix-split/recipients/action", input: splitRecipientAction, output: splitRecord }],
  ["rules", { path: "/merchant/pix-split/rules", input: splitRuleInput, output: splitRule }],
  ["rules/archive", { path: "/merchant/pix-split/rules/archive", input: splitRuleReference, output: splitRecord }],
  ["preview", { path: "/merchant/pix-split/preview", input: splitPreviewInput, output: splitPreview }],
]);

export async function GET(request: NextRequest, context: Context) {
  const action = (await context.params).action?.join("/") ?? "";
  if (action === "selectable" && livePixSplitEnabled()) return forwardIntegrationRequest(request, {
    path: "/payments/pix/split-rules", output: selectableSplitRules, unavailable,
  });
  if (!pixSplitScreensEnabled() || action) return notFound();
  const query = request.nextUrl.searchParams;
  const parsed = pages.safeParse({ recipientsPage: query.get("recipientsPage") ?? 1, rulesPage: query.get("rulesPage") ?? 1 });
  if (!parsed.success) return integrationResponse({ message: "Página inválida." }, 400);
  const searchParams = new URLSearchParams({
    recipientsPage: String(parsed.data.recipientsPage), rulesPage: String(parsed.data.rulesPage),
  });
  return forwardIntegrationRequest(request, { path: root, output: splitList, searchParams, unavailable });
}

export async function POST(request: NextRequest, context: Context) {
  if (!pixSplitScreensEnabled()) return notFound();
  const action = (await context.params).action?.join("/") ?? "";
  const operation = actions.get(action);
  if (!operation) return notFound();
  if (action !== "rules") return forwardIntegrationRequest(request, { ...operation, unavailable });
  const key = splitId.safeParse(request.headers.get("idempotency-key"));
  if (!key.success) return integrationResponse({ message: "A solicitação precisa de uma chave de idempotência válida." }, 400);
  return forwardIntegrationRequest(request, { ...operation, idempotencyKey: key.data, unavailable });
}
