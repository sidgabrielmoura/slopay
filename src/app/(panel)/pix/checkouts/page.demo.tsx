import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PanelHeading } from "@/components/layout/merchant-panel";
import { developmentFeaturesEnabled } from "@/config/development";
import { checkoutTitle } from "@/features/checkout/checkout";
import { demoCheckout } from "@/features/checkout/checkout-access";
import { CheckoutEditor } from "@/features/checkout/checkout-editor";

export const metadata: Metadata = { title: checkoutTitle };

export default function CheckoutPage() {
  if (!developmentFeaturesEnabled()) notFound();

  return (
    <CheckoutEditor {...demoCheckout}
      heading={<PanelHeading title={checkoutTitle} />} />
  );
}
