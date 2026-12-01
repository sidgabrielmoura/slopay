import type { NextRequest } from "next/server";
import { z } from "zod";
import { companyLookupSchema, postalLookupSchema } from "@/features/account-validation/account-opening-lookups";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";
import { isValidCNPJ } from "@/lib/validators";

type Context = { params: Promise<{ lookup: string }> };
const queries = {
  company: {
    path: "/account-opening/lookups/company",
    query: z.strictObject({ cnpj: z.string().regex(/^[A-Z0-9]{12}\d{2}$/).refine(isValidCNPJ) }),
    output: companyLookupSchema,
    unavailable: "Consulta de CNPJ indisponível. Você pode preencher os dados da empresa.",
  },
  "postal-code": {
    path: "/account-opening/lookups/postal-code",
    query: z.strictObject({ cep: z.string().regex(/^\d{5,8}$/) }),
    output: postalLookupSchema,
    unavailable: "Consulta de CEP indisponível. Você pode preencher o endereço.",
  },
} as const;

export async function GET(request: NextRequest, context: Context) {
  const { lookup } = await context.params;
  if (lookup !== "company" && lookup !== "postal-code") return integrationResponse({ message: "Consulta não encontrada." }, 404);
  const searchParams = request.nextUrl.searchParams;
  const { query, ...operation } = queries[lookup];
  if (searchParams.size !== 1 || !query.safeParse(Object.fromEntries(searchParams)).success) {
    return integrationResponse({ message: "Confira o valor informado." }, 400);
  }
  return forwardIntegrationRequest(request, { ...operation, searchParams });
}
