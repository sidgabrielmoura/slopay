"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconSwap, TextMorph } from "@/components/ui/transitions";
import { cn } from "@/lib/utils";

/** Webhook address with a copy button whose icon and label confirm the copy for two seconds. */
export function CopyableAddress({ id, value, copiedMessage = "Endereço do webhook copiado.", compact }: {
  id: string; value: string; copiedMessage?: string; compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopyError("");
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyError("O navegador bloqueou a cópia. Selecione o endereço e copie manualmente.");
    }
  }

  return (
    <div className="grid min-w-0 gap-2 text-sm">
      <div className="flex min-w-0 items-center gap-2">
        <code id={id} className={cn("min-w-0 flex-1 select-all whitespace-pre-wrap wrap-anywhere rounded-md border border-border bg-muted/40 text-xs",
          compact ? "px-2 py-1.5" : "px-3 py-2")}>{value}</code>
        <Button type="button" variant="outline" className="h-11 shrink-0" aria-describedby={id} onClick={() => void copy()}>
          <IconSwap showSecond={copied} first={<Copy className="size-4" />} second={<Check className="size-4" />} />
          <TextMorph text={copied ? "Copiado" : "Copiar"} />
        </Button>
      </div>
      <p role="status" className="sr-only">{copied ? copiedMessage : ""}</p>
      {copyError && <p role="alert" className="text-pretty text-destructive">{copyError}</p>}
    </div>
  );
}
