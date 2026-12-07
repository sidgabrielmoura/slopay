import type { ReactNode } from "react";
import { MerchantPanel } from "@/components/layout/merchant-panel";
import { isPixSplitAvailable } from "@/lib/server/pix-split";
import { loadPanelUser } from "@/lib/server/session";

export default async function MerchantLayout({ children }: { children: ReactNode }) {
  const user = await loadPanelUser(true);
  if (!user || user.role === "ADMIN") return children;
  const showPixSplit = user.role === "MERCHANT" && await isPixSplitAvailable();
  return <MerchantPanel user={user} showPixSplit={showPixSplit}>{children}</MerchantPanel>;
}
