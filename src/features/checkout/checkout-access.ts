import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { developmentFeaturesEnabled } from "@/config/development";
import { requestBackend } from "@/lib/server/auth-backend";
import { accessCookie, requireSession } from "@/lib/server/session";
import { checkoutLinksPath, checkoutPath, checkoutPreviewPath } from "./checkout";
import { defaultCheckoutDraft, type CheckoutDraft, type CheckoutExample } from "./checkout-draft";
import { checkoutDesignResponse } from "./checkout-gateway";

export const demoCheckout: { storageKey: string; initialDraft: CheckoutDraft; example: CheckoutExample; cardCheckoutAvailable: boolean } = {
  storageKey: "slopay:checkout-demo:draft:v1",
  initialDraft: defaultCheckoutDraft,
  cardCheckoutAvailable: true,
  example: {
    chargeTitle: "Consultoria de marca", amountInCents: 14_990, payerName: "Marina Costa",
    adjustments: { serviceFeeInCents: 99, discountInCents: 500 },
  },
};

export async function requireCheckoutAccess(path: typeof checkoutPath | typeof checkoutPreviewPath | typeof checkoutLinksPath) {
  const user = await requireSession(path, { operations: true });
  if (user.role === "ADMIN") redirect("/admin");
  if (user.role !== "MERCHANT") redirect("/inicio");

  const storageKey = "slopay:checkout-draft:v1:" + (user.merchantId ?? user.id) +
    (user.support ? ":support:" + user.support.id : "");
  const checkout = await loadSavedDesign();
  const design = checkout?.design;
  const development = developmentFeaturesEnabled();
  const sandbox = checkout?.sandbox === true;

  return {
    user,
    storageKey,
    initialDraft: design ?? defaultCheckoutDraft,
    serverDesign: design === undefined ? "unavailable" as const : design ? "saved" as const : "empty" as const,
    linkLimitInCents: sandbox && !development ? null : checkout?.linkLimitInCents,
    pixCheckoutAvailable: checkout?.pixCheckoutAvailable,
    cardCheckoutAvailable: (!sandbox || development) && checkout?.cardCheckoutAvailable === true,
    cardLimitInCents: checkout?.cardLimitInCents,
    sandbox: development && sandbox,
    example: development ? demoCheckout.example : undefined,
  };
}

async function loadSavedDesign() {
  const accessToken = (await cookies()).get(accessCookie)?.value;
  if (!accessToken) return undefined;
  try {
    const response = await requestBackend("/merchant/checkout/design", { method: "GET", accessToken });
    if (response.ok) return checkoutDesignResponse.safeParse(await response.json()).data;
    await response.body?.cancel().catch(() => undefined);
  } catch {
    return undefined;
  }
}
