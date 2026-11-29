import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { developmentFeaturesEnabled } from "@/config/development";
import { checkoutLinksTitle } from "@/features/checkout/checkout";
import { CheckoutLinksScreen } from "@/features/checkout/checkout-links-screen";

export const metadata: Metadata = { title: checkoutLinksTitle };

export default function CheckoutLinksPage() {
  if (!developmentFeaturesEnabled()) notFound();
  return <CheckoutLinksScreen scope="checkout-demo" unavailable="O histórico e a criação estão disponíveis na conta conectada." />;
}
