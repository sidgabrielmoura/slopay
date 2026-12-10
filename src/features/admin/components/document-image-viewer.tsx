"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ExternalLink, ImageOff, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ImageLoadingSurface } from "@/components/ui/image-loading";
import { cn } from "@/lib/utils";

const minZoom = 100;
const maxZoom = 400;
const zoomStep = 25;
const keyboardPan = 40;
/** The new tab reads the blob while it loads; the address is revoked after that. */
const blobLifetimeMs = 60_000;

type Offset = { x: number; y: number };

/**
 * Document image with 25% zoom steps up to 400%, pointer drag to pan (mouse and touch) and an
 * action that opens the authenticated image in another tab through a short-lived blob address.
 */
export function DocumentImageViewer({ src, alt, className, onReady }: {
  src: string; alt: string; className?: string; onReady?: () => void;
}) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [zoom, setZoom] = useState(minZoom);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [opening, setOpening] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointerId: number; x: number; y: number; origin: Offset }>(null);
  const zoomed = zoom > minZoom;

  function clamp(next: Offset, scale = zoom / 100): Offset {
    const box = viewport.current?.getBoundingClientRect();
    if (!box) return next;
    const maxX = (box.width * (scale - 1)) / 2;
    const maxY = (box.height * (scale - 1)) / 2;
    return { x: Math.min(maxX, Math.max(-maxX, next.x)), y: Math.min(maxY, Math.max(-maxY, next.y)) };
  }

  function changeZoom(next: number) {
    const value = Math.min(maxZoom, Math.max(minZoom, next));
    setZoom(value);
    setOffset((current) => value === minZoom ? { x: 0, y: 0 } : clamp(current, value / 100));
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!zoomed || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, origin: offset };
    setDragging(true);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    setOffset(clamp({ x: current.origin.x + event.clientX - current.x, y: current.origin.y + event.clientY - current.y }));
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  function pan(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, Offset> = {
      ArrowLeft: { x: keyboardPan, y: 0 }, ArrowRight: { x: -keyboardPan, y: 0 },
      ArrowUp: { x: 0, y: keyboardPan }, ArrowDown: { x: 0, y: -keyboardPan },
    };
    if (event.key === "+" || event.key === "=") { event.preventDefault(); changeZoom(zoom + zoomStep); return; }
    if (event.key === "-") { event.preventDefault(); changeZoom(zoom - zoomStep); return; }
    if (event.key === "0") { event.preventDefault(); changeZoom(minZoom); return; }
    const move = moves[event.key];
    if (!zoomed || !move) return;
    event.preventDefault();
    setOffset((current) => clamp({ x: current.x + move.x, y: current.y + move.y }));
  }

  async function openInNewTab() {
    if (opening) return;
    setOpening(true);
    try {
      const response = await fetch(src, { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error("unavailable");
      const url = URL.createObjectURL(await response.blob());
      window.open(url, "_blank", "noopener");
      window.setTimeout(() => URL.revokeObjectURL(url), blobLifetimeMs);
    } catch {
      toast.error("Não foi possível abrir a imagem em outra guia. Tente novamente.");
    } finally {
      setOpening(false);
    }
  }

  // Window resizes change the pan limits.
  useEffect(() => {
    const resize = () => setOffset((current) => clamp(current));
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  });

  return (
    <div className="grid min-w-0 gap-2">
      <div role="toolbar" aria-label="Controles da imagem" className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Diminuir zoom"
            disabled={state !== "ready" || zoom <= minZoom} onClick={() => changeZoom(zoom - zoomStep)}>
            <Minus aria-hidden="true" className="size-4" />
          </Button>
          <Button type="button" variant="ghost" className="h-11 min-w-16 tabular-nums" aria-label={`Zoom em ${zoom}%. Voltar a 100%`}
            disabled={state !== "ready" || !zoomed} onClick={() => changeZoom(minZoom)}>
            <output aria-live="polite">{zoom}%</output>
          </Button>
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Aumentar zoom"
            disabled={state !== "ready" || zoom >= maxZoom} onClick={() => changeZoom(zoom + zoomStep)}>
            <Plus aria-hidden="true" className="size-4" />
          </Button>
        </div>
        <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Abrir imagem em outra guia"
          title="Abrir imagem em outra guia" disabled={state !== "ready" || opening} onClick={() => void openInNewTab()}>
          <ExternalLink aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <ImageLoadingSurface state={state}
        className={cn("w-full overflow-hidden rounded-lg border border-border bg-background h-[min(53dvh,30rem)]", className)}
        fallback={<span role="status" className="flex min-w-0 items-center gap-2 p-2 text-sm text-muted-foreground sm:p-4">
          <ImageOff size={16} aria-hidden="true" className="shrink-0" />Não foi possível abrir a imagem.
        </span>}>
        <div ref={viewport} tabIndex={state === "ready" ? 0 : -1} onKeyDown={pan}
          aria-label={zoomed ? "Imagem ampliada. Arraste ou use as setas para se deslocar." : undefined}
          className={cn("size-full overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
            zoomed ? dragging ? "cursor-grabbing touch-none" : "cursor-grab touch-none" : undefined)}
          onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
          <img src={src} alt={alt} draggable={false} referrerPolicy="no-referrer"
            className={cn("size-full select-none object-contain p-2", !dragging && "motion-safe:transition-transform motion-safe:duration-200")}
            style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom / 100})` }}
            onLoad={() => { setState("ready"); onReady?.(); }} onError={() => setState("error")} />
        </div>
      </ImageLoadingSurface>
    </div>
  );
}
