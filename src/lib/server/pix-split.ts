import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";
import { pixSplitScreensEnabled } from "@/config/development";
import { splitList } from "@/features/pix-split/pix-split";
import { requestBackend } from "./auth-backend";
import { accessCookie } from "./session";

const navigationSchema = splitList.pick({ companyId: true, recipients: true, pendingReceivedCount: true, availability: true });

/** Whether the split screens are available to this session and how many received invites wait for acceptance. */
export const readPixSplitNavigation = cache(async (): Promise<{ available: boolean; pendingInvites: number }> => {
  const unavailable = { available: false, pendingInvites: 0 };
  if (!pixSplitScreensEnabled()) return unavailable;
  const accessToken = (await cookies()).get(accessCookie)?.value;
  if (!accessToken) return unavailable;

  try {
    const response = await requestBackend("/merchant/pix-split", { method: "GET", accessToken });
    if (!response.ok) return unavailable;

    const result = navigationSchema.safeParse(await response.json());
    if (!result.success || result.data.availability?.enabled !== true) return unavailable;
    const { companyId, recipients, pendingReceivedCount } = result.data;
    // Older backends omit the count; the first page then gives a lower bound.
    const pendingInvites = pendingReceivedCount ?? recipients.filter(recipient =>
      recipient.recipientCompanyId === companyId && recipient.issuerCompanyId !== companyId && recipient.status === "PENDING").length;
    return { available: true, pendingInvites };
  } catch {
    return unavailable;
  }
});

export async function isPixSplitAvailable() {
  return (await readPixSplitNavigation()).available;
}
