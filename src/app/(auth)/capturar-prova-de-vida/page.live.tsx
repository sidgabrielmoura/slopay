import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { developmentFeaturesEnabled } from "@/config/development";
import { MobileLivenessCapture } from "@/features/account-validation/components/mobile-liveness-capture";

export const metadata: Metadata = { title: "Prova de vida", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function LivenessCapturePage() {
  if (!developmentFeaturesEnabled()) notFound();
  return <MobileLivenessCapture />;
}
