"use client";

import { useDevelopmentFeatures } from "@/providers/app-providers";
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { DashboardPixNotice } from "@/components/layout/dashboard-pix-notices";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BrazilianInput } from "@/components/ui/brazilian-input";
import { Input } from "@/components/ui/input";
import { LoadingIndicator, OperationFailure } from "@/components/ui/loading-indicator";
import { ToastNotice } from "@/components/ui/toast-notice";
import { ApiError } from "@/lib/api-client";
import { formatCentsToBrl } from "@/lib/money";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { pixConditionsSchema, pixConditionsUnavailable } from "@/features/account/pix-conditions";
import { PixSplitRuleSelect } from "@/features/pix-split/pix-split-rule-select";
import { splitId } from "@/features/pix-split/pix-split";
import { cn } from "@/lib/utils";
import { isValidCPF } from "@/lib/validators";
import { usePreferences } from "@/providers/preferences-provider";
import { pixMinimumMessage, EFI_SANDBOX_AUTO_CONFIRM_LIMIT_IN_CENTS, MAX_PIX_AMOUNT_IN_CENTS, MIN_PIX_AMOUNT_IN_CENTS, pixAmountSchema, pixExternalIdSchema, pixPayerSchema, pixPaymentIdSchema, type PixReceipt, type PixReceiveGateway } from "../pix-receipt";
import { PixAmountField } from "./pix-amount-field";
import { PixFlowTitle, PixOperationSurface } from "./pix-operation-surface";
import { PixReceiptCard, receiptStatusLabels } from "./pix-receipt-card";
import { PixReceiptDetails } from "./pix-receipt-details";

type ChargeIntent = { amountInCents: number; key: string; externalId?: string; splitRuleId?: string };
type Tracking =
  | { receipt: PixReceipt }
  | { reference: { id: string; amountInCents: number } };
type Mode = "demo" | "sandbox" | "live";
type StoredTracking = { intent: ChargeIntent } | { receipt: Pick<PixReceipt, "id" | "amountInCents"> };

function writeTracking(key: string, data: StoredTracking | null) {
  try {
    if (data) sessionStorage.setItem(key, JSON.stringify(data));
    else sessionStorage.removeItem(key);
  } catch {
    // The current page can still follow the operation when storage is disabled.
  }
}

function waiting(receipt: PixReceipt) {
  return receipt.status === "preparing" || receipt.status === "pending";
}

function getError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function shouldRetryStatus(count: number, failure: Error) {
  return count < 1 && (!(failure instanceof ApiError) || failure.status >= 500);
}

export function DashboardPixReceive({ gateway, environment, accountId, available = true, inline = false, canShareCheckout, externalIdAvailable, onReceiptChange }: {
  gateway: PixReceiveGateway;
  environment: Mode;
  accountId: string;
  available?: boolean;
  inline?: boolean;
  canShareCheckout?: boolean;
  externalIdAvailable?: boolean;
  onReceiptChange: () => void;
}) {
  const amountId = useId();
  const queryClient = useQueryClient();
  const { reduceMotion } = usePreferences();
  const [dialogOpen, setOpen] = useState(false);
  const open = inline || dialogOpen;
  const [amountInCents, setAmountInCents] = useState(0);
  const [payerName, setPayerName] = useState("");
  const [payerDocument, setPayerDocument] = useState("");
  const [payerEmail, setPayerEmail] = useState("");
  const [payerEmailError, setPayerEmailError] = useState("");
  const [externalId, setExternalId] = useState("");
  const [splitRuleId, setSplitRuleId] = useState("");
  const [externalIdError, setExternalIdError] = useState("");
  const live = environment === "live";
  const remember = environment !== "demo";
  const [amountError, setAmountError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [intent, setIntent] = useState<ChargeIntent | null>(null);
  const [tracking, setTracking] = useState<Tracking | null>(null);
  const [numberAnimation, setNumberAnimation] = useState<{ from: number; sequence: number } | null>(null);
  const [animateOutcome, setAnimateOutcome] = useState(false);
  const development = useDevelopmentFeatures();
  const [simulationRequestedFor, setSimulationRequestedFor] = useState<string>();
  const [manualCheck, setManualCheck] = useState<{ id: string; until: number }>();
  const formInput = useRef<HTMLInputElement>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const noticeOrigin = useRef<HTMLElement | null>(null);
  const submittingLock = useRef(false);
  const nextAnimation = useRef(0);
  const lastStatus = useRef<{ id: string; status: PixReceipt["status"] }>(null);
  const storeKey = "slopay:pix-receive:" + environment + ":" + accountId;
  const trackedReference = tracking && ("receipt" in tracking ? tracking.receipt : tracking.reference);
  const initialReceipt = tracking && "receipt" in tracking ? tracking.receipt : undefined;
  const queryKey = ["dashboard-pix", environment, accountId, trackedReference?.id] as const;

  useEffect(() => {
    if (!remember) return;

    try {
      const saved = JSON.parse(sessionStorage.getItem(storeKey) ?? "null") as StoredTracking | null;
      if (!saved) return;
      if ("receipt" in saved && pixPaymentIdSchema.safeParse(saved.receipt?.id).success &&
        pixAmountSchema.safeParse(saved.receipt.amountInCents).success) {
        setTracking({ reference: saved.receipt });
      } else if ("intent" in saved && pixPaymentIdSchema.safeParse(saved.intent?.key).success &&
        pixAmountSchema.safeParse(saved.intent.amountInCents).success &&
        pixExternalIdSchema.optional().safeParse(saved.intent.externalId).success &&
        splitId.optional().safeParse(saved.intent.splitRuleId).success) {
        setIntent(saved.intent);
        setAmountInCents(saved.intent.amountInCents);
        setExternalId(saved.intent.externalId ?? "");
        setSplitRuleId(saved.intent.splitRuleId ?? "");
      }
    } catch {
      // Ignore stale or unavailable session storage.
    }
  }, [remember, storeKey]);

  // The backend reports the platform minimum; the constant only covers the time before it answers.
  const conditions = useQuery({
    queryKey: ["pix-conditions", accountId],
    queryFn: ({ signal }) => requestPixGateway("/api/payments/pix/conditions", pixConditionsSchema, pixConditionsUnavailable, { signal }),
    enabled: remember && open,
    retry: false,
    staleTime: 60_000,
  });
  const minimumCharge = conditions.data?.environment ? conditions.data.minimumChargeInCents : MIN_PIX_AMOUNT_IN_CENTS;
  const payerCpfRequired = Boolean(conditions.data?.environment && conditions.data.payerCpfRequired);
  const payerEmailSupported = live && !payerCpfRequired && conditions.data?.environment === "live" && conditions.data.payerEmailSupported;
  const payerEmailRequired = payerEmailSupported && conditions.data?.environment === "live" && conditions.data.payerEmailRequired === true;
  const minimumMessage = minimumCharge === MIN_PIX_AMOUNT_IN_CENTS ? pixMinimumMessage
    : `O valor mínimo para receber Pix é ${formatCentsToBrl(minimumCharge)}.`;

  const status = useQuery({
    queryKey,
    enabled: Boolean(trackedReference),
    initialData: initialReceipt,
    staleTime: 3_000,
    queryFn: async ({ signal }) => {
      if (!trackedReference) throw new ApiError("Cobrança não encontrada.", 404);
      const result = await gateway.get(trackedReference.id, signal);
      if (result.amountInCents !== trackedReference.amountInCents) {
        throw new ApiError("O valor da cobrança não pôde ser confirmado.", 503);
      }
      return result;
    },
    retry: shouldRetryStatus,
    refetchOnWindowFocus: (query) => !query.state.data || waiting(query.state.data),
    refetchInterval: (query) => {
      const error = query.state.error;
      if (error instanceof ApiError && [401, 403, 404].includes(error.status)) return false;
      const receipt = query.state.data ?? initialReceipt;
      if (receipt?.status === "review" && manualCheck?.id === receipt.id && Date.now() < manualCheck.until) return 2_000;
      if (receipt && !waiting(receipt)) return false;
      if (!trackedReference) return false;
      if (error) return 15_000;
      return receipt?.status === "pending" ? 5_000 : 2_000;
    },
  });
  const observedReceipt = status.data ?? initialReceipt;
  const knownReceipt = observedReceipt ?? (trackedReference ? {
    ...trackedReference, status: "preparing" as const, qrCodeAvailable: false,
  } : undefined);
  const inaccessible = status.error instanceof ApiError && [401, 403, 404].includes(status.error.status);
  const receipt = knownReceipt && inaccessible
    ? { ...knownReceipt, status: "unavailable" as const, qrCodeAvailable: false }
    : knownReceipt;
  const receiptId = receipt?.id;
  const receiptFinished = Boolean(receipt && !waiting(receipt));
  const statusUnavailable = !inaccessible && status.errorUpdatedAt > status.dataUpdatedAt;
  const canFetchQr = Boolean(receipt?.status === "pending" && receipt.qrCodeAvailable && gateway.qrCode);
  const createdQr = initialReceipt?.qrCode ?? undefined;
  const qrCode = useQuery({
    queryKey: [...queryKey, "qr"],
    queryFn: ({ signal }) => gateway.qrCode!(receipt!.id, signal),
    initialData: createdQr,
    enabled: open && canFetchQr && !createdQr,
    staleTime: 60_000,
    retry: shouldRetryStatus,
  });

  useLayoutEffect(() => {
    if (!observedReceipt) return;
    const { id, status } = observedReceipt;
    const previous = lastStatus.current;
    if (previous?.id === id && previous.status === status) return;
    lastStatus.current = { id, status };
    if (previous?.id === id && (status === "paid" || status === "failed")) {
      setAnimateOutcome(!reduceMotion && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      if (status === "paid") onReceiptChange();
    }
  }, [onReceiptChange, observedReceipt, reduceMotion]);

  useEffect(() => {
    if (!open) return;
    (receiptId ? detailHeading.current : formInput.current)?.focus({ preventScroll: true });
  }, [open, receiptId, receiptFinished]);

  useEffect(() => {
    if (open && amountError) formInput.current?.focus({ preventScroll: true });
  }, [open, amountError]);

  function changeOpen(next: boolean) {
    setNumberAnimation(null);
    if (receiptFinished) setAnimateOutcome(false);
    setOpen(next);
  }

  function edit(cents: number) {
    setAmountInCents(cents);
    setNumberAnimation(null);
    setAmountError("");
    setSubmitError("");
  }

  function choosePreset(cents: number) {
    if (amountInCents !== cents) setNumberAnimation({ from: amountInCents, sequence: ++nextAnimation.current });
    setAmountInCents(cents);
    setAmountError("");
    setSubmitError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!available || submittingLock.current) return;
    const amount = pixAmountSchema.safeParse(intent?.amountInCents ?? amountInCents);
    if (!amount.success) {
      const minimum = remember ? minimumCharge : 1;
      setAmountError(`Informe um valor entre ${formatCentsToBrl(minimum)} e ${formatCentsToBrl(MAX_PIX_AMOUNT_IN_CENTS)}.`);
      return;
    }
    if (!intent && remember && amount.data < minimumCharge) {
      setAmountError(minimumMessage);
      return;
    }

    if (payerEmailRequired && !payerEmail.trim()) {
      setPayerEmailError("Informe o e-mail do pagador para gerar o Pix.");
      return;
    }
    if (payerCpfRequired && !isValidCPF(payerDocument)) {
      toast.error("Informe o CPF válido do titular da conta que vai pagar este Pix.");
      return;
    }
    const payer = live || payerCpfRequired ? pixPayerSchema.safeParse({ name: payerName, document: payerDocument.replace(/[./-]/g, ""),
      email: payerEmailSupported ? payerEmail.trim() || undefined : undefined }) : undefined;
    if (payer && !payer.success) {
      toast.error("Confira os dados do pagador.");
      return;
    }

    const reference = pixExternalIdSchema.optional().safeParse(intent?.externalId ?? (externalId.trim() || undefined));
    if (!reference.success) {
      setExternalIdError("Use até 128 caracteres ASCII sem espaços.");
      return;
    }

    const currentIntent = intent ?? { amountInCents: amount.data, key: crypto.randomUUID(), externalId: reference.data,
      splitRuleId: splitRuleId || undefined };
    submittingLock.current = true;
    setSubmitting(true);
    setIntent(currentIntent);
    setSubmitError("");
    if (remember) writeTracking(storeKey, { intent: currentIntent });
    try {
      const result = await gateway.create(currentIntent.amountInCents, currentIntent.key, payer?.data, currentIntent.externalId, currentIntent.splitRuleId);
      setTracking({ receipt: result });
      setIntent(null);
      setPayerName("");
      setPayerDocument("");
      setPayerEmail("");
      setPayerEmailError("");
      setExternalId("");
      setSplitRuleId("");
      setAnimateOutcome((result.status === "paid" || result.status === "failed") &&
        !reduceMotion && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      if (remember) {
        writeTracking(storeKey, { receipt: { id: result.id, amountInCents: result.amountInCents } });
      }
      onReceiptChange();
    } catch (error) {
      const message = getError(error, "Não foi possível gerar a cobrança Pix.");
      const belowMinimum = error instanceof ApiError && error.code === "PIX_AMOUNT_BELOW_MINIMUM";
      if (belowMinimum || environment === "demo" ||
        (!intent && error instanceof ApiError && ([400, 401, 403, 404, 422, 429].includes(error.status) ||
          error.code === "SPLIT_ROUTE_UNAVAILABLE"))) {
        setIntent(null);
        if (remember) writeTracking(storeKey, null);
      }
      if (belowMinimum) setAmountError(message);
      else setSubmitError(message);
    } finally {
      submittingLock.current = false;
      setSubmitting(false);
    }
  }

  // Each provider simulates through its own Sandbox flow; the receipt changes only after the gateway confirms it.
  const sandboxPending = !live && development && receipt?.status === "pending";
  const efi = receipt?.providerCode === "EFI";
  const efiSimulable = efi && receipt.amountInCents <= EFI_SANDBOX_AUTO_CONFIRM_LIMIT_IN_CENTS;
  // Mercado Pago approves test charges by itself, so there is nothing to simulate.
  const autoApproved = receipt?.providerCode === "MERCADO_PAGO";
  const pagBank = receipt?.providerCode === "PAGBANK";
  const simulationGuide = !sandboxPending ? undefined
    : autoApproved ? "O Mercado Pago aprova automaticamente as cobranças de teste. O recebimento aparece quando o gateway confirmar o pagamento."
    : pagBank ? "O PagBank confirma Pix de até R$ 100,00 automaticamente. Acima de R$ 100,00 até R$ 200,00, a confirmação leva cerca de cinco minutos."
    : efi
      ? efiSimulable
        ? "A Efí Homologação confirma automaticamente cobranças de até R$ 10,00. A simulação consulta essa confirmação no provedor."
        : "A Efí Homologação confirma somente cobranças de até R$ 10,00. Gere uma nova cobrança nesse limite para simular o pagamento."
      : gateway.requestSimulation || gateway.simulate
        ? receipt?.providerCode === "INTER"
          ? "O sandbox do Inter paga a cobrança e o gateway confirma o recebimento na consulta seguinte."
          : receipt?.providerCode === "WOOVI"
          ? "A Woovi Sandbox paga a cobrança e o gateway confirma o recebimento pelo webhook ou na consulta seguinte."
          : "O Asaas Sandbox confirma o pagamento e o gateway registra o recebimento pelo webhook."
        : undefined;
  const canSimulate = Boolean(simulationGuide) && !autoApproved && !pagBank && (efi ? efiSimulable && Boolean(gateway.requestReconciliation) : true);

  async function simulate() {
    if (!receipt) return;
    if (receipt.providerCode === "EFI") {
      await gateway.requestReconciliation!(receipt.id);
      setSimulationRequestedFor(receipt.id);
      setManualCheck({ id: receipt.id, until: Date.now() + 20_000 });
      void status.refetch({ cancelRefetch: false });
      return;
    }
    if (gateway.requestSimulation) {
      await gateway.requestSimulation(receipt.id);
      setSimulationRequestedFor(receipt.id);
      void status.refetch({ cancelRefetch: false });
      return;
    }
    if (!gateway.simulate) return;
    await queryClient.cancelQueries({ queryKey, exact: true });
    const updated = await gateway.simulate(receipt.id);
    queryClient.setQueryData(queryKey, updated);
  }

  const reconciliation = useMutation({
    mutationFn: (id: string) => gateway.requestReconciliation!(id),
    onSuccess: (_, id) => {
      setManualCheck({ id, until: Date.now() + 20_000 });
      toast.success("Consulta encaminhada.");
      void status.refetch({ cancelRefetch: false });
    },
    onError: (error) => toast.error(getError(error, "Não foi possível consultar a cobrança.")),
  });

  function startNewCharge() {
    setTracking(null);
    setAnimateOutcome(false);
    setSimulationRequestedFor(undefined);
    setAmountInCents(0);
    setAmountError("");
    setExternalIdError("");
    setSubmitError("");
    if (remember) writeTracking(storeKey, null);
  }

  function openFromNotice(origin: HTMLElement | null) {
    if (inline) {
      detailHeading.current?.scrollIntoView({ block: "nearest" });
      detailHeading.current?.focus({ preventScroll: true });
      return;
    }
    noticeOrigin.current = origin;
    changeOpen(true);
  }

  return (
    <>
      <ToastNotice
        variant="warning"
        message={receipt?.status === "review" ? "Consulte esta cobrança antes de emitir outra para o mesmo pagamento." : null}
        persistent
      />
      <PixOperationSurface
        inline={inline}
        open={open}
        onOpenChange={changeOpen}
        trigger={
          <button ref={trigger} type="button" aria-label="Receber Pix" onClick={() => { noticeOrigin.current = null; }}
            className="flex flex-col items-center justify-center rounded-xl border border-border bg-card/60 p-4 text-center transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <span className="mb-2 grid size-10 place-items-center rounded-full bg-success-surface text-success">
              <ArrowDownLeft aria-hidden="true" className="size-5" />
            </span>
            <span className="text-sm font-semibold">Receber Pix</span>
            <span className="mt-0.5 text-[11px] text-muted-foreground">Criar cobrança QR</span>
          </button>
        }
        onOpenAutoFocus={(event) => {
          if (!receipt && !intent && formInput.current) {
            event.preventDefault();
            formInput.current.focus();
          }
        }}
        onCloseAutoFocus={(event) => {
          const origin = noticeOrigin.current;
          noticeOrigin.current = null;
          if (origin?.isConnected) {
            event.preventDefault();
            origin.focus({ preventScroll: true });
          }
        }}
      >
        {receipt ? (
          <PixReceiptDetails
            receipt={receipt}
            environment={environment}
            inline={inline}
            headingRef={detailHeading}
            statusUnavailable={statusUnavailable}
            statusFetching={status.isFetching}
            code={!qrCode.isError ? qrCode.data : undefined}
            qrError={qrCode.isError ? getError(qrCode.error, "Não foi possível obter o QR Code.") : undefined}
            qrFetching={qrCode.isFetching}
            onRetryQr={async () => {
              const updated = await status.refetch({ cancelRefetch: false });
              if (canFetchQr && !updated.isError && updated.data?.status === "pending" && updated.data.qrCodeAvailable) {
                void qrCode.refetch({ cancelRefetch: false });
              }
            }}
            onSimulate={environment === "demo" ? (development && gateway.simulate ? simulate : undefined)
              : canSimulate ? simulate : undefined}
            simulation={simulationGuide}
            simulationRequested={simulationRequestedFor === receipt.id}
            onReconcile={!live && gateway.requestReconciliation &&
              (receipt.status === "review" || (efi && receipt.status === "pending" && !canSimulate))
              ? () => reconciliation.mutate(receipt.id) : undefined}
            reconciling={reconciliation.isPending}
            animateOutcome={animateOutcome}
            onOutcomeEnd={() => setAnimateOutcome(false)}
            onClose={inline ? undefined : () => changeOpen(false)}
            onNew={startNewCharge}
            canShareCheckout={canShareCheckout}
          />
        ) : (
          <>
            {!inline && <PixFlowTitle inline={false} className="sr-only">Receber Pix</PixFlowTitle>}
            <form className="space-y-5" onSubmit={submit} aria-busy={submitting}>
              <PixAmountField
                id={amountId}
                inputRef={formInput}
                cents={amountInCents}
                showHeading={!inline}
                animation={numberAnimation}
                disabled={submitting || Boolean(intent)}
                invalid={Boolean(amountError)}
                onEdit={edit}
                onPreset={choosePreset}
                onAnimationEnd={() => setNumberAnimation(null)}
              />
              {amountError && <span id={amountId + "-error"} className="sr-only">{amountError}</span>}
              <ToastNotice message={amountError} persistent />
              {(live || payerCpfRequired) && <fieldset className="grid gap-3" disabled={submitting}>
                <legend className="mb-2 text-sm font-semibold">Pagador</legend>
                <label className="grid gap-1.5 text-sm font-medium">
                  {payerCpfRequired ? "Nome completo" : "Nome completo ou razão social"}
                  <Input value={payerName} onChange={event => setPayerName(event.currentTarget.value)} maxLength={100} required className="h-11" />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  {payerCpfRequired ? "CPF do pagador" : "CPF ou CNPJ"}
                  <BrazilianInput mask={payerCpfRequired ? "CPF" : "CPF_OR_CNPJ"} inputMode="numeric" value={payerDocument}
                    aria-describedby={payerCpfRequired ? amountId + "-payer-cpf" : undefined}
                    onChange={event => setPayerDocument(event.currentTarget.value)} required className="h-11" />
                </label>
                {payerCpfRequired && <p id={amountId + "-payer-cpf"} className="text-sm text-muted-foreground">Informe o CPF do titular da conta que vai pagar este Pix.</p>}
                {payerEmailSupported && <label className="grid gap-1.5 text-sm font-medium">
                  E-mail {!payerEmailRequired && <span className="font-normal text-muted-foreground">Obrigatório para Mercado Pago</span>}
                  <Input type="email" autoComplete="email" value={payerEmail} maxLength={254} aria-required={payerEmailRequired || undefined}
                    aria-invalid={Boolean(payerEmailError)} aria-describedby={payerEmailError ? amountId + "-payer-email-error" : undefined}
                    onChange={event => { setPayerEmail(event.currentTarget.value); setPayerEmailError(""); }} className="h-11" />
                  {payerEmailError && <span id={amountId + "-payer-email-error"} role="alert" className="font-normal text-destructive">{payerEmailError}</span>}
                </label>}
              </fieldset>}
              {externalIdAvailable && <div className="grid gap-1.5">
                <label htmlFor={amountId + "-external-id"} className="text-sm font-medium">
                  Referência externa <span className="font-normal text-muted-foreground">(opcional)</span>
                </label>
                <Input id={amountId + "-external-id"} value={externalId} maxLength={128}
                  placeholder="Ex. pedido-123" autoComplete="off" disabled={submitting || Boolean(intent)}
                  aria-invalid={Boolean(externalIdError)}
                  aria-describedby={externalIdError ? amountId + "-external-id-error" : undefined}
                  onChange={event => { setExternalId(event.currentTarget.value); setExternalIdError(""); }} className="h-11" />
                {externalIdError && <p id={amountId + "-external-id-error"} role="alert" className="text-sm text-destructive">{externalIdError}</p>}
              </div>}
              {live && <PixSplitRuleSelect value={splitRuleId} onChange={setSplitRuleId}
                active={open || inline} disabled={submitting || !!intent} />}
              {submitError && (intent
                ? <p role="status" className="text-sm text-muted-foreground">{submitError}</p>
                : <OperationFailure message={submitError} />)}
              <Button
                type="submit"
                disabled={submitting || !available}
                aria-describedby={!available ? amountId + "-availability" : undefined}
                className="h-11 w-full"
              >
                {submitting && <LoadingIndicator />}
                {submitting ? "Gerando cobrança…" : intent ? "Retomar cobrança" : "Receber"}
              </Button>
            </form>
          </>
        )}
      </PixOperationSurface>
      {receipt && observedReceipt && (
        <DashboardPixNotice
          notice={{
            id: receipt.id,
            kind: "receive",
            status: receipt.status,
            title: receiptStatusLabels[receipt.status],
            amountInCents: receipt.amountInCents,
            tone: receipt.status === "paid" ? "success" : waiting(receipt) ? "info" : "warning",
          }}
          visible={!open}
          onOpen={waiting(receipt) ? openFromNotice : undefined}
          renderToast={(dismiss) => (
            <PixReceiptCard
              receipt={receipt}
              environment={environment}
              checkingError={status.isError}
              onOpen={() => openFromNotice(null)}
              onDismiss={() => {
                dismiss();
                trigger.current?.focus({ preventScroll: true });
              }}
              onCheck={() => status.refetch()}
              animateOutcome={animateOutcome}
              onOutcomeEnd={() => setAnimateOutcome(false)}
            />
          )}
        />
      )}
    </>
  );
}
