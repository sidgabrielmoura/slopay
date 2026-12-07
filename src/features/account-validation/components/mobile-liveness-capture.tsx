"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadingConfirmation } from "@/components/ui/loading-indicator";
import { accountOpeningPath } from "@/lib/auth-navigation";
import { AccountOpeningLayout } from "./account-opening-layout";
import { LivenessCamera, type LivenessCameraFailure } from "./liveness-camera";
import { openingLivenessRequest } from "../opening-liveness-client";
import {
  captureTokenSchema, livenessApi, livenessCaptureSchema, livenessFailureMessage, livenessLockedMessage, livenessResult,
  type LivenessCapture,
} from "../opening-liveness";

export function MobileLivenessCapture() {
  const claimed = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const cameraButton = useRef<HTMLButtonElement>(null);
  const [capture, setCapture] = useState<LivenessCapture>();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFailure, setCameraFailure] = useState<LivenessCameraFailure>();
  const [outcome, setOutcome] = useState<"VERIFIED" | "LOCKED">();
  const [message, setMessage] = useState("Preparando a sessão de captura…");

  useEffect(() => {
    if (claimed.current) return;
    claimed.current = true;
    const pairing = captureTokenSchema.safeParse(window.location.hash.slice(1)).data;
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if (!pairing) {
      setMessage("Abra um novo QR Code pelo seu cadastro para iniciar a captura.");
      return;
    }
    setCameraOpen(true);
    void openingLivenessRequest(livenessApi + "/mobile/claim", livenessCaptureSchema, { pairing })
      .then(session => { setCapture(session); setMessage("Use a câmera frontal em um lugar bem iluminado."); })
      .catch(reason => {
        const text = reason instanceof Error ? reason.message : "Gere um novo QR Code no cadastro.";
        setCameraFailure({ message: text });
        setMessage(text);
      });
  }, []);

  async function submit(frames: string[]) {
    if (!capture) return;
    try {
      const result = await openingLivenessRequest(livenessApi + "/mobile/capture", livenessResult, { captureId: capture.captureId, frames });
      if (result.state === "VERIFIED" || result.state === "LOCKED") {
        setOutcome(result.state);
        setCameraOpen(false);
      } else {
        const text = `${livenessFailureMessage(result)} Gere um novo QR Code no cadastro para repetir.`;
        setCameraFailure({ message: text, attempts: result.attempts });
        setMessage(text);
      }
    } catch {
      const text = "Não foi possível confirmar a captura. Consulte a situação no seu cadastro.";
      setCameraFailure({ message: text });
      setMessage(text);
    } finally {
      setCapture(undefined);
    }
  }

  if (outcome === "LOCKED") {
    return (
      <AccountOpeningLayout step={7} documents liveness>
        <section className="grid gap-5">
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold">Acompanhe seu cadastro</h1>
          <p className="text-pretty text-sm text-muted-foreground">{livenessLockedMessage}</p>
          <Button asChild className="h-11 w-full">
            <Link href={accountOpeningPath} prefetch={false} replace>Acompanhar análise</Link>
          </Button>
        </section>
      </AccountOpeningLayout>
    );
  }

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-lg content-center gap-5 px-5 py-10">
      {outcome === "VERIFIED" && <LoadingConfirmation size={48} animate />}
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold">Prova de vida</h1>
      <p role="status" className="text-pretty text-sm text-muted-foreground">
        {outcome === "VERIFIED" ? "Prova de vida validada. Volte ao seu cadastro." : message}
      </p>
      {capture && <Button ref={cameraButton} type="button" className="min-h-11 w-fit" aria-haspopup="dialog"
        onClick={() => setCameraOpen(true)}>Abrir câmera</Button>}
      {cameraOpen && <LivenessCamera capture={capture} failure={cameraFailure} onSubmit={submit} onClose={() => setCameraOpen(false)}
        restoreFocus={() => (cameraButton.current ?? heading.current)?.focus()} mobile />}
    </main>
  );
}
