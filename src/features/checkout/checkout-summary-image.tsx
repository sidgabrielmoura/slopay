"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import Image from "next/image";
import { CirclePlus, Maximize, Minimize, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageLoadingSurface } from "@/components/ui/image-loading";
import { OperationFailure } from "@/components/ui/loading-indicator";
import { cn } from "@/lib/utils";
import { checkoutImageMimeTypes, checkoutPhotoFileMaxBytes, checkoutSummaryImageMaxBytes,
  type CheckoutSummaryImageFit } from "./checkout-draft";
import styles from "./checkout-editor.module.css";

const imageFrame = "aspect-video w-full rounded-xl border border-border";
const imageAction = "size-8 rounded-md pointer-coarse:size-11";
const renderMaxLength = Math.ceil(checkoutSummaryImageMaxBytes / 3) * 4 + 32;

async function preparePhoto(file: File) {
  if (!checkoutImageMimeTypes.some((type) => type === file.type) || !file.size || file.size > checkoutPhotoFileMaxBytes) {
    throw new Error("Escolha uma imagem JPG, PNG ou WebP de até 8 MB.");
  }
  const original = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(reader.error);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const photo = new window.Image();
  photo.src = original;
  await photo.decode();
  const { naturalWidth, naturalHeight } = photo;
  if (!naturalWidth || !naturalHeight || naturalWidth * naturalHeight > 48_000_000) {
    throw new Error("Escolha uma imagem de até 48 megapixels.");
  }
  const scale = Math.min(1, 1600 / Math.max(naturalWidth, naturalHeight));
  if (scale === 1 && file.size <= checkoutSummaryImageMaxBytes) return original;

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Não foi possível preparar a imagem.");
  context.imageSmoothingQuality = "high";
  context.drawImage(photo, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.84, 0.66]) {
    const webp = canvas.toDataURL("image/webp", quality);
    if (webp.startsWith("data:image/webp;") && webp.length <= renderMaxLength) return webp;
  }
  const jpeg = canvas.toDataURL("image/jpeg", 0.76);
  if (jpeg.startsWith("data:image/jpeg;") && jpeg.length <= renderMaxLength) return jpeg;
  throw new Error("A imagem ficou grande demais para o checkout. Tente uma versão menor.");
}

export function CheckoutSummaryImage({ src, fit }: { src: string; fit: CheckoutSummaryImageFit }) {
  const [result, setResult] = useState<{ src: string; status: "ready" | "error" }>();
  const status = result?.src === src ? result.status : "loading";
  return (
    <ImageLoadingSurface state={status} className={imageFrame}
      fallback={<OperationFailure className="mx-3" message="Não foi possível abrir a imagem da cobrança." />}>
      <Image src={src} alt="Imagem da cobrança" fill unoptimized className={cn("bg-card", fit === "cover" ? "object-cover" : "object-contain")}
        onLoad={() => setResult({ src, status: "ready" })} onError={() => setResult({ src, status: "error" })} />
    </ImageLoadingSurface>
  );
}

export function CheckoutSummaryImageEditor({ image, fit, onChange, onFitChange, onPreparing }: {
  image: string | null;
  fit: CheckoutSummaryImageFit;
  onChange: (image: string | null) => void;
  onFitChange: (fit: CheckoutSummaryImageFit) => void;
  onPreparing: (busy: boolean) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const selection = useRef(0);
  const busy = useRef(false);
  const [preparing, setPreparing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => {
    selection.current += 1;
    if (busy.current) onPreparing(false);
  }, [onPreparing]);

  async function select(file: File) {
    if (busy.current) return;
    const current = ++selection.current;
    busy.current = true;
    setPreparing(true);
    setError("");
    onPreparing(true);
    try {
      const photo = await preparePhoto(file);
      if (current === selection.current) onChange(photo);
    } catch (failure) {
      if (current === selection.current) {
        setError(failure instanceof Error && !(failure instanceof DOMException) && failure.message
          ? failure.message : "Não foi possível abrir a imagem. Escolha outro arquivo.");
      }
    } finally {
      if (current === selection.current) {
        busy.current = false;
        setPreparing(false);
        onPreparing(false);
      }
    }
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setDragging(false);
    if (busy.current) return;
    if (event.dataTransfer.files.length !== 1) {
      setError("Adicione uma imagem por vez.");
      return;
    }
    void select(event.dataTransfer.files[0]);
  }

  return (
    <div className="grid min-w-0 gap-2">
      <div className="relative" onDrop={drop} onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = busy.current ? "none" : "copy";
        setDragging(!busy.current);
      }} onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }}>
        <input type="file" ref={picker} hidden accept={checkoutImageMimeTypes.join(",")} aria-label="Arquivo da imagem da cobrança"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void select(file);
          }} />
        {preparing ? (
          <>
            <ImageLoadingSurface state="loading" className={imageFrame} />
            <p role="status" className="sr-only">Preparando imagem da cobrança…</p>
          </>
        ) : image ? (
          <>
            <CheckoutSummaryImage src={image} fit={fit} />
            <button type="button" onClick={() => picker.current?.click()}
              className={cn(styles.summaryReplace, "absolute inset-0 grid cursor-pointer place-items-center rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring")}
              data-dragging={dragging || undefined}>
              <span className="rounded-md bg-black/75 px-3 py-2 text-sm font-medium text-white">Clique para trocar imagem</span>
            </button>
            <div role="group" aria-label="Opções da imagem" className="absolute end-2 top-2 flex rounded-lg border border-border bg-popover p-0.5">
              <Button type="button" variant="ghost" size="iconSm" className={imageAction}
                aria-label={fit === "contain" ? "Preencher quadro" : "Exibir imagem inteira"}
                title={fit === "contain" ? "Preencher quadro" : "Exibir imagem inteira"}
                onClick={() => onFitChange(fit === "contain" ? "cover" : "contain")}>
                {fit === "contain" ? <Maximize aria-hidden="true" /> : <Minimize aria-hidden="true" />}
              </Button>
              <Button type="button" variant="ghost" size="iconSm" className={imageAction} aria-label="Remover imagem da cobrança"
                title="Remover imagem" onClick={() => { onChange(null); setError(""); }}><X aria-hidden="true" /></Button>
            </div>
            {dragging && <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-xl border-2 border-dashed border-primary" />}
          </>
        ) : (
          <button type="button" aria-label="Adicionar imagem da cobrança. Clique ou arraste uma foto" onClick={() => picker.current?.click()}
            className={cn(imageFrame, "grid content-center justify-items-center gap-2 border-dashed bg-card px-4 text-center hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              dragging && "border-primary bg-accent")}>
            <CirclePlus aria-hidden="true" className="size-6 text-primary" />
            <span className="text-sm text-muted-foreground">Clique ou arraste uma foto</span>
          </button>
        )}
      </div>
      {error && <OperationFailure message={error} />}
    </div>
  );
}
