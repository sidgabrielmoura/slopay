import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { developmentFeaturesEnabled } from "@/config/development";
import { demoCheckout } from "@/features/checkout/checkout-access";
import { CheckoutPreviewPage } from "@/features/checkout/checkout-preview-page";

export const metadata: Metadata = {
  title: "Prévia do checkout",
  robots: { index: false, follow: false },
};

export default function PreviewPage() {
  if (!developmentFeaturesEnabled()) notFound();
  return <CheckoutPreviewPage {...demoCheckout} />;
}
