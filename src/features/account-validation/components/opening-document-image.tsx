"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { ImageLoadingSurface } from "@/components/ui/image-loading";
import { cn } from "@/lib/utils";

export function OpeningDocumentImage({ src, alt, compact, className, onReady }: {
  src: string; alt: string; compact?: boolean; className?: string; onReady?: () => void;
}) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  return (
    <ImageLoadingSurface state={state}
      className={cn("w-full overflow-hidden rounded-lg border border-border bg-background", compact ? "h-36" : "h-[min(53dvh,30rem)]", className)}
      fallback={<span role="status" className="flex min-w-0 items-center gap-2 p-2 text-sm text-muted-foreground sm:p-4">
        <ImageOff size={16} aria-hidden="true" className="shrink-0" />Não foi possível abrir a imagem.
      </span>}>
      <img src={src} alt={alt} className="size-full object-contain p-2" referrerPolicy="no-referrer"
        onLoad={() => { setState("ready"); onReady?.(); }} onError={() => setState("error")} />
    </ImageLoadingSurface>
  );
}
