"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { Content as DialogSurface, Overlay as DialogOverlay } from "@radix-ui/react-dialog";
import { Camera, X } from "lucide-react";
import { BrandImage } from "@/components/shared/brand-image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogDescription, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { ImageLoadingSurface } from "@/components/ui/image-loading";
import { OperationFailure } from "@/components/ui/loading-indicator";
import { Progress } from "@/components/ui/progress";
import { collectFrontalFrames, livenessFrameBuffer, type LivenessFramingStatus } from "../liveness-framing";
import { reportLivenessCameraIssue } from "../opening-liveness-client";
import { frameCount, livenessAttemptsLabel, type LivenessCameraIssue, type LivenessCapture } from "../opening-liveness";
import styles from "./liveness-camera.module.css";

const movement = {
  LEFT: "Vire levemente o rosto para a sua esquerda e mantenha a posição.",
  RIGHT: "Vire levemente o rosto para a sua direita e mantenha a posição.",
  NEAR: "Aproxime um pouco o rosto da câmera e mantenha a posição.",
};
const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));
const challengeDuration = 6000;
export type LivenessCameraFailure = { message: string; attempts?: number };

function cameraError(error: unknown) {
  switch (error instanceof DOMException ? error.name : "") {
    case "NotAllowedError": return "Libere a câmera nas permissões do navegador ou use outro aparelho.";
    case "NotFoundError": return "Nenhuma câmera foi encontrada. Você pode continuar em outro aparelho.";
    case "NotReadableError": return "Feche outros aplicativos que estejam usando a câmera e tente novamente.";
    default: return "A câmera está indisponível. Tente de novo ou continue em outro aparelho.";
  }
}

export function LivenessCamera({ capture, attempts, failure, onRetry, onSubmit, onClose, restoreFocus, mobile = false }: {
  capture?: LivenessCapture;
  attempts?: number;
  failure?: LivenessCameraFailure;
  onRetry?: () => void;
  onSubmit: (frames: string[]) => Promise<void>;
  onClose: () => void;
  restoreFocus: () => void;
  mobile?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const title = useRef<HTMLHeadingElement>(null);
  const guide = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"closed" | "opening" | "preview" | "recording" | "sending">("opening");
  const [instruction, setInstruction] = useState("");
  const [error, setError] = useState("");
  const [framing, setFraming] = useState<LivenessFramingStatus>();
  const currentError = failure?.message ?? error;
  const sending = mode === "sending" && !currentError;
  const showPreview = Boolean(capture) && (mode === "preview" || mode === "recording");
  const loading = !currentError && (!capture || mode === "opening" || sending || (mode === "preview" && !framing));

  const stop = useCallback(() => {
    generation.current++;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);

  useEffect(() => {
    function hide() {
      if (!document.hidden) return;
      stop();
      setMode(current => current === "sending" ? current : "closed");
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [stop]);

  const open = useCallback(async () => {
    if (!capture) return;
    const reportIssue = (reason: LivenessCameraIssue) => {
      void reportLivenessCameraIssue(capture.captureId, reason, mobile).catch(() => {});
    };
    setError("");
    setInstruction("");
    setFraming(undefined);
    if (Date.now() >= Date.parse(capture.expiresAt)) {
      setMode("closed");
      setError("A sessão expirou. Gere uma nova captura.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMode("closed");
      setError("Abra esta etapa em um navegador com acesso à câmera ou use outro aparelho.");
      reportIssue("UNAVAILABLE");
      return;
    }
    setMode("opening");
    const request = ++generation.current;
    try {
      const source = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "user" }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false,
      });
      if (request !== generation.current || !video.current) {
        source.getTracks().forEach(track => track.stop());
        return;
      }
      stream.current = source;
      video.current.srcObject = source;
      await video.current.play();
      if (request !== generation.current) return;
      source.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (request !== generation.current) return;
        stop();
        setMode("closed");
        setError("A captura foi interrompida. Abra a câmera novamente.");
      }, { once: true });
      setMode("preview");
    } catch (reason) {
      if (request !== generation.current) return;
      if (!stream.current) {
        reportIssue(reason instanceof DOMException && reason.name === "NotAllowedError" ? "PERMISSION_DENIED" : "UNAVAILABLE");
      }
      stop();
      setMode("closed");
      setError(cameraError(reason));
    }
  }, [capture, mobile, stop]);

  useEffect(() => {
    if (!capture) return;
    const frame = window.requestAnimationFrame(() => void open());
    return () => {
      window.cancelAnimationFrame(frame);
      stop();
    };
  }, [capture, open, stop]);

  const record = useEffectEvent(async (frames: string[]) => {
    const source = video.current;
    if (!capture || !source?.videoWidth || !stream.current || mode !== "preview") return;
    if (Date.now() + challengeDuration >= Date.parse(capture.expiresAt)) {
      stop();
      setMode("closed");
      setError("A sessão expirou. Gere uma nova captura.");
      return;
    }
    setError("");
    setMode("recording");
    setInstruction(movement[capture.instruction]);
    const request = generation.current;
    let buffer: ReturnType<typeof livenessFrameBuffer> | undefined;
    try {
      buffer = livenessFrameBuffer(source);
      const firstMovementFrame = frames.length;
      for (let index = firstMovementFrame; index < frameCount; index++) {
        await wait(index === firstMovementFrame ? 1250 : 360);
        if (request !== generation.current) return;
        if (source.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) throw new Error("A câmera perdeu o sinal.");
        buffer.draw();
        frames.push(buffer.jpeg());
      }
      stop();
      setMode("sending");
      setInstruction("Estamos analisando sua captura.");
      await onSubmit(frames);
      setMode("closed");
    } catch (reason) {
      stop();
      setMode("closed");
      setInstruction("");
      setError(reason instanceof Error ? reason.message : "Não foi possível analisar a captura. Tente novamente.");
    } finally {
      frames.length = 0;
      buffer?.clear();
    }
  });

  useEffect(() => {
    if (mode !== "preview" || !capture || !video.current || !guide.current) return;
    const controller = new AbortController();
    const deadline = Date.parse(capture.expiresAt) - challengeDuration;
    void collectFrontalFrames(video.current, guide.current, deadline, controller.signal, (next) => {
      setFraming((current) => current?.message === next.message && current.progress === next.progress ? current : next);
    })
      .then((frames) => { if (!controller.signal.aborted) void record(frames); })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        stop();
        setMode("closed");
        setError(failure instanceof Error ? failure.message : "Não foi possível verificar o enquadramento.");
      });
    return () => controller.abort();
  }, [capture, mode, stop]);

  return (
    <Dialog open onOpenChange={(next) => { if (!next && !sending) onClose(); }}>
      <DialogPortal>
        <DialogOverlay className="fixed inset-0 z-50 bg-success-surface" />
        <DialogSurface className={`${styles.screen} fixed inset-0 z-50 h-dvh w-full overflow-y-auto bg-success-surface text-white`}
          onOpenAutoFocus={(event) => { event.preventDefault(); title.current?.focus(); }}
          onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
          <div className="relative isolate grid min-h-full grid-rows-[auto_1fr_auto]">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              <video ref={video} playsInline muted className="size-full object-cover" data-visible={showPreview} />
              {showPreview && <div className={styles.mask} />}
              <div ref={guide} className={styles.guide}>
                {loading && <ImageLoadingSurface state="loading" className="size-full" />}
              </div>
            </div>
            {mode === "preview" && framing?.progress !== undefined && (
              <Progress aria-label="Tempo com o rosto alinhado" value={framing.progress} className={styles.progress}
                indicatorClassName="transition-transform duration-100 ease-linear motion-reduce:transition-none" />
            )}
            <header className={styles.header}>
              <DialogTitle ref={title} tabIndex={-1} className="sr-only">Prova de vida</DialogTitle>
              <DialogDescription className="sr-only">Centralize o rosto no encaixe.</DialogDescription>
              <BrandImage variant="white" className="h-8 sm:h-10" />
              <DialogClose asChild>
                <Button type="button" variant="ghost" className={styles.close} aria-label="Fechar câmera" disabled={Boolean(sending)}>
                  <X aria-hidden="true" />
                </Button>
              </DialogClose>
            </header>
            <footer className={styles.footer}>
              {currentError ? <>
                <OperationFailure className="w-full" message={currentError} />
                <p role="status" className="text-sm text-white/85">{livenessAttemptsLabel(failure ? failure.attempts : capture?.attempts ?? attempts)}</p>
              </> : (
                <p role="status" className="text-pretty text-sm sm:text-base">
                  {sending ? instruction : !capture ? "Preparando captura…"
                    : mode === "opening" ? "Aguardando a câmera…"
                    : mode === "preview" ? framing?.message ?? "Preparando a detecção do rosto…"
                    : instruction}
                </p>
              )}
              {failure && onRetry && <Button type="button" className="min-h-11" onClick={onRetry}>Tentar novamente</Button>}
              {!failure && capture && mode === "closed" && (
                <Button type="button" className="min-h-11" onClick={() => void open()}>
                  <Camera aria-hidden="true" />Tentar abrir câmera
                </Button>
              )}
            </footer>
          </div>
        </DialogSurface>
      </DialogPortal>
    </Dialog>
  );
}
