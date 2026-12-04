import { z } from "zod";

/**
 * Payment providers known by the frontend. Adding a provider starts here:
 * the code, its label and, when they apply, its receipt, limits and webhook rules.
 * Credential fields stay in each provider's own form module.
 */
export const walletProviderCodes = ["ASAAS", "EFI", "INTER", "MERCADO_PAGO", "PAGBANK", "WOOVI"] as const;
export const walletProviderSchema = z.enum(walletProviderCodes);
export type WalletProviderCode = z.infer<typeof walletProviderSchema>;

export const walletProviderLabels: Record<WalletProviderCode, string> = {
  ASAAS: "Asaas", EFI: "Efí", INTER: "Inter", MERCADO_PAGO: "Mercado Pago", PAGBANK: "PagBank", WOOVI: "Woovi",
};

/** Providers whose receipt and withdrawal fees come from the contract typed in the wallet controls. */
export const contractFeeProviders = ["EFI", "INTER", "MERCADO_PAGO", "PAGBANK", "WOOVI"] as const satisfies readonly WalletProviderCode[];

/** Providers whose webhooks arrive through the mTLS proxy configured on the server. */
export const mtlsWebhookProviders = ["EFI", "INTER"] as const satisfies readonly WalletProviderCode[];

export function providerIn(list: readonly WalletProviderCode[], provider: WalletProviderCode | undefined) {
  return provider !== undefined && list.includes(provider);
}

/** Returns the provider for a known code and `undefined` for anything else, never a default provider. */
export function parseWalletProvider(value: unknown): WalletProviderCode | undefined {
  return walletProviderSchema.safeParse(value).data;
}

/** Providers that authorize each withdrawal synchronously through a validation webhook. */
export const providersWithWithdrawalValidation = ["ASAAS"] as const satisfies readonly WalletProviderCode[];

/** URL segment of a provider in webhook paths: lowercase, with hyphens (`MERCADO_PAGO` → `mercado-pago`). */
export function providerWebhookSegment(code: WalletProviderCode) {
  return code.toLowerCase().replaceAll("_", "-");
}

function providerSegments(providers: readonly WalletProviderCode[]) {
  return providers.map(providerWebhookSegment).join("|");
}

const uuidPath = "[0-9a-f-]{36}";

/** Matches `/webhooks/<provider>/<scope>/<uuid><suffix>` for the given providers, in lowercase. */
export function providerWebhookPathSchema(scope: string, {
  providers = walletProviderCodes, suffix = "",
}: { providers?: readonly WalletProviderCode[]; suffix?: string } = {}) {
  return z.string().regex(new RegExp(`^\\/webhooks\\/(?:${providerSegments(providers)})\\/${scope}\\/${uuidPath}${suffix}$`));
}

type OfficialReceiptRule = { hosts: readonly string[]; path: RegExp };

/** Official receipt links accepted per provider: HTTPS on a listed host, no port, credentials or query. */
export const officialReceiptRules: Partial<Record<WalletProviderCode, OfficialReceiptRule>> = {
  ASAAS: {
    hosts: ["asaas.com", "www.asaas.com", "sandbox.asaas.com"],
    path: /^(?:\/comprovantes\/[A-Za-z0-9_-]+|\/\d{3}\/comprovantes\/h\/(?:[A-Za-z0-9_+=-]|%2[BbFf]|%3[Dd])+)\/?$/,
  },
};

export function isOfficialReceiptUrl(value: string, provider?: WalletProviderCode) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password || url.search || url.hash) return false;
  // URL normalizes host and path; compare against the original text so casing and encoding keep the exact rule.
  const origin = "https://" + url.hostname;
  if (!value.startsWith(origin)) return false;
  const path = value.slice(origin.length);
  const rules = provider ? [officialReceiptRules[provider]] : Object.values(officialReceiptRules);
  return rules.some(rule => rule !== undefined && rule.hosts.includes(url.hostname) && rule.path.test(path));
}

/** Help articles explaining where each provider shows the account's Pix limits. */
export const providerLimitsHelp: Partial<Record<WalletProviderCode, string>> = {
  ASAAS: "https://central.ajuda.asaas.com/hc/pt-br/articles/32013199501723-Como-consultar-meus-limites-Pix",
};
