import { z } from "zod";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { openingDraftSchema, type OpeningDraft } from "./account-opening-application";

const addressFields = ["address", "province", "city", "state", "addressNumber", "complement"] as const;
const addressLookupSchema = openingDraftSchema.pick({ address: true, province: true, city: true, state: true });
export const companyLookupSchema = openingDraftSchema.pick({
  legalName: true, tradeName: true, companyType: true, activity: true,
  contactEmail: true, contactPhone: true, postalCode: true,
  address: true, addressNumber: true, complement: true, province: true, city: true, state: true,
});
export const postalLookupSchema = z.object({
  suggestions: z.array(z.string().regex(/^\d{8}$/)).max(8),
  address: addressLookupSchema.nullable(),
});

export type OpeningLookupPatch = z.infer<typeof companyLookupSchema>;
export type OpeningLookupSource = "cnpj" | "postalCode";
export type ApplyOpeningLookup = (source: OpeningLookupSource, id: string, patch: OpeningLookupPatch) => void;
export type OpeningForm = {
  draft: OpeningDraft | null;
  filledBy: Partial<Record<keyof OpeningLookupPatch, OpeningLookupSource | "manual">>;
};

export function openingLookupKey(source: OpeningLookupSource, value = "") {
  return source === "cnpj" ? value.replace(/[./\s-]/g, "").toUpperCase() : value.replace(/\D/g, "");
}

export const openingLookups = {
  company(cnpj: string, signal: AbortSignal) {
    return requestPixGateway("/api/account-opening/lookups/company?" + new URLSearchParams({ cnpj }),
      companyLookupSchema, "Consulta de CNPJ indisponível.", { signal });
  },
  address(cep: string, signal: AbortSignal) {
    return requestPixGateway("/api/account-opening/lookups/postal-code?" + new URLSearchParams({ cep }),
      postalLookupSchema, "Consulta de CEP indisponível.", { signal });
  },
};

export function editOpeningField<K extends keyof OpeningDraft>(form: OpeningForm, field: K, value: OpeningDraft[K]): OpeningForm {
  if (!form.draft) return form;
  const draft = { ...form.draft, [field]: value };
  const filledBy = { ...form.filledBy };
  const source = field === "cnpj" ? "cnpj" : field === "postalCode" ? "postalCode" : undefined;
  if (source && openingLookupKey(source, draft[source]) !== openingLookupKey(source, form.draft[source])) {
    const addressChanged = source === "postalCode" || filledBy.postalCode === "cnpj";
    for (const key of Object.keys(filledBy) as (keyof OpeningLookupPatch)[]) {
      if (key === field) continue;
      const belongsToAddress = addressFields.some((addressField) => addressField === key);
      if (filledBy[key] !== "manual" && (filledBy[key] === source || (addressChanged && belongsToAddress))) {
        delete draft[key];
        delete filledBy[key];
      }
    }
  }
  if (Object.hasOwn(companyLookupSchema.shape, field)) filledBy[field as keyof OpeningLookupPatch] = "manual";
  return { draft, filledBy };
}

export function applyOpeningLookup(form: OpeningForm, source: OpeningLookupSource, id: string, patch: OpeningLookupPatch): OpeningForm {
  if (!form.draft || openingLookupKey(source, form.draft[source]) !== id) return form;
  const draft = form.draft;
  const changes: OpeningLookupPatch = {};
  const filledBy = { ...form.filledBy };
  const differentPostalCode = source === "cnpj" && !!draft.postalCode &&
    openingLookupKey("postalCode", draft.postalCode) !== openingLookupKey("postalCode", patch.postalCode);
  let changed = false;

  function fill<K extends keyof OpeningLookupPatch>(field: K) {
    const value = patch[field];
    if (filledBy[field] === "manual" || value === undefined || value === null || value === "" ||
        (draft[field] !== undefined && draft[field] !== "")) return;
    if (differentPostalCode && addressFields.some((addressField) => addressField === field)) return;
    changes[field] = value;
    filledBy[field] = source;
    changed = true;
  }

  for (const field of Object.keys(patch) as (keyof OpeningLookupPatch)[]) fill(field);
  return changed ? { draft: { ...draft, ...changes }, filledBy } : form;
}
