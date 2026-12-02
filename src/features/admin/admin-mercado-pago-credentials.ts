import { z } from "zod";

/** Sandbox only: production refuses Mercado Pago wallets. */
export const mercadoPagoCredentialsSchema = z.strictObject({
  accessToken: z.string().trim().regex(/^APP_USR-[A-Za-z0-9_-]{20,480}$/),
});

/** ID of the Mercado Pago test seller account: 1 to 19 digits, no leading zero. */
export const mercadoPagoSellerId = z.string().trim().regex(/^[1-9][0-9]{0,18}$/);

export type MercadoPagoField = "walletId" | "accessToken";

export function readMercadoPagoCredentials(form: FormData) {
  return { accessToken: String(form.get("accessToken") ?? "").trim() };
}

export const mercadoPagoFieldMessages: Record<MercadoPagoField, string> = {
  walletId: "Informe o ID numérico da conta vendedora de teste, sem zeros à esquerda.",
  accessToken: "Confira o Access Token de teste. Ele começa com APP_USR-.",
};

export const mercadoPagoCredentialsHelp =
  "Suas integrações → aplicação (Checkout Transparente, API de Orders) → selecione Teste → Credenciais. " +
  "Copie o Access Token de teste e o ID da conta vendedora de teste.";

/** Messages for the backend codes, used when the response carries no message of its own. */
export const mercadoPagoErrorMessages: Record<string, string> = {
  MERCADO_PAGO_SANDBOX_CREDENTIALS_REJECTED:
    "O Mercado Pago recusou o Access Token. Use o token de teste da conta vendedora de teste informada.",
  MERCADO_PAGO_SANDBOX_VERIFICATION_UNAVAILABLE: "O Mercado Pago está indisponível para verificar a carteira. Tente novamente em instantes.",
  INVALID_WALLET_CREDENTIALS: "Confira o Access Token e o ID da conta vendedora de teste.",
};
