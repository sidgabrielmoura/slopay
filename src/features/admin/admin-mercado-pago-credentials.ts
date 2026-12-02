import { z } from "zod";

/** Webhook secret of a Mercado Pago application. */
export const mercadoPagoWebhookSecret = z.string().trim().regex(/^[A-Za-z0-9_-]{16,256}$/);

export const mercadoPagoCredentialsSchema = z.strictObject({
  accessToken: z.string().trim().regex(/^APP_USR-[A-Za-z0-9_-]{20,480}$/),
  // Optional: without it the wallet confirms payments only by polling.
  webhookSecret: mercadoPagoWebhookSecret.optional(),
});

export const mercadoPagoLiveCredentialsSchema = mercadoPagoCredentialsSchema.extend({
  payoutAccessToken: mercadoPagoCredentialsSchema.shape.accessToken.optional(),
  regenerateSigningKey: z.boolean().optional(),
});

/** ID of the Mercado Pago test seller account: 1 to 19 digits, no leading zero. */
export const mercadoPagoSellerId = z.string().trim().regex(/^[1-9][0-9]{0,18}$/);

export type MercadoPagoField = "walletId" | "accessToken" | "webhookSecret";

export function readMercadoPagoCredentials(form: FormData) {
  const webhookSecret = String(form.get("webhookSecret") ?? "").trim();
  return { accessToken: String(form.get("accessToken") ?? "").trim(), ...(webhookSecret && { webhookSecret }) };
}

export const mercadoPagoFieldMessages: Record<MercadoPagoField, string> = {
  walletId: "Informe o ID numérico da conta vendedora de teste, sem zeros à esquerda.",
  accessToken: "Confira o Access Token de teste. Ele começa com APP_USR-.",
  webhookSecret: "Confira a assinatura secreta: de 16 a 256 letras, números, hífens ou sublinhados.",
};

export const mercadoPagoWebhookHelp =
  "Suas integrações → aplicação → Configuração de webhooks → Teste. Marque Pedidos comerciais, informe a URL do webhook desta carteira e salve. " +
  "Copie a assinatura secreta gerada. Sem ela, a carteira confere os pagamentos só por consulta.";

export const mercadoPagoWebhookSecretChangeHelp =
  "Copie a assinatura secreta em Suas integrações → aplicação → Configuração de webhooks → Teste. " +
  "Se você redefinir a assinatura no painel, informe a nova aqui.";

export const mercadoPagoPublicUrlNotice =
  "O Mercado Pago precisa de uma URL HTTPS pública; em localhost os avisos não chegam e o Slopay confere por consulta.";

export const mercadoPagoCredentialsHelp =
  "Suas integrações → aplicação (Checkout Transparente, API de Orders) → selecione Teste → Credenciais. " +
  "Copie o Access Token de teste e o ID da conta vendedora de teste.";

/** Messages for the backend codes, used when the response carries no message of its own. */
export const mercadoPagoErrorMessages: Record<string, string> = {
  MERCADO_PAGO_SANDBOX_CREDENTIALS_REJECTED:
    "O Mercado Pago recusou o Access Token. Use o token de teste da conta vendedora de teste informada.",
  MERCADO_PAGO_SANDBOX_VERIFICATION_UNAVAILABLE: "O Mercado Pago está indisponível para verificar a carteira. Tente novamente em instantes.",
  POOL_WEBHOOK_SECRET_UNSUPPORTED: "Somente carteiras Mercado Pago usam assinatura secreta de webhook.",
  INVALID_WALLET_CREDENTIALS: "Confira o Access Token e o ID da conta vendedora de teste.",
};
