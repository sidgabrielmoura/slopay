import { z } from "zod";
import { cleanDocument, isValidCNPJ, isValidCPF } from "@/lib/validators";

export const checkoutPayerSchema = z.strictObject({
  name: z.string().trim().min(3, "Informe o nome completo.").max(100)
    .refine((name) => !/[\p{Cc}\p{Cf}]/u.test(name), "Confira o nome informado."),
  email: z.string().trim().max(254, "Confira o e-mail informado.").pipe(z.email("Informe um e-mail válido.")),
  phone: z.string().regex(/^\+55[1-9]\d(?:[2-5]\d{7}|9\d{8})$/, "Informe um telefone brasileiro com DDD."),
  document: z.string().refine(
    (value) => /^\d{11}$/.test(value) ? isValidCPF(value) : /^[A-Z0-9]{12}\d{2}$/.test(value) && isValidCNPJ(value),
    "Informe um CPF ou CNPJ válido.",
  ),
});
export type CheckoutPayer = z.infer<typeof checkoutPayerSchema>;
const checkoutCpfPayerSchema = checkoutPayerSchema.extend({
  document: z.string().regex(/^\d{11}$/, "Informe um CPF válido.").refine(isValidCPF, "Informe um CPF válido."),
});

export function readCheckoutPayer(form: FormData, payerCpfRequired = false) {
  const phone = cleanDocument(String(form.get("phone") ?? ""));
  const schema = payerCpfRequired ? checkoutCpfPayerSchema : checkoutPayerSchema;
  return schema.safeParse({
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    phone: "+" + (/^55\d{10,11}$/.test(phone) ? phone : "55" + phone),
    document: String(form.get("document") ?? "").replace(/[./\s-]/g, "").toUpperCase(),
  });
}
