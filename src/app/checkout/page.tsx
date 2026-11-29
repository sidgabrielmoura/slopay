import type { Metadata } from "next";
import { PublicCheckoutPage } from "@/features/checkout/public-checkout-page";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function CheckoutPage() {
  return <PublicCheckoutPage />;
}
