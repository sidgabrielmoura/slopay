import { checkoutDraftSchema, checkoutPreviewSnapshot, type CheckoutDraft, type CheckoutExample } from "./checkout-draft";

export function readSavedCheckout(storageKey: string) {
  try {
    const stored = window.localStorage.getItem(storageKey);
    return stored ? checkoutDraftSchema.safeParse(JSON.parse(stored)).data : undefined;
  } catch {
    return undefined;
  }
}

export function readCheckoutPreview(storageKey: string) {
  try {
    const stored = window.sessionStorage.getItem(storageKey + ":preview");
    return stored ? checkoutPreviewSnapshot.safeParse(JSON.parse(stored)).data : undefined;
  } catch {
    return undefined;
  }
}

export function writeCheckoutPreview(storageKey: string, draft: CheckoutDraft, example?: CheckoutExample) {
  window.sessionStorage.setItem(storageKey + ":preview", JSON.stringify({ draft, example }));
}
