import { z } from "zod";

export const efiCredentialsSchema = z.strictObject({
  clientId: z.string().trim().regex(/^[\x21-\x39\x3b-\x7e]{1,256}$/),
  clientSecret: z.string().regex(/^[!-~]{1,256}$/),
  certificate: z.string().min(4).max(32_768).regex(/^[A-Za-z0-9+/]+={0,2}$/),
  certificatePassword: z.string().max(256).optional(),
});

export async function readEfiWalletCredentials(form: FormData) {
  const file = form.get("certificate");
  if (!(file instanceof File) || !/\.(p12|pfx)$/i.test(file.name) || file.size === 0 || file.size > 24_576) {
    throw new Error("Selecione um certificado da Efí em .p12 ou .pfx, de até 24 KB.");
  }
  try {
    const certificate = btoa(String.fromCharCode(...new Uint8Array(await file.arrayBuffer())));
    return { clientId: form.get("clientId"), clientSecret: form.get("clientSecret"),
      certificate, certificatePassword: form.get("certificatePassword") || undefined };
  } catch {
    throw new Error("Não foi possível ler o certificado. Selecione o arquivo novamente.");
  }
}
