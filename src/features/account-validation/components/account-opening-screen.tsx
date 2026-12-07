"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CircleAlert, Clock3, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LoadingConfirmation, LoadingIndicator, OperationFailure } from "@/components/ui/loading-indicator";
import { AuthActionButton, AuthHeading, AuthLoadingStatus } from "@/features/auth/components/auth-form-controls";
import { LogoutButton } from "@/features/auth/components/live-auth-forms";
import { SessionMonitor } from "@/features/auth/components/session-monitor";
import { usePushDevice } from "@/features/push/use-push-device";
import { PushDeviceControls } from "@/features/push/push-device-controls";
import { ApiError } from "@/lib/api-client";
import { authApiService } from "@/services/auth-api.service";
import {
  formatOpeningDate, openingApplication, validateOpeningStep,
  type OpeningApplication, type OpeningDraft, type OpeningFieldIssue, type SaveOpeningApplication,
} from "../account-opening-application";
import { AccountOpeningLayout } from "./account-opening-layout";
import { AccountOpeningDocuments } from "./account-opening-documents";
import { AccountOpeningLivenessPanel } from "./account-opening-liveness-panel";
import { openingDocumentsComplete, type OpeningDocument } from "../opening-documents";
import { AccountAddressFields, AccountIdentityFields, AccountReview, AccountTypeChoices } from "./account-opening-fields";
import { applyOpeningLookup, editOpeningField, type ApplyOpeningLookup, type OpeningForm } from "../account-opening-lookups";

const content = [
  { title: "Como você quer abrir sua conta?", description: "Escolha o tipo de conta para começar." },
  { title: "Confirme seus dados", description: "Informe seu WhatsApp e complete a identificação." },
  { title: "Endereço e atividade", description: "Informe o endereço e sua atividade principal." },
  { title: "Revise antes de enviar", description: "Confira os dados que a equipe do SloPay vai analisar." },
];
const tracking = {
  SUBMITTED: { title: "Solicitação enviada", description: "Seus dados foram recebidos. Você pode acompanhar a análise por aqui." },
  UNDER_REVIEW: { title: "Sua conta está em análise", description: "A equipe do SloPay está conferindo os dados da solicitação." },
  RESUBMITTED: { title: "Dados atualizados", description: "Recebemos as correções. Sua solicitação voltou para análise." },
  CHANGES_REQUESTED: { title: "Precisamos de alguns ajustes", description: "Atualize os dados solicitados para que a equipe continue a análise." },
  REJECTED: { title: "Solicitação não aprovada", description: "A análise da sua conta foi concluída." },
  APPROVED: { title: "Conta aprovada", description: "Continue para acessar sua conta no Slopay." },
};

function Title({ title, description }: { title: string; description: string }) {
  return (
    <header className="space-y-2.5">
      <AuthHeading className="max-w-[19ch] text-balance text-[clamp(1.75rem,5vw,2.65rem)]! leading-[1.08] tracking-tight">
        {title}
      </AuthHeading>
      <p className="max-w-[42ch] text-pretty text-sm/relaxed text-muted-foreground sm:text-base/relaxed">{description}</p>
    </header>
  );
}

type Save = (input: SaveOpeningApplication) => Promise<OpeningApplication>;
type EditableApplication = OpeningApplication & { state: "DRAFT" | "CHANGES_REQUESTED" };

function DraftWizard({ snapshot, save, demo, onExit, merchantId }: {
  snapshot: EditableApplication; save: Save; demo?: boolean; onExit: () => void; merchantId: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState<OpeningForm>({ draft: snapshot.draft, filledBy: {} });
  const { draft } = form;
  const [version, setVersion] = useState(snapshot.version);
  const documentsRequired = snapshot.identityDocumentsRequired === true;
  const livenessRequired = snapshot.livenessRequired === true;
  const finalStep = livenessRequired ? 6 : documentsRequired ? 5 : 4;
  const [documents, setDocuments] = useState(snapshot.documents ?? []);
  const documentsReady = !documentsRequired || openingDocumentsComplete(documents);
  const [step, setStep] = useState(() => {
    const resumeStep = snapshot.state === "CHANGES_REQUESTED" ? (documentsReady ? 2 : 4) : snapshot.nextStep;
    return resumeStep > 2 && snapshot.draft?.accountType === "PJ" && validateOpeningStep(2, snapshot.draft) ? 2 : resumeStep;
  });
  const [uploading, setUploading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [fieldIssue, setFieldIssue] = useState<OpeningFieldIssue>();
  const [busy, setBusy] = useState<"save" | "submit" | "exit" | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [trackingAfterLivenessLock, setTrackingAfterLivenessLock] = useState(false);
  const saving = useRef(false);
  const showLivenessTracking = useCallback(() => setTrackingAfterLivenessLock(true), []);

  function updateDocument(document: OpeningDocument) {
    setDocuments((previous) => [...previous.filter((item) => item.side !== document.side), document]);
  }

  function update<K extends keyof OpeningDraft>(field: K, value: OpeningDraft[K]) {
    setForm((previous) => editOpeningField(previous, field, value));
    if (fieldIssue?.field === field) setFieldIssue(undefined);
    setSubmitError(null);
  }

  const fill: ApplyOpeningLookup = useCallback((source, id, patch) => {
    if (!saving.current) setForm((previous) => applyOpeningLookup(previous, source, id, patch));
  }, []);

  async function persist(next: OpeningDraft | null, nextStep: number, intent: "save" | "submit" | "exit") {
    if (saving.current) return;
    saving.current = true;
    setBusy(intent);
    setSubmitError(null);
    try {
      if (next) {
        const result = await save({
          draft: next, nextStep, version, action: intent === "submit" ? "SUBMIT" : "SAVE",
          ...(intent === "submit" && { confirmed: true }),
        });
        setForm((previous) => ({ draft: result.draft, filledBy: previous.draft?.accountType === result.draft?.accountType ? previous.filledBy : {} }));
        if (result.documents) setDocuments(result.documents);
        setVersion(result.version);
        setStep(result.nextStep);
        setFieldIssue(undefined);
        setConfirmed(false);
        if (intent !== "exit" && window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
      }
      if (intent === "exit") {
        if (snapshot.state === "CHANGES_REQUESTED") {
          onExit();
          return;
        }
        await authApiService.logout();
        router.replace("/entrar");
        router.refresh();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível concluir esta ação.";
      if (intent === "submit" && error instanceof ApiError && error.status >= 400 && error.status < 500) {
        setSubmitError(message);
      } else {
        toast.error(message);
      }
    } finally {
      saving.current = false;
      setBusy(null);
    }
  }

  function choose(accountType: OpeningDraft["accountType"]) {
    const selection = draft?.accountType === accountType
      ? draft : { accountType, whatsapp: draft?.whatsapp ?? snapshot.owner.phone ?? "" };
    void persist(selection, 2, "save");
  }

  function changeStep(nextStep: number) {
    if (nextStep < 5) setTrackingAfterLivenessLock(false);
    setFieldIssue(undefined);
    setSubmitError(null);
    setConfirmed(false);
    setStep(nextStep);
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
  }

  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || saving.current || uploading) return;
    const issue = validateOpeningStep(step, draft);
    if (issue) {
      setFieldIssue(issue);
      (document.getElementById(issue.field + "-other") ?? document.getElementById(issue.field))?.focus();
      return;
    }
    if (step >= 4 && !documentsReady) {
      toast.error("Envie a frente e o verso do mesmo documento para continuar.");
      if (step !== 4) changeStep(4);
      return;
    }
    if (step === finalStep && !confirmed) {
      toast.error("Confirme que os dados estão corretos para enviar.");
      document.getElementById("opening-confirmed")?.focus();
      return;
    }
    if (step === finalStep) void persist(draft, finalStep, "submit");
    else void persist(draft, step + 1, "save");
  }

  const progress = documentsRequired && step === 4
    ? { title: "Envie seu documento", description: "A equipe do Slopay vai conferir o documento com os dados do cadastro." }
    : livenessRequired && step === 5
      ? { title: "Faça sua prova de vida", description: "A equipe usará uma imagem desta captura para conferir seu documento. Após a validação, a imagem fica disponível para análise por até sete dias. Você pode enviar o cadastro e retomar a captura depois." }
    : step === 2 && draft?.accountType === "PJ"
      ? { title: "Dados da sua empresa", description: "Informe os dados da empresa e de quem responde pelo contato comercial." }
    : content[step === finalStep ? 3 : step - 1];
  if (!progress) return null;
  const correcting = snapshot.state === "CHANGES_REQUESTED";
  const action = (
    <Button type="button" variant="ghost" disabled={Boolean(busy) || uploading} className="min-h-11 text-muted-foreground"
      onClick={() => void persist(draft, step, "exit")}>
      {busy === "exit" ? <LoadingIndicator /> : correcting ? <ArrowLeft aria-hidden="true" size={16} /> : <LogOut aria-hidden="true" size={16} />}
      <span>{correcting ? "Salvar e voltar" : draft ? "Salvar e sair" : "Sair"}</span>
    </Button>
  );

  if (livenessRequired && step === 5 && trackingAfterLivenessLock) {
    return <AccountOpeningTracking snapshot={snapshot} demo={demo} merchantId={merchantId} awaitingSubmission
      onEdit={() => changeStep(finalStep)} />;
  }

  return (
    <AccountOpeningLayout step={step} documents={documentsRequired} liveness={livenessRequired} action={demo ? undefined : action}>
      <section className="space-y-6 sm:space-y-7">
        <Title {...progress} />
        {step === 1 ? (
          <>
            <AccountTypeChoices current={draft?.accountType} pending={Boolean(busy)} onChoose={choose} />
            {busy === "save" && <AuthLoadingStatus>Salvando etapa…</AuthLoadingStatus>}
          </>
        ) : draft && (
          <form noValidate onSubmit={next} aria-busy={Boolean(busy)} className="grid gap-5">
            <fieldset className="grid min-w-0 gap-4" disabled={Boolean(busy)}>
              <legend className="sr-only">{progress.title}</legend>
              {step === 2 && <AccountIdentityFields owner={snapshot.owner} draft={draft} issue={fieldIssue} update={update}
                onLookup={fill} lookupEnabled={!demo && !busy} />}
              {step === 3 && <AccountAddressFields draft={draft} issue={fieldIssue} update={update}
                onLookup={fill} lookupEnabled={!demo && !busy} />}
              {documentsRequired && step === 4 && (
                <AccountOpeningDocuments documents={documents} representative={draft.accountType === "PJ"}
                  correctionReason={snapshot.state === "CHANGES_REQUESTED" ? snapshot.reason : undefined} disabled={Boolean(busy)}
                  onSending={setUploading} onUpload={updateDocument} onDocuments={setDocuments} />
              )}
              {livenessRequired && step === 5 && <AccountOpeningLivenessPanel merchantId={merchantId}
                onAttemptsExhausted={showLivenessTracking} />}
              {step === finalStep && (
                <>
                  {documentsRequired && <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-2 text-sm">
                    <span>Documento de identidade</span>
                    <Button type="button" variant="ghost" className="min-h-11" onClick={() => changeStep(4)}>
                      {documents.find((item) => item.side === "FRONT")?.kind ?? "Conferir documento"}
                    </Button>
                  </div>}
                  <AccountReview owner={snapshot.owner} draft={draft} confirmed={confirmed} onConfirm={setConfirmed} onEdit={changeStep} />
                </>
              )}
            </fieldset>
            {submitError && <OperationFailure message={submitError} />}
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5">
              <Button type="button" variant="outline" disabled={Boolean(busy) || uploading} className="h-11 px-3.5"
                onClick={() => changeStep(step === finalStep && trackingAfterLivenessLock ? step - 2 : step - 1)}>
                <ArrowLeft size={16} aria-hidden="true" />Voltar
              </Button>
              <AuthActionButton className="min-w-0" pending={busy === "save" || busy === "submit"}
                disabled={busy === "exit" || uploading || (step === 4 && !documentsReady)}
                pendingLabel={step === finalStep ? "Enviando solicitação…" : "Salvando…"}
                endIcon={<ArrowRight size={16} aria-hidden="true" />}>
                {step === finalStep ? "Enviar solicitação" : "Continuar"}
              </AuthActionButton>
            </div>
          </form>
        )}
      </section>
    </AccountOpeningLayout>
  );
}

function AccountOpeningTracking({ snapshot, onEdit, demo, merchantId, awaitingSubmission = false }: {
  snapshot: OpeningApplication & { state: keyof typeof tracking | "DRAFT" }; onEdit: () => void;
  demo?: boolean; merchantId: string; awaitingSubmission?: boolean;
}) {
  const state = snapshot.state;
  const approved = state === "APPROVED";
  const rejected = state === "REJECTED";
  const corrections = state === "CHANGES_REQUESTED";
  const pushDevice = usePushDevice(demo || awaitingSubmission ? undefined : merchantId);
  const contentRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (awaitingSubmission || document.activeElement === document.body) contentRef.current?.focus({ preventScroll: true });
  }, [awaitingSubmission]);
  return (
    <AccountOpeningLayout step={snapshot.livenessRequired ? 7 : snapshot.identityDocumentsRequired ? 6 : 5}
      documents={snapshot.identityDocumentsRequired} liveness={snapshot.livenessRequired} action={demo ? undefined : <LogoutButton compact />}>
      <section ref={contentRef} tabIndex={-1} aria-live="polite" className="space-y-5 outline-none">
        {approved || rejected ? (
          <LoadingConfirmation key={state} size={56} animate outcome={approved ? "success" : "failure"} />
        ) : (
          <div className="grid size-12 place-items-center rounded-xl border border-border bg-card text-primary">
            {corrections ? <CircleAlert size={22} aria-hidden="true" /> : <Clock3 size={22} aria-hidden="true" />}
          </div>
        )}
        <Title {...(state === "DRAFT" ? {
          title: "Envio pendente",
          description: "Revise e envie seu cadastro para que a equipe possa iniciar a análise.",
        } : tracking[state])} />
        {snapshot.livenessRequired && !approved && !rejected && <AccountOpeningLivenessPanel merchantId={merchantId} />}
        {snapshot.reason && (
          <div className="grid gap-1.5 rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">{corrections ? "O que precisa mudar" : "Motivo da decisão"}</p>
            <p className="wrap-anywhere text-pretty whitespace-pre-line text-sm">{snapshot.reason}</p>
          </div>
        )}
        {!awaitingSubmission && <dl className="grid gap-2.5 border-t border-border pt-4 text-sm">
          {snapshot.submittedAt && (
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <dt className="text-muted-foreground">Enviada em</dt>
              <dd>{formatOpeningDate(snapshot.submittedAt)}</dd>
            </div>
          )}
          {snapshot.decidedAt ? (
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <dt className="text-muted-foreground">Análise concluída em</dt>
              <dd>{formatOpeningDate(snapshot.decidedAt)}</dd>
            </div>
          ) : !corrections && (
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-1">
              <dt className="text-muted-foreground">Resultado por e-mail</dt>
              <dd className="wrap-anywhere">{snapshot.owner.email}</dd>
            </div>
          )}
        </dl>}
        {awaitingSubmission && <Button type="button" className="h-11 w-full" onClick={onEdit}>
          Revisar e enviar cadastro <ArrowRight size={16} aria-hidden="true" />
        </Button>}
        {corrections && !awaitingSubmission && <Button type="button" className="h-11 w-full" onClick={onEdit}>
          {snapshot.documents?.some((document) => document.replacementRequested) ? "Reenviar documento" : "Atualizar dados"}
        </Button>}
        {approved && <Button asChild className="h-11 w-full"><Link href="/inicio">Continuar <ArrowRight size={16} aria-hidden="true" /></Link></Button>}
        {!demo && !awaitingSubmission && <PushDeviceControls device={pushDevice} />}
      </section>
    </AccountOpeningLayout>
  );
}

function requiresDocumentCorrection(snapshot?: OpeningApplication) {
  return snapshot?.state === "CHANGES_REQUESTED" && snapshot.documents?.some((item) => item.replacementRequested) === true;
}

export function AccountOpeningScreen({ merchantId, initial, demo = false }: {
  merchantId: string; initial?: OpeningApplication; demo?: boolean;
}) {
  const [editing, setEditing] = useState<boolean>();
  const client = useQueryClient();
  const key = ["account-opening-application", merchantId];
  const query = useQuery({
    queryKey: key, initialData: initial, enabled: !demo, retry: false,
    queryFn: ({ signal }) => openingApplication.get(signal), staleTime: 15_000,
    refetchOnWindowFocus: ({ state }) => !(editing ?? requiresDocumentCorrection(state.data)) && state.data?.state !== "DRAFT",
    refetchInterval: ({ state }) => {
      const status = state.data?.state;
      return !(editing ?? requiresDocumentCorrection(state.data)) && status && ["SUBMITTED", "UNDER_REVIEW", "RESUBMITTED", "CHANGES_REQUESTED", "REJECTED"].includes(status)
        ? 20_000 : false;
    },
  });
  const snapshot = query.data;

  async function save(input: SaveOpeningApplication) {
    await client.cancelQueries({ queryKey: key });
    const result = demo && snapshot ? {
      ...snapshot, draft: input.action === "SUBMIT" ? null : input.draft,
      state: input.action === "SUBMIT" ? "SUBMITTED" as const : snapshot.state,
      submittedAt: input.action === "SUBMIT" ? new Date().toISOString() : snapshot.submittedAt,
      nextStep: input.nextStep, version: input.version + 1,
    } : await openingApplication.save(input).catch(async (error: unknown) => {
      if (!(error instanceof ApiError) || ![409, 503].includes(error.status)) throw error;
      const latest = await openingApplication.get(AbortSignal.timeout(3500)).catch(() => null);
      if (!latest || latest.state === "DRAFT" || latest.state === "CHANGES_REQUESTED") throw error;
      return latest;
    });
    if (input.action === "SUBMIT") setEditing(undefined);
    else if (snapshot?.state === "CHANGES_REQUESTED") setEditing(true);
    client.setQueryData(key, result);
    return result;
  }

  return (
    <>
      {!demo && <SessionMonitor />}
      {!snapshot ? (
        <AccountOpeningLayout step={5} action={<LogoutButton compact />}>
          <div className="space-y-4">
            {query.isError ? (
              <>
                <OperationFailure message="Não foi possível consultar sua solicitação." />
                <Button type="button" variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button>
              </>
            ) : <AuthLoadingStatus>Consultando sua solicitação…</AuthLoadingStatus>}
          </div>
        </AccountOpeningLayout>
      ) : snapshot.state === "DRAFT" || (snapshot.state === "CHANGES_REQUESTED" && (editing ?? requiresDocumentCorrection(snapshot))) ? (
        <DraftWizard key={snapshot.state} snapshot={{ ...snapshot, state: snapshot.state }} save={save} demo={demo}
          merchantId={merchantId} onExit={() => setEditing(false)} />
      ) : (
        <AccountOpeningTracking snapshot={{ ...snapshot, state: snapshot.state }} onEdit={() => setEditing(true)} demo={demo} merchantId={merchantId} />
      )}
    </>
  );
}
