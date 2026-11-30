import { z } from "zod";

export const companySegments = {
  ECOMMERCE: "E-commerce", SAAS: "Software e SaaS", MARKETPLACE: "Marketplace",
  SERVICOS: "Serviços", FINTECH: "Fintech", OUTRO: "Outro",
} as const;
export const companySizes = {
  "1-10": "1 a 10 pessoas", "11-50": "11 a 50 pessoas", "51-200": "51 a 200 pessoas", "200+": "Mais de 200 pessoas",
} as const;

export const companySegmentSchema = z.enum(Object.keys(companySegments) as (keyof typeof companySegments)[]);
export const companySizeSchema = z.enum(Object.keys(companySizes) as (keyof typeof companySizes)[]);

const text = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\p{Cc}\p{Cf}]+$/u);
export const companyProfileSchema = z.strictObject({
  legalName: text(150), tradeName: text(150).nullable(),
  segment: companySegmentSchema.nullable(), companySize: companySizeSchema.nullable(),
  website: text(250).pipe(z.url({ protocol: /^https?$/, hostname: z.regexes.domain }).refine((value) => {
    try {
      const url = new URL(value);
      return !url.username && !url.password;
    } catch { return false; }
  })).nullable(),
  contactName: text(150).nullable(), contactRole: text(100).nullable(),
  contactEmail: z.email().max(254).nullable(), contactPhone: z.string().regex(/^\+55[1-9]\d{9,10}$/).nullable(),
});
