import { z } from "zod";

/** Woovi account ID: 24 hexadecimal characters. Sandbox only. */
export const wooviAccountId = z.string().trim().regex(/^[A-Fa-f0-9]{24}$/);

function decodesToWooviClient(value: string) {
  try {
    return /^Client_Id_[^:\s]+:Client_Secret_\S+$/.test(atob(value));
  } catch {
    return false;
  }
}

/** AppID of a Woovi API plugin: base64 of `Client_Id_…:Client_Secret_…`. */
export const wooviCredentialsSchema = z.strictObject({
  appId: z.string().trim().max(512).regex(/^[A-Za-z0-9+/]+={0,2}$/).refine(decodesToWooviClient),
});

export type WooviField = "walletId" | "appId";

export function readWooviCredentials(form: FormData) {
  return { appId: String(form.get("appId") ?? "").trim() };
}

export const wooviFieldMessages: Record<WooviField, string> = {
  walletId: "Informe o ID da conta Woovi: 24 caracteres hexadecimais.",
  appId: "Confira o AppID. Copie o valor completo gerado em API/Plugins.",
};

export const wooviCredentialsHelp =
  "Em app.woovi-sandbox.com, API/Plugins → Nova API/Plugin, tipo API: copie o AppID. Em Contas → Detalhes da conta: copie o ID da conta.";

export const wooviWebhookInstructions =
  "Na Woovi, API/Plugins → Novo Webhook: URL pública do backend + este caminho, eventos OPENPIX:CHARGE_COMPLETED, " +
  "OPENPIX:CHARGE_EXPIRED, OPENPIX:MOVEMENT_CONFIRMED e OPENPIX:MOVEMENT_FAILED, e o cabeçalho Authorization com este token. " +
  "Ele não será mostrado de novo.";

/** Messages for the backend codes, preferred over the response text. */
export const wooviErrorMessages: Record<string, string> = {
  WOOVI_SANDBOX_CREDENTIALS_REJECTED: "A Woovi recusou o AppID. Confira se ele é da conta Sandbox informada.",
};
