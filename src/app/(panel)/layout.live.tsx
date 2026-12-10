import type { ReactNode } from "react";
import { MerchantPanel } from "@/components/layout/merchant-panel";
import { readPixSplitNavigation } from "@/lib/server/pix-split";
import { loadPanelUser } from "@/lib/server/session";

export default async function MerchantLayout({ children }: { children: ReactNode }) {
  const user = await loadPanelUser(true);
  if (!user || user.role === "ADMIN") return children;
  const split = user.role === "MERCHANT" ? await readPixSplitNavigation() : undefined;
  return <MerchantPanel user={user} showPixSplit={split?.available} pixSplitInvites={split?.pendingInvites}>{children}</MerchantPanel>;
}
