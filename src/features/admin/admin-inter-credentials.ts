import { z } from "zod";

const pem = (label: string) => new RegExp(`^-----BEGIN ${label}-----\\r?\\n[A-Za-z0-9+/=\\r\\n]+-----END ${label}-----\\s*$`);
export const poolCredentialBodyMaxBytes = 56_000;

export const interCredentialsSchema = z.strictObject({
  clientId: z.string().trim().regex(/^[A-Za-z0-9_-]{8,128}$/),
  clientSecret: z.string().regex(/^[!-~]{8,256}$/),
  certificate: z.string().max(16_384).regex(pem("CERTIFICATE")),
  privateKey: z.string().max(16_384).refine(value =>
    pem("PRIVATE KEY").test(value) || pem("RSA PRIVATE KEY").test(value) || pem("EC PRIVATE KEY").test(value)),
  // Only when the integration is linked to more than one checking account: digits with the check digit.
  contaCorrente: z.string().regex(/^[1-9]\d{0,19}$/).optional(),
});

export type InterField = "walletId" | "clientId" | "clientSecret" | "certificate" | "privateKey" | "contaCorrente";
export const interPemMaxBytes = 16_384;

export const interFieldMessages: Record<InterField, string> = {
  walletId: "Informe a chave Pix aleatória (EVP) da conta no formato UUID.",
  clientId: "Informe o Client ID da integração do Inter.",
  clientSecret: "Informe o Client Secret da integração do Inter.",
  certificate: "Selecione o certificado .crt da integração, em PEM e com até 16 KB.",
  privateKey: "Selecione a chave privada .key da integração, em PEM e com até 16 KB.",
  contaCorrente: "Informe só os números da conta corrente, com o dígito e sem zeros à esquerda.",
};

export class InterFieldError extends Error {
  constructor(readonly field: InterField) {
    super(interFieldMessages[field]);
  }
}

async function readPem(form: FormData, field: "certificate" | "privateKey", extension: RegExp) {
  const file = form.get(field);
  if (!(file instanceof File) || !extension.test(file.name) || file.size === 0 || file.size > interPemMaxBytes) {
    throw new InterFieldError(field);
  }
  const text = (await file.text().catch(() => "")).replace(/^\uFEFF/, "").trimStart();
  if (!text.startsWith("-----BEGIN")) throw new InterFieldError(field);
  return text;
}

/** Reads the Inter credential fields. The PEM contents stay in memory and are never logged. */
export async function readInterWalletCredentials(form: FormData) {
  const contaCorrente = String(form.get("contaCorrente") ?? "").replace(/\D/g, "");
  return {
    clientId: String(form.get("clientId") ?? "").trim(),
    clientSecret: String(form.get("clientSecret") ?? ""),
    certificate: await readPem(form, "certificate", /\.(crt|pem)$/i),
    privateKey: await readPem(form, "privateKey", /\.(key|pem)$/i),
    contaCorrente: contaCorrente || undefined,
  };
}

/** Field to highlight for a schema issue inside the `inter` object. */
export function interFieldFromIssue(key: PropertyKey | undefined): InterField {
  return key === "clientSecret" || key === "certificate" || key === "privateKey" || key === "contaCorrente" ? key : "clientId";
}

/** Messages for the backend codes, used when the response carries no message of its own. */
export const interErrorMessages: Record<string, string> = {
  INTER_INVALID_CREDENTIALS: "O Inter recusou o Client ID ou o Client Secret. Confira as credenciais da integração.",
  INTER_INVALID_CERTIFICATE: "O certificado ou a chave privada não são válidos, ou não pertencem à mesma integração. Use o par .crt e .key baixado na integração.",
  INTER_CERTIFICATE_EXPIRED: "O certificado da integração está vencido. Renove a integração no Inter e envie o novo par .crt e .key.",
  INTER_CERTIFICATE_REJECTED: "O Inter recusou o certificado. Confira se ele está vigente e pertence a esta integração.",
  INTER_INSUFFICIENT_SCOPES: "A integração do Inter não tem todas as permissões necessárias.",
  INTER_VERIFICATION_UNAVAILABLE: "O Inter está indisponível para verificar a carteira. Tente novamente em instantes.",
  INTER_WALLET_TERMS_REQUIRED: "Informe as tarifas contratadas no Inter para recebimento e saque.",
  INTER_WEBHOOK_REQUIRED: "Configure o endereço mTLS do Inter no servidor para habilitar a carteira.",
  INTER_WEBHOOK_REJECTED: "O Inter recusou o webhook. Confira o certificado mTLS do destino e as permissões de webhook da integração.",
  INTER_WEBHOOK_DIFFERENT: "A chave Pix ou a conta corrente já está vinculada a outro webhook no Inter.",
  INTER_WEBHOOK_UNAVAILABLE: "O Inter está temporariamente indisponível para configurar o webhook.",
  INTER_WALLET_ACCOUNT_CHANGED: "Use credenciais vinculadas à mesma conta corrente da carteira.",
};
