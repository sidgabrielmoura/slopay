"use client";

import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { BadgeCheck, Maximize2, MessageCircle, RotateCcw, ScanFace } from "lucide-react";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { GlideSelect } from "@/components/ui/glide-select";
import { Textarea } from "@/components/ui/textarea";
import { TextSoft } from "@/components/ui/transitions";
import { OpeningDocumentImage } from "@/features/account-validation/components/opening-document-image";
import { DocumentImageViewer } from "./document-image-viewer";
import { openingLivenessRequest } from "@/features/account-validation/opening-liveness-client";
import type { LivenessReview, OpeningLiveness } from "@/features/account-validation/opening-liveness";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { IntegrationConfirmationDialog } from "@/features/integrations/components/integration-confirmation-dialog";
import { formatDateTime } from "@/lib/dates";

const status = {
  READY: "Aguardando captura", CAPTURING: "Captura iniciada", ANALYZING: "Em análise",
  RETRY: "Aguardando nova captura", LOCKED: "Bloqueada", VERIFIED: "Captura validada",
};
const reviewCopy = {
  UNLOCK: { title: "Liberar novas tentativas", completed: "Novas tentativas liberadas" },
  RECAPTURE: { title: "Solicitar nova captura", completed: "Nova captura solicitada" },
  COMPARE: { title: "Registrar comparação visual", completed: "Comparação visual registrada" },
  WAIVE: { title: "Liberar prova de vida", completed: "Prova de vida liberada" },
};
const waiverStates: OpeningLiveness["state"][] = ["LOCKED", "READY", "RETRY"];
const waiverReasonMin = 10;
const reviewResult = z.object({ updated: z.literal(true) });

const otherReason = "Outro motivo";
const recaptureReasons = [
  "Imagem desfocada",
  "Iluminação inadequada",
  "Rosto fora do enquadramento",
  "Rosto parcialmente encoberto",
  "Divergência com a foto do documento",
  otherReason,
];

const desktopQuery = "(min-width: 48rem)";
const comparisonInstruction = "Confira a foto do documento com a imagem da captura.";

function subscribeToDesktop(onChange: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function LivenessComparisonImage({ src, caption, title, alt, ready, onReady }: {
  src: string; caption: string; title: string; alt: string; ready: boolean; onReady: () => void;
}) {
  return (
    <figure className="min-w-0 space-y-1.5">
      <figcaption className="text-sm font-medium">{caption}</figcaption>
      <div className="relative">
        <OpeningDocumentImage src={src} alt={alt} onReady={onReady}
          className="h-auto aspect-square max-h-80 data-[image-loading=ready]:bg-background sm:aspect-4/3" />
        {ready && (
          <Dialog>
            <DialogTrigger asChild>
              <button type="button" aria-label={`Ampliar: ${title}`}
                className="absolute inset-0 flex cursor-zoom-in items-end justify-end rounded-lg p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <span className="grid size-8 place-items-center rounded-md border border-border bg-card text-foreground shadow-sm">
                  <Maximize2 aria-hidden="true" className="size-4" />
                </span>
              </button>
            </DialogTrigger>
            <DialogContent aria-describedby={undefined}
              className="max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] min-w-0 overflow-y-auto p-4 sm:max-w-4xl sm:p-6">
              <DialogHeader className="pr-7 text-left">
                <DialogTitle className="text-balance">{title}</DialogTitle>
              </DialogHeader>
              <DocumentImageViewer src={src} alt={alt} className="h-[min(66dvh,40rem)]" />
            </DialogContent>
          </Dialog>
        )}
      </div>
    </figure>
  );
}

function LivenessComparison({ documentUrl, captureUrl, children }: {
  documentUrl: string; captureUrl: string; children: (imagesReady: boolean) => ReactNode;
}) {
  const [documentReady, setDocumentReady] = useState(false);
  const [captureReady, setCaptureReady] = useState(false);

  return (
    <div className="grid min-w-0 gap-3">
      <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3">
        <LivenessComparisonImage src={documentUrl} caption="Documento" title="Documento de identidade"
          alt="Frente do documento de identidade" ready={documentReady} onReady={() => setDocumentReady(true)} />
        <LivenessComparisonImage src={captureUrl} caption="Prova de vida" title="Imagem da prova de vida"
          alt="Rosto registrado na prova de vida" ready={captureReady} onReady={() => setCaptureReady(true)} />
      </div>
      {children(documentReady && captureReady)}
    </div>
  );
}

export function OpeningLivenessReview({ ownerId, version, data, frontId, whatsapp, canUnlock, canCompare, canReadEvidence, canWaive, onChange }: {
  ownerId: string; version: number; data: OpeningLiveness; frontId?: string; whatsapp?: string;
  canUnlock: boolean; canCompare: boolean; canReadEvidence: boolean; canWaive: boolean; onChange: () => void;
}) {
  const desktop = useSyncExternalStore(subscribeToDesktop, () => window.matchMedia(desktopQuery).matches, () => false);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [review, setReview] = useState<"UNLOCK" | "RECAPTURE" | "WAIVE">();
  const [confirmation, setConfirmation] = useState<LivenessReview>();
  const [recaptureReason, setRecaptureReason] = useState("");
  const [reason, setReason] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const uri = `/api/admin/account-openings/${ownerId}`;
  const locked = data.state === "LOCKED";
  const contact = whatsapp && /^\+55[1-9]\d9\d{8}$/.test(whatsapp) ? "https://wa.me/" + whatsapp.slice(1) : null;
  const canView = canReadEvidence && Boolean(data.evidenceId && frontId);
  const mobileComparisonOpen = canView && !desktop && comparisonOpen;
  const pendingComparison = data.state === "VERIFIED" && !data.compared && canCompare;
  const isRecapture = review === "RECAPTURE";
  const isWaiver = review === "WAIVE";
  const waivable = canWaive && !data.waived && waiverStates.includes(data.state);
  const showReasonDetails = !isRecapture || recaptureReason === otherReason;
  const reviewReason = showReasonDetails ? reason.trim() : recaptureReason;

  function open(action: "UNLOCK" | "RECAPTURE" | "WAIVE", button: HTMLButtonElement) {
    trigger.current = button;
    setComparisonOpen(false);
    setRecaptureReason("");
    setReason("");
    setReview(action);
  }

  function restoreFocus() {
    const previous = trigger.current;
    (previous?.isConnected ? previous : mobileTrigger.current ?? heading.current)?.focus();
  }

  function confirm(action: LivenessReview["action"]) {
    setConfirmation({ action, version, ...(action !== "COMPARE" && { reason: reviewReason }) });
    setComparisonOpen(false);
    setReview(undefined);
  }

  function comparisonActions(imagesReady: boolean) {
    if (!pendingComparison) return null;
    return (
      <div className="flex flex-wrap gap-2">
        {canView && <Button type="button" className="h-auto min-h-11 max-w-full whitespace-normal"
          disabled={!imagesReady} onClick={(event) => {
            trigger.current = event.currentTarget;
            confirm("COMPARE");
          }}>
          Registrar comparação visual
        </Button>}
        <Button type="button" variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal"
          onClick={(event) => open("RECAPTURE", event.currentTarget)}>Solicitar nova captura</Button>
      </div>
    );
  }

  const comparison = canView && (
    <LivenessComparison key={`${frontId}/${data.evidenceId}`} documentUrl={`${uri}/documents/${frontId}`}
      captureUrl={`${uri}/liveness/evidence/${data.evidenceId}`}>
      {comparisonActions}
    </LivenessComparison>
  );
  return (
    <section aria-labelledby="opening-liveness-review"
      className="grid min-w-0 content-start gap-3 rounded-lg border border-border bg-background/40 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
          <ScanFace aria-hidden="true" className="size-4" />
        </span>
        <div className="flex min-h-9 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
          <h3 ref={heading} id="opening-liveness-review" tabIndex={-1} className="text-balance text-sm font-semibold sm:text-base">
            Prova de vida
          </h3>
          <Badge role="status" variant={data.compared ? "success" : "secondary"}>
            <TextSoft text={data.waived ? "Liberada pela equipe" : status[data.state]} className="[--text-soft-blur:0px]" />
          </Badge>
        </div>
      </div>
      {data.waived && (
        <div className="grid min-w-0 gap-1 rounded-lg border border-border bg-muted/50 p-3 text-sm">
          <p className="flex items-center gap-2 font-medium"><BadgeCheck aria-hidden="true" className="size-4 shrink-0" />Liberada pela equipe sem nova captura</p>
          {data.waivedAt && <p className="text-xs tabular-nums text-muted-foreground">
            Em <time dateTime={data.waivedAt}>{formatDateTime(data.waivedAt, "short")}</time>
          </p>}
          {data.waivedReason && <p className="wrap-anywhere whitespace-pre-wrap text-pretty text-muted-foreground">{data.waivedReason}</p>}
        </div>
      )}
      {data.state !== "VERIFIED" && (
        <p className="text-pretty text-sm tabular-nums text-muted-foreground">{data.attempts} de 3 tentativas recusadas</p>
      )}
      {(data.qrExpiredAt || data.cameraIssue || data.analysisUnavailableAt) && (
        <div className="grid gap-3 border-t border-border pt-3 text-sm">
          {data.qrExpiredAt && (
            <div className="grid gap-1">
              <p className="font-medium">QR Code expirado</p>
              <p className="text-pretty text-xs tabular-nums text-muted-foreground">
                Expirou em <time dateTime={data.qrExpiredAt}>{formatDateTime(data.qrExpiredAt, "short")}</time>.
                O titular pode gerar um novo código no cadastro.
              </p>
            </div>
          )}
          {data.cameraIssue && (
            <div className="grid gap-1">
              <p className="font-medium">{data.cameraIssue.reason === "PERMISSION_DENIED"
                ? "Acesso à câmera negado" : "Câmera indisponível no dispositivo"}</p>
              <p className="text-pretty text-xs tabular-nums text-muted-foreground">
                Último problema informado em <time dateTime={data.cameraIssue.reportedAt}>{formatDateTime(data.cameraIssue.reportedAt, "short")}</time>
              </p>
            </div>
          )}
          {data.analysisUnavailableAt && (
            <div className="grid gap-1">
              <p className="font-medium">Análise indisponível após captura</p>
              <p className="text-pretty text-xs tabular-nums text-muted-foreground">
                Ocorreu em <time dateTime={data.analysisUnavailableAt}>{formatDateTime(data.analysisUnavailableAt, "short")}</time>.
                O titular pode iniciar uma nova captura.
              </p>
            </div>
          )}
        </div>
      )}
      <div className="grid min-w-0 gap-3 empty:hidden">
        {((locked && canUnlock) || waivable) && <div className="flex flex-wrap gap-2">
          {locked && canUnlock && <Button type="button" className="h-auto min-h-11 max-w-full whitespace-normal text-left"
            onClick={(event) => open("UNLOCK", event.currentTarget)}>
            <RotateCcw aria-hidden="true" />Liberar novas tentativas
          </Button>}
          {waivable && <Button type="button" variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal text-left"
            onClick={(event) => open("WAIVE", event.currentTarget)}>
            <BadgeCheck aria-hidden="true" />Liberar prova de vida
          </Button>}
          {!(locked && canUnlock) ? null : contact ? <Button asChild variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal text-left">
            <a href={contact} target="_blank" rel="noreferrer noopener">
              <MessageCircle aria-hidden="true" />Conversar no WhatsApp
            </a>
          </Button> : <p className="self-center text-sm text-muted-foreground">WhatsApp indisponível no cadastro.</p>}
        </div>}
        {data.compared && !data.waived && <p className="text-sm text-muted-foreground">Comparação visual registrada.</p>}
        {desktop && canView && <>
          {pendingComparison && <p className="text-pretty text-sm text-muted-foreground">{comparisonInstruction}</p>}
          {comparison}
        </>}
        {!desktop && canView && (
          <Dialog open={mobileComparisonOpen && !review && !confirmation} onOpenChange={setComparisonOpen}>
            <DialogTrigger asChild>
              <Button ref={mobileTrigger} variant="outline" className="min-h-11 w-fit">Abrir comparação</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] overflow-x-hidden overflow-y-auto p-4 sm:p-6"
              onCloseAutoFocus={(event) => { if (review || confirmation) event.preventDefault(); }}>
              <DialogHeader className="pr-7 text-left">
                <DialogTitle className="text-balance">Comparação visual</DialogTitle>
                <DialogDescription className="text-pretty">{comparisonInstruction}</DialogDescription>
              </DialogHeader>
              {comparison}
            </DialogContent>
          </Dialog>
        )}
        {!canView && comparisonActions(false)}
      </div>
      <Dialog open={Boolean(review)} onOpenChange={open => { if (!open) setReview(undefined); }}>
        <DialogContent onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (!confirmation) restoreFocus();
        }}>
          <DialogHeader>
            <DialogTitle>{isWaiver ? "Liberar prova de vida" : isRecapture ? "Solicitar nova captura" : "Liberar novas tentativas"}</DialogTitle>
            <DialogDescription>{isWaiver ? "A etapa será considerada concluída sem nova captura. A liberação vale para os documentos atuais e fica registrada na auditoria."
              : isRecapture ? "Selecione o motivo para habilitar a confirmação."
              : "Registre a orientação que motivou a abertura de uma nova sessão."}</DialogDescription>
          </DialogHeader>
          <div className="grid min-w-0 gap-3">
            {isRecapture && <div className="grid min-w-0 gap-2">
              <label htmlFor="liveness-recapture-reason" className="text-sm font-medium">Motivo</label>
              <GlideSelect id="liveness-recapture-reason" options={recaptureReasons} value={recaptureReason}
                onChange={setRecaptureReason} placeholder="Selecione um motivo" size="lg" className="w-full"
                required />
            </div>}
            {showReasonDetails && <div className="grid gap-2">
              <label htmlFor="liveness-retry-reason" className="text-sm font-medium">
                {isWaiver ? "Justificativa" : isRecapture ? "Detalhe o motivo" : "Motivo"}
              </label>
              <Textarea id="liveness-retry-reason" value={reason} onChange={event => setReason(event.target.value)}
                maxLength={300} rows={3} required aria-describedby={isWaiver ? "liveness-waiver-help" : undefined} />
              {isWaiver && <p id="liveness-waiver-help" className="text-xs tabular-nums text-muted-foreground">
                De {waiverReasonMin} a 300 caracteres · {reason.trim().length}/300
              </p>}
            </div>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReview(undefined)}>Cancelar</Button>
            <Button type="button" disabled={!reviewReason || (isWaiver && reviewReason.length < waiverReasonMin)} onClick={() => { if (review) confirm(review); }}>
              Revisar ação
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {confirmation && (
        <IntegrationConfirmationDialog scope={`opening-liveness:${ownerId}:${confirmation.action}:${confirmation.version}`}
          {...reviewCopy[confirmation.action]} description="Confirme sua identidade para registrar esta ação na prova de vida."
          options={() => openingLivenessRequest(uri + "/liveness/options", passkeyOptionsSchema, confirmation)}
          apply={proof => openingLivenessRequest(uri + "/liveness", reviewResult, { ...confirmation, proof })}
          retryExpiredConfirmation onSuccess={onChange} onClose={() => setConfirmation(undefined)} restoreFocus={restoreFocus}>
          {confirmation.reason && <p className="wrap-anywhere rounded-lg border border-border p-4 text-sm">{confirmation.reason}</p>}
        </IntegrationConfirmationDialog>
      )}
    </section>
  );
}
