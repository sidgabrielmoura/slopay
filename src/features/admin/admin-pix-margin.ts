import { z } from "zod";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { adminDatePeriod } from "./admin-date-period";
import { operationalPage } from "./admin-operational-accounts";
import { adminPaginationSchema } from "./admin-pending";

export const pixMarginUnavailable = "Não foi possível consultar a margem Pix.";
export const pixMarginQuery = z.strictObject({
  period: adminDatePeriod.default("LAST_30_DAYS"),
  page: operationalPage.default(1),
});

const cents = z.string().regex(/^\d+$/);
const amounts = z.object({
  chargedInCents: cents,
  returnedInCents: cents,
  providerCostInCents: cents,
  marginInCents: z.string().regex(/^-?\d+$/),
  operations: z.int().nonnegative(),
});
export const pixMarginReport = z.object({
  summary: amounts,
  items: z.array(amounts.extend({ id: z.uuid(), name: z.string(), providerCode: z.string() })).max(8),
  pagination: adminPaginationSchema,
});

export function pixMarginParams({ period, page }: z.infer<typeof pixMarginQuery>) {
  return new URLSearchParams({ period, page: String(page) });
}

export function getPixMargin(query: z.infer<typeof pixMarginQuery>, signal: AbortSignal) {
  return requestPixGateway(`/api/admin/pix-fees/margin?${pixMarginParams(query)}`, pixMarginReport, pixMarginUnavailable, { signal });
}
