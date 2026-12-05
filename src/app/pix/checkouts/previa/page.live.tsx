import type { Metadata } from "next";
import { SupportAccessControl } from "@/features/admin/components/support-access-control";
import { SessionMonitor } from "@/features/auth/components/session-monitor";
import { checkoutPreviewPath } from "@/features/checkout/checkout";
import { requireCheckoutAccess } from "@/features/checkout/checkout-access";
import { CheckoutPreviewPage } from "@/features/checkout/checkout-preview-page";

export const metadata: Metadata = {
  title: "Prévia do checkout",
  robots: { index: false, follow: false },
};

export default async function PreviewPage() {
  const { user, storageKey, initialDraft, example, serverDesign, cardCheckoutAvailable } = await requireCheckoutAccess(checkoutPreviewPath);

  return <>
    <SessionMonitor />
    <CheckoutPreviewPage key={storageKey} storageKey={storageKey} initialDraft={initialDraft} example={example} serverDesign={serverDesign}
      cardCheckoutAvailable={cardCheckoutAvailable}
      sessionAction={user.support && <SupportAccessControl session={user.support} />} />
  </>;
}
