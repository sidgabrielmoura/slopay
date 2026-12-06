import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { MerchantPanel } from "@/components/layout/merchant-panel";
import { developmentFeaturesEnabled, pixSplitScreensEnabled } from "@/config/development";
import { PixSplitScreen } from "@/features/pix-split/pix-split-screen";
import { pixSplitPath } from "@/features/pix-split/pix-split";
import { requireSession } from "@/lib/server/session";
import { canActInSupport } from "@/lib/support-scope";

export const metadata: Metadata = { title: "Split de pagamentos" };

export default async function PixSplitPage() {
  if (!pixSplitScreensEnabled()) notFound();
  const user = await requireSession(pixSplitPath, { operations: true });
  if (user.role === "ADMIN") redirect("/admin");
  if (user.role !== "MERCHANT") notFound();
  return <MerchantPanel user={user}>
    <PixSplitScreen key={user.support?.id ?? user.id} merchantId={user.id} supportId={user.support?.id}
      canManage={canActInSupport(user.support, "split")} sandbox={developmentFeaturesEnabled()} />
  </MerchantPanel>;
}
