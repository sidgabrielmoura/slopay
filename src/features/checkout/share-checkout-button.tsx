"use client";

import { useRef, useState } from "react";
import { Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingIndicator, OperationFailure } from "@/components/ui/loading-indicator";
import { copyShareLink } from "@/lib/copy-share-link";
import { usePreferences } from "@/providers/preferences-provider";
import { publicCheckoutPath } from "./checkout";
import { createCheckoutLink } from "./checkout-gateway";

export function ShareCheckoutButton({ operationId }: { operationId: string }) {
  const { hideValues, preferencesReady } = usePreferences();
  const lock = useRef(false);
  const [link, setLink] = useState<{ url: string; expiresAt: string }>();
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function copy() {
    if (lock.current || !preferencesReady || hideValues) return;
    lock.current = true;
    setBusy(true);
    setError("");
    const request = link && Date.parse(link.expiresAt) > Date.now() ? Promise.resolve(link)
      : createCheckoutLink(operationId).then(({ shareToken, expiresAt }) => ({
        url: new URL(publicCheckoutPath + "#" + shareToken, window.location.origin).href, expiresAt,
      }));
    try {
      const [result, copied] = await Promise.all([request, copyShareLink(request.then(({ url }) => url))]);
      setLink(result);
      setManual(!copied);
      if (copied) toast.success("Link do checkout copiado.");
    } catch (failure) {
      setManual(false);
      setError(failure instanceof Error ? failure.message : "Não foi possível gerar o link do checkout.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (hideValues) return null;
  return (
    <div className="grid min-w-0 gap-2">
      <Button type="button" variant="outline" className="h-11" onClick={() => void copy()}
        aria-busy={busy} disabled={busy || !preferencesReady}>
        {busy ? <LoadingIndicator /> : <Link2 aria-hidden="true" />}
        {busy ? "Preparando link…" : "Copiar link do checkout"}
      </Button>
      {manual && link && (
        <Input aria-label="Link do checkout" readOnly value={link.url} className="h-11 min-w-0"
          onFocus={(event) => event.currentTarget.select()} />
      )}
      {error && <OperationFailure message={error} />}
    </div>
  );
}
