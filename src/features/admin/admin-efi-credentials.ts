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

/** Fallback messages for the backend codes, used when the response carries no message of its own. */
export const efiErrorMessages: Record<string, string> = {
  EFI_WEBHOOK_REQUIRED: "Configure o endereço mTLS da Efí no servidor.",
  EFI_WEBHOOK_DIFFERENT: "A chave Pix já está vinculada a outro webhook na Efí.",
  EFI_WEBHOOK_REJECTED: "A Efí recusou o cadastro do webhook. Confira o certificado e o endpoint mTLS.",
  EFI_CERTIFICATE_REJECTED: "A Efí recusou o certificado da carteira. Confira se o arquivo e a senha são de Produção.",
  EFI_INSUFFICIENT_SCOPES: "Confira as permissões da aplicação na Efí, incluindo Consultar e Alterar Webhooks.",
};
