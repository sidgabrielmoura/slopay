import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MerchantPanel } from "@/components/layout/merchant-panel";
import { developmentFeaturesEnabled } from "@/config/development";
import { PixSplitScreen } from "@/features/pix-split/pix-split-screen";
import { pixSplitPath } from "@/features/pix-split/pix-split";
import { isPixSplitAvailable } from "@/lib/server/pix-split";
import { requireSession } from "@/lib/server/session";
import { canActInSupport } from "@/lib/support-scope";

export const metadata: Metadata = { title: "Split de pagamentos" };

export default async function PixSplitPage() {
  const user = await requireSession(pixSplitPath, { operations: true });
  if (user.role === "ADMIN") redirect("/admin");
  if (user.role !== "MERCHANT" || !await isPixSplitAvailable()) redirect("/inicio");
  return <MerchantPanel user={user}>
    <PixSplitScreen key={user.support?.id ?? user.id} merchantId={user.id} supportId={user.support?.id}
      canManage={canActInSupport(user.support, "split")}
      canManageInvites={canActInSupport(user.support, "splitinvites")} inSupport={Boolean(user.support)} sandbox={developmentFeaturesEnabled()} />
  </MerchantPanel>;
}
