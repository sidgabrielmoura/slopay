"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkoutPath } from "./checkout";
import type { CheckoutDraft, CheckoutExample, CheckoutPaymentMethod, CheckoutServerDesign } from "./checkout-draft";
import { CheckoutPreview } from "./checkout-preview";
import { readCheckoutPreview, readSavedCheckout } from "./checkout-storage";

export function CheckoutPreviewPage({ storageKey, initialDraft, example, sessionAction, serverDesign, cardCheckoutAvailable }: {
  storageKey: string;
  initialDraft: CheckoutDraft;
  example?: CheckoutExample;
  sessionAction?: ReactNode;
  serverDesign?: CheckoutServerDesign;
  cardCheckoutAvailable?: boolean;
}) {
  const [draft, setDraft] = useState(initialDraft);
  const [previewExample, setPreviewExample] = useState(example);
  const [simulated, setSimulated] = useState<{ method: CheckoutPaymentMethod; settledAt: string } | null>(null);

  useEffect(() => {
    const preview = readCheckoutPreview(storageKey);
    const restored = preview?.draft ?? (serverDesign === "saved" ? undefined : readSavedCheckout(storageKey));
    if (restored) setDraft(restored);
    const restoredExample = preview?.example;
    if (restoredExample) setPreviewExample((current) => current && restoredExample);
  }, [storageKey, serverDesign]);

  return (
    <main className="flex min-h-dvh min-w-0 flex-col">
      <CheckoutPreview draft={draft} example={previewExample} stage={simulated ? "confirmation" : "payment"} cardCheckoutAvailable={cardCheckoutAvailable}
        toolbar={<div className="border-b border-border bg-background">
          <div className="mx-auto flex min-h-13 max-w-6xl flex-wrap items-center justify-between gap-x-3 px-3 sm:px-6">
            <Button asChild variant="ghost" className="h-11 px-2 text-muted-foreground">
              <Link href={checkoutPath} prefetch={false}>
                <ArrowLeft aria-hidden="true" /> Voltar à personalização
              </Link>
            </Button>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="py-2 text-xs text-muted-foreground">{example ? "Prévia · Simulação" : "Prévia"}</span>
              {sessionAction}
            </div>
          </div>
        </div>}
        simulation={previewExample ? {
          settledAt: simulated?.settledAt ?? null,
          method: simulated?.method,
          onConfirm: (method) => setSimulated((current) => current ?? { method, settledAt: new Date().toISOString() }),
        } : undefined} />
    </main>
  );
}
