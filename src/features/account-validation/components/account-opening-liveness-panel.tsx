"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Camera, Smartphone } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ImageLoadingSurface } from "@/components/ui/image-loading";
import { LoadingConfirmation, LoadingIndicator } from "@/components/ui/loading-indicator";
import { openingLivenessRequest } from "../opening-liveness-client";
import {
  livenessApi, livenessAttemptsLabel, livenessFailureMessage, livenessLockedMessage, livenessMobilePath,
  livenessResult, livenessStartSchema, livenessStatusSchema, type LivenessCapture,
} from "../opening-liveness";
import { LivenessCamera, type LivenessCameraFailure } from "./liveness-camera";

const messages = {
  READY: "Use a câmera para fazer a prova de vida.",
  CAPTURING: "A captura está aberta. Conclua no aparelho que você escolheu.",
  ANALYZING: "Captura recebida. Estamos verificando a prova de vida.",
  RETRY: "A captura precisa ser refeita. Use um ambiente iluminado e siga a instrução da tela.",
  LOCKED: livenessLockedMessage,
  VERIFIED: "Prova de vida validada. A equipe vai conferir a imagem com o documento.",
};

export function AccountOpeningLivenessPanel({ merchantId, onAttemptsExhausted }: {
  merchantId: string;
  onAttemptsExhausted?: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const cameraButton = useRef<HTMLButtonElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [capture, setCapture] = useState<LivenessCapture>();
  const [cameraFailure, setCameraFailure] = useState<LivenessCameraFailure>();
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const client = useQueryClient();
  const queryKey = ["opening-liveness", merchantId];
  const status = useQuery({
    queryKey,
    queryFn: ({ signal }) => openingLivenessRequest(livenessApi, livenessStatusSchema, undefined, signal),
    refetchInterval: ({ state }) => state.data?.state === "VERIFIED" ? false : 6000,
    retry: false,
  });
  const state = status.data?.state;
  const analysisUnavailable = state === "RETRY" && Boolean(status.data?.analysisUnavailableAt);
  const actualQr = state === "CAPTURING" ? qr : "";
  const canCapture = state !== "ANALYZING" && state !== "LOCKED" && state !== "VERIFIED";

  useEffect(() => {
    if (state !== "LOCKED") return;
    setCameraOpen(false);
    setCapture(undefined);
    setQr("");
    onAttemptsExhausted?.();
  }, [state, onAttemptsExhausted]);

  async function start(otherDevice: boolean) {
    if (!otherDevice) setCameraOpen(true);
    setBusy(true);
    setError("");
    setCameraFailure(undefined);
    setQr("");
    setCapture(undefined);
    try {
      const result = await openingLivenessRequest(livenessApi + "/start", livenessStartSchema, { otherDevice, alternate: false });
      if (result.pairing) {
        setQr(window.location.origin + livenessMobilePath + "#" + result.pairing);
      } else setCapture(result);
      await status.refetch();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Não foi possível iniciar a captura.";
      if (otherDevice) setError(message);
      else {
        const refreshed = await status.refetch();
        setCameraFailure({ message, attempts: refreshed.isSuccess ? refreshed.data?.attempts : undefined });
      }
    } finally {
      setBusy(false);
    }
  }

  async function submit(frames: string[]) {
    if (!capture) return;
    try {
      const result = await openingLivenessRequest(livenessApi + "/capture", livenessResult, { captureId: capture.captureId, frames });
      if (result.state === "LOCKED") {
        await client.cancelQueries({ queryKey, exact: true });
        client.setQueryData(queryKey, result);
        return;
      }
      if (result.state === "VERIFIED") setCameraOpen(false);
      else setCameraFailure({ message: livenessFailureMessage(result), attempts: result.attempts });
      void status.refetch();
    } catch (reason) {
      const refreshed = await status.refetch();
      const current = refreshed.isSuccess ? refreshed.data : undefined;
      if (current?.state === "VERIFIED") setCameraOpen(false);
      else setCameraFailure({
        message: reason instanceof Error ? reason.message : "Não foi possível confirmar a captura.",
        attempts: current?.attempts,
      });
    } finally {
      setCapture(undefined);
    }
  }

  return (
    <Card className="min-w-0">
      <CardContent className="grid gap-3 p-4">
        <div className="flex items-start gap-3">
          {state === "VERIFIED" && <LoadingConfirmation size={28} animate />}
          <div className="min-w-0 space-y-1">
            <h2 ref={heading} tabIndex={-1} className="font-semibold">Prova de vida</h2>
            <p role="status" className="text-pretty text-sm text-muted-foreground">
              {analysisUnavailable ? "Você pode iniciar uma nova captura sem perder uma tentativa."
                : state ? messages[state] : status.isError ? "Não foi possível consultar a prova de vida." : "Consultando a prova de vida…"}
            </p>
            {canCapture && status.data?.attempts ? <p className="text-xs text-muted-foreground">
              {livenessAttemptsLabel(status.data.attempts)}
            </p> : null}
          </div>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {state && canCapture && (
          <div className="flex flex-col gap-2">
            <Button ref={cameraButton} type="button" aria-haspopup="dialog" disabled={busy} onClick={() => void start(false)}>
              <Camera aria-hidden="true" />Usar este aparelho
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => void start(true)}>
              <Smartphone aria-hidden="true" />{actualQr ? "Gerar outro código" : "Continuar pelo celular"}
            </Button>
          </div>
        )}
        {busy && !cameraOpen && <span role="status" className="flex items-center gap-2 text-sm"><LoadingIndicator />Preparando captura…</span>}
        {cameraOpen && state !== "LOCKED" && <LivenessCamera capture={capture} attempts={status.data?.attempts} failure={cameraFailure}
          onRetry={canCapture && !busy ? () => void start(false) : undefined}
          onSubmit={submit} onClose={() => setCameraOpen(false)}
          restoreFocus={() => (cameraButton.current?.disabled === false ? cameraButton.current : heading.current)?.focus()} />}
        {actualQr && <div className="grid justify-items-center gap-2 rounded-lg border border-border p-4">
          <ImageLoadingSurface state="ready" className="aspect-square w-48 max-w-full rounded-md">
            <div className="size-full bg-white">
              <QRCodeSVG value={actualQr} title="QR Code para prova de vida" size={192} marginSize={4} className="size-full" />
            </div>
          </ImageLoadingSurface>
          <p className="text-center text-sm text-muted-foreground">Escaneie o código para abrir a câmera no celular.</p>
          <Button type="button" size="sm" variant="ghost" onClick={() => {
            void navigator.clipboard.writeText(actualQr).then(() => setError("")).catch(() => setError("Não foi possível copiar o link."));
          }}>Copiar link de captura</Button>
        </div>}
        {status.isError && <Button type="button" variant="outline" className="w-fit" onClick={() => void status.refetch()}>
          Tentar novamente
        </Button>}
      </CardContent>
    </Card>
  );
}
