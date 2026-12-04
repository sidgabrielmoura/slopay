/**
 * Cloudflare Turnstile contract shared by the browser widget and the BFF routes.
 * The backend validates the token; the frontend only collects and forwards it.
 */
export const turnstileHeader = "X-Turnstile-Token";
export const turnstileOrigin = "https://challenges.cloudflare.com";
export const turnstileScriptUrl = turnstileOrigin + "/turnstile/v0/api.js";
export const turnstileBackendTimeoutMs = 15_000;

/** Public sitekey. Without it the widget is not rendered and no header is sent. */
export const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || undefined;

/** Widget `action` per protected backend route. */
export type TurnstileAction = "register" | "login" | "forgot_password" | "reset_password" | "checkout_pix" | "checkout_card";

export const turnstileChallengeMessage = "Confirme que você não é um robô e tente de novo.";
export const turnstileUnavailableMessage = "A verificação de segurança está indisponível. Tente em instantes.";

/** Messages for the backend Turnstile codes, preferred over the response text. */
const turnstileMessages: Record<string, string> = {
  TURNSTILE_REQUIRED: turnstileChallengeMessage,
  TURNSTILE_REJECTED: turnstileChallengeMessage,
  TURNSTILE_UNAVAILABLE: turnstileUnavailableMessage,
};

export function turnstileMessage(code: string | undefined) {
  return code && Object.hasOwn(turnstileMessages, code) ? turnstileMessages[code] : undefined;
}

/** Accepts only a printable ASCII token of up to 2048 characters; anything else is not forwarded. */
export function validTurnstileToken(value: string | null | undefined) {
  return value && /^[\x21-\x7E]{1,2048}$/.test(value) ? value : undefined;
}
