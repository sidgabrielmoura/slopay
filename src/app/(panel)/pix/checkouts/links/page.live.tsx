import type { Metadata } from "next";
import { checkoutLinksPath, checkoutLinksTitle } from "@/features/checkout/checkout";
import { requireCheckoutAccess } from "@/features/checkout/checkout-access";
import { checkoutMethodsForWallet } from "@/features/checkout/checkout-draft";
import type { CheckoutLinkCreation } from "@/features/checkout/checkout-link-dialog";
import { CheckoutLinksScreen } from "@/features/checkout/checkout-links-screen";
import { checkoutMinimumInstallment } from "@/features/checkout/checkout-payment-terms";
import { MIN_PIX_AMOUNT_IN_CENTS } from "@/features/pix-receive/pix-receipt";
import { canActInSupport } from "@/lib/support-scope";

export const metadata: Metadata = { title: checkoutLinksTitle };

export default async function CheckoutLinksPage() {
  const { user, storageKey, initialDraft, linkLimitInCents, cardLimitInCents,
    pixCheckoutAvailable, cardCheckoutAvailable, sandbox } = await requireCheckoutAccess(checkoutLinksPath);
  const methods = checkoutMethodsForWallet(initialDraft.paymentMethods, cardCheckoutAvailable);
  const pixLimit = linkLimitInCents ?? 0;
  const cardLimit = cardLimitInCents ?? 0;
  // Coarse gate only: the dialog validates each total against `minimumChargeInCents` from the pricing response.
  const pixReady =!methods.includes("PIX") || (pixCheckoutAvailable && pixLimit >= MIN_PIX_AMOUNT_IN_CENTS);
  const cardReady = !methods.includes("CREDIT_CARD") || (cardCheckoutAvailable && cardLimit >= checkoutMinimumInstallment);
  const canManage = canActInSupport(user.support, "payments");
  const creation: CheckoutLinkCreation | undefined = canManage && methods.length > 0 && pixReady && cardReady
    ? { pixLimit, cardLimit, methods, sandbox } : undefined;

  return <CheckoutLinksScreen key={storageKey} scope={storageKey} creation={creation}
    unavailable={canManage ? undefined : "Esta sessão de suporte precisa de acesso a pagamentos para consultar os links."}
    creationMessage={creation ? undefined : "A emissão está indisponível para os métodos de pagamento configurados nesta conta."} />;
}
