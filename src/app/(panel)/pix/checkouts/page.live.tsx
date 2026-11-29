import type { Metadata } from "next";
import { PanelHeading } from "@/components/layout/merchant-panel";
import { checkoutPath, checkoutTitle } from "@/features/checkout/checkout";
import { requireCheckoutAccess } from "@/features/checkout/checkout-access";
import { CheckoutEditor } from "@/features/checkout/checkout-editor";

export const metadata: Metadata = { title: checkoutTitle };

export default async function CheckoutPage() {
  const { storageKey, initialDraft, example, serverDesign, linkLimitInCents,
    pixCheckoutAvailable, cardCheckoutAvailable, cardLimitInCents, sandbox } = await requireCheckoutAccess(checkoutPath);

  return (
    <CheckoutEditor key={storageKey} storageKey={storageKey} initialDraft={initialDraft} example={example} serverDesign={serverDesign}
      linkLimitInCents={linkLimitInCents} pixCheckoutAvailable={pixCheckoutAvailable} cardCheckoutAvailable={cardCheckoutAvailable}
      cardLimitInCents={cardLimitInCents} sandbox={sandbox}
      heading={<PanelHeading title={checkoutTitle} />} />
  );
}
