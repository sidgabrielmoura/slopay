"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, RotateCw } from "lucide-react";
import { BrandImage } from "@/components/shared/brand-image";
import { Button } from "@/components/ui/button";
import { ImageLoadingSurface } from "@/components/ui/image-loading";
import { Input } from "@/components/ui/input";
import { LoadingConfirmation, LoadingIndicator, OperationFailure } from "@/components/ui/loading-indicator";
import { useTurnstile } from "@/components/ui/turnstile";
import type { PixReceiptCode } from "@/features/pix-receive/pix-receipt";
import { ApiError } from "@/lib/api-client";
import { checkoutLinkUnavailable, checkoutTokenSchema,
  checkoutCardUnavailable, checkoutStartUnavailable, resolveCheckout, resolveCheckoutStatus, startCheckout,
  startCheckoutCard, type PublicCheckout } from "./checkout-gateway";
import { checkoutMethodsForWallet, defaultCheckoutDraft, type CheckoutPaymentMethod } from "./checkout-draft";
import { CheckoutNoticeStrip } from "./checkout-notice-strip";
import type { CheckoutPayer } from "./checkout-payer";
import { CheckoutPayerForm } from "./checkout-payer-form";
import { checkoutQuote, defaultCheckoutPaymentTerms } from "./checkout-payment-terms";
import { CheckoutPreview } from "./checkout-preview";

export function PublicCheckoutPage() {
  const [token, setToken] = useState<string | null>();
  useEffect(() => {
    const readLink = () => setToken(checkoutTokenSchema.safeParse(window.location.hash.slice(1)).data ?? null);
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  if (token === undefined) return <CheckoutLoading />;
  if (!token) {
    if (new URLSearchParams(window.location.search).has("retorno")) {
      return <CheckoutUnavailable title="Volte ao link original"
        message="Abra o link que você recebeu para consultar o status do pagamento com cartão." />;
    }
    return <CheckoutUnavailable />;
  }
  return <PublicCheckoutLoader key={token} token={token} />;
}

function PublicCheckoutLoader({ token }: { token: string }) {
  const checkout = useQuery({
    queryKey: ["public-checkout", token],
    queryFn: ({ signal }) => resolveCheckout(token, signal),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  if (checkout.isPending && !checkout.isFetched) return <CheckoutLoading />;
  if (!checkout.data) {
    if (checkout.error instanceof ApiError && checkout.error.status === 404) return <CheckoutUnavailable />;
    return <CheckoutUnavailable title="Checkout indisponível" message="Não foi possível carregar esta cobrança agora."
      onRetry={() => void checkout.refetch({ cancelRefetch: false })} fetching={checkout.isFetching} />;
  }
  return <PublicCheckoutPayment token={token} checkout={checkout.data} />;
}

function PublicCheckoutPayment({ token, checkout }: { token: string; checkout: PublicCheckout }) {
  const draft = checkout.design ?? defaultCheckoutDraft;
  const defaultMethod = checkout.paymentMethods.includes("PIX") ? "PIX" : "CREDIT_CARD";
  const [method, setMethod] = useState<CheckoutPaymentMethod>(checkout.resumeCardAvailable ? "CREDIT_CARD" : defaultMethod);
  const [previousAmount, setPreviousAmount] = useState<number | null>(null);
  const [expiresAt, setExpiresAt] = useState(checkout.expiresAt);
  const [expired, setExpired] = useState(() => Date.parse(checkout.expiresAt) <= Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [waitingPix, setWaitingPix] = useState<CheckoutPayer | null>(null);
  const [startError, setStartError] = useState("");
  const startLock = useRef(false);
  const pixCheck = useTurnstile("checkout_pix");
  const cardCheck = useTurnstile("checkout_card");
  const { withToken: withPixToken } = pixCheck;

  useEffect(() => {
    if (expired) return;
    const timer = window.setTimeout(() => setExpired(true), Math.max(0, Date.parse(expiresAt) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiresAt, expired]);

  const updates = useQuery({
    queryKey: ["public-checkout-status", token],
    queryFn: ({ signal }) => resolveCheckoutStatus(token, signal),
    initialData: { status: checkout.status, settledAt: checkout.settledAt, settledDate: checkout.settledDate,
      confirmedAt: checkout.confirmedAt, successUrl: checkout.successUrl, failureUrl: checkout.failureUrl,
      resumeCardAvailable: checkout.resumeCardAvailable,
      cardCheckoutAvailable: checkout.cardCheckoutAvailable, pixSwitchAvailable: checkout.pixSwitchAvailable,
      cardCancellationPending: checkout.cardCancellationPending,
      installmentCount: checkout.installmentCount, paymentAmountInCents: checkout.paymentAmountInCents,
      method: checkout.method, paymentError: checkout.paymentError, sandbox: checkout.sandbox },
    gcTime: 0,
    retry: false,
    enabled: !expired,
    staleTime: 0,
    refetchOnMount: false,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const current = query.state.data?.status;
      if (expired || (query.state.error instanceof ApiError && query.state.error.status === 404)) return false;
      const startingPix = current === "ready" && (waitingPix || (submitted && !query.state.data?.paymentError));
      if (current === "review") return 20_000;
      if (current === "pending" || current === "preparing" || startingPix) {
        return query.state.error ? 15_000 : current === "pending" ? 6_000 : 2_500;
      }
      return false;
    },
  });
  const state = updates.data;
  const refetchStatus = updates.refetch;
  const status = submitted && state.status === "ready" && !state.paymentError ? "preparing" : state.status;
  const paid = status === "paid";
  const missing = updates.error instanceof ApiError && updates.error.status === 404;
  const returnUrl = expired || missing ? undefined : paid ? state.successUrl : status === "failed" ? state.failureUrl : undefined;
  const pendingCard = status === "preparing" && state.method === "CREDIT_CARD";
  const waitingForClosure = (status === "ready" || pendingCard) && Boolean(state.cardCancellationPending || waitingPix);
  const methods = checkoutMethodsForWallet(checkout.paymentMethods,
    state.cardCheckoutAvailable === true && (!pendingCard || state.resumeCardAvailable === true));
  const canChoose = methods.length > 0 && (status === "ready" || (pendingCard && (state.resumeCardAvailable || state.pixSwitchAvailable)));
  const selectedMethod = methods.includes(method) ? method : methods[0] ?? defaultMethod;
  const paymentTerms = checkout.paymentTerms ?? defaultCheckoutPaymentTerms;
  const subtotal = checkout.subtotalInCents ?? checkout.amountInCents;
  const activeMethod = canChoose || waitingForClosure ? selectedMethod : state.method ?? defaultMethod;
  const quote = checkoutQuote(subtotal, paymentTerms, activeMethod);

  function changePayment(next: CheckoutPaymentMethod) {
    if (next !== selectedMethod) setPreviousAmount(quote.totalInCents);
    setStartError("");
    setMethod(next);
  }

  useEffect(() => {
    const restore = (event: PageTransitionEvent) => { if (event.persisted && !expired) void refetchStatus(); };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [expired, refetchStatus]);

  const codeRequest = useQuery({
    queryKey: ["public-checkout-code", token],
    queryFn: ({ signal }) => resolveCheckout(token, signal),
    enabled: !expired && !missing && status === "pending" && state.method !== "CREDIT_CARD" && !checkout.code,
    gcTime: 0,
    retry: false,
    staleTime: Infinity,
  });
  const fetchedCode = codeRequest.data?.code;
  const codeExpiry = codeRequest.data?.expiresAt;
  useEffect(() => {
    if (fetchedCode && codeExpiry) setExpiresAt(codeExpiry);
  }, [fetchedCode, codeExpiry]);
  const code = !expired && !missing && status === "pending" &&
    (!codeExpiry || Date.parse(codeExpiry) > Date.now()) ? checkout.code ?? fetchedCode : null;
  const message = expired || missing ? checkoutLinkUnavailable
    : status === "ready" && !methods.length ? "Peça um novo link à loja para concluir o pagamento."
    : status === "refunded" ? state.paymentError ?? "Esta cobrança foi encerrada após um estorno."
    : status === "failed" ? state.paymentError ?? "O pagamento desta cobrança foi encerrado sem confirmação."
    : "O pagamento desta cobrança está indisponível.";

  async function openCard() {
    if (startLock.current || expired || !methods.includes("CREDIT_CARD")) return;
    startLock.current = true;
    setSubmitting(true);
    setStartError("");
    try {
      const checkout = await cardCheck.withToken(challenge => startCheckoutCard(token, challenge));
      window.location.assign(checkout.redirectUrl);
    } catch (error) {
      setStartError(error instanceof ApiError ? error.message : checkoutCardUnavailable);
      void updates.refetch();
    } finally {
      startLock.current = false;
      setSubmitting(false);
    }
  }

  const generate = useCallback(async (payer: CheckoutPayer) => {
    if (startLock.current || expired) return;
    startLock.current = true;
    setSubmitting(true);
    setStartError("");
    setPreviousAmount(null);
    try {
      const response = await withPixToken(challenge => startCheckout(token, payer, challenge));
      setWaitingPix(response.waitingForCard ? payer : null);
      if (!response.waitingForCard) setSubmitted(true);
      await refetchStatus();
    } catch (error) {
      setWaitingPix(null);
      if (error instanceof ApiError && error.status === 404) setExpired(true);
      else {
        setStartError(error instanceof ApiError ? error.message : checkoutStartUnavailable);
        void refetchStatus();
      }
    } finally {
      startLock.current = false;
      setSubmitting(false);
    }
  }, [expired, refetchStatus, token, withPixToken]);

  useEffect(() => {
    if (!waitingPix || submitting) return;
    if (expired || missing || state.status === "paid" || state.status === "failed" || state.status === "refunded" ||
      state.status === "review" || state.status === "unavailable") {
      setWaitingPix(null);
    } else if (state.status === "ready" && !updates.isError) {
      setWaitingPix(null);
      void generate(waitingPix);
    }
  }, [expired, generate, missing, state.status, submitting, updates.isError, waitingPix]);

  let payment;
  if (expired || missing) {
    payment = <OperationFailure message={message} />;
  } else if (waitingForClosure) {
    payment = <CheckoutPreparing card switchingToPix error={startError} />;
  } else if (canChoose) {
    payment = <CheckoutPayerForm buttonText={draft.buttonText} methods={methods} busy={submitting}
      payerCpfRequired={checkout.payerCpfRequired}
      resumeCard={pendingCard && state.resumeCardAvailable} switchingFromCard={pendingCard && state.pixSwitchAvailable}
      method={selectedMethod} onMethodChange={changePayment} onOpenCard={() => void openCard()}
      error={startError || state.paymentError} onSubmit={(payer) => void generate(payer)} />;
  } else if (code) {
    payment = <CheckoutCode code={code} statusUnavailable={updates.isError} />;
  } else if (status === "pending" && codeRequest.isError) {
    payment = (
      <div className="grid gap-3">
        <OperationFailure message="Não foi possível carregar o código Pix." />
        <Button type="button" variant="outline" className="h-11" disabled={codeRequest.isFetching}
          onClick={() => void codeRequest.refetch()}>Tentar carregar o QR Code</Button>
      </div>
    );
  } else if (status === "preparing" || status === "pending") {
    payment = <CheckoutPreparing card={state.method === "CREDIT_CARD"} error={startError} />;
  } else if (status === "review") {
    payment = <div role="status" className="grid gap-1.5 rounded-lg border border-border bg-card p-4 text-sm">
      <p className="font-semibold">{state.settlementPending ? "Pix pago" : "Pix em revisão"}</p>
      <p className="text-pretty text-muted-foreground">{state.settlementPending ? "O crédito está em conciliação."
        : state.paymentError ?? "A confirmação deste Pix está em revisão."}</p>
    </div>;
  } else {
    payment = <OperationFailure message={message} />;
  }

  return (
    <main className="flex min-h-dvh min-w-0 flex-col">
      <CheckoutPreview draft={draft}
        stage={paid ? "confirmation" : "payment"} charge={{
          amountInCents: canChoose || waitingForClosure ? quote.totalInCents : state.paymentAmountInCents ?? quote.totalInCents,
          quote,
          installmentCount: activeMethod === "CREDIT_CARD" ? state.installmentCount : undefined,
          previousAmountInCents: canChoose ? previousAmount : null,
          onTotalMotionEnd: () => setPreviousAmount(null),
          recipientName: checkout.brandName,
          methods: !canChoose && state.method ? [state.method] : methods,
          method: activeMethod,
          sandbox: checkout.sandbox,
          description: checkout.description,
          settledAt: state.confirmedAt ?? state.settledAt,
          settledDate: state.settledDate,
          returnUrl,
          payment: <>{payment}{pixCheck.widget}{cardCheck.widget}</>,
        }} />
    </main>
  );
}

function CheckoutPreparing({ card, switchingToPix, error }: {
  card: boolean; switchingToPix?: boolean; error: string;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 30_000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="grid gap-3">
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        {card && <LoadingIndicator />}
        {switchingToPix ? "Aguardando o encerramento do link de cartão para gerar o Pix…"
          : card ? "Aguardando a confirmação do cartão…"
            : slow ? "Aguardando a confirmação da emissão do Pix." : "Preparando o código Pix…"}
      </p>
      {error && <p role="alert" className="text-pretty text-sm text-destructive">{error}</p>}
      {!card && <ImageLoadingSurface state="loading" className="aspect-square w-full max-w-56 rounded-lg" />}
    </div>
  );
}

function CheckoutCode({ code, statusUnavailable }: { code: PixReceiptCode; statusUnavailable: boolean }) {
  const id = useId();
  const [imageState, setImageState] = useState<"loading" | "ready" | "error">("loading");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function copy() {
    setError("");
    try {
      await navigator.clipboard.writeText(code.payload);
      setCopied(true);
    } catch {
      setError("Não foi possível copiar. Selecione o código para copiar manualmente.");
    }
  }

  return (
    <section aria-label="QR Code Pix" className="grid min-w-0 gap-4">
      <p className="text-pretty text-sm text-muted-foreground" role="status">
        {statusUnavailable ? "Consulta temporariamente indisponível. Acompanhando o pagamento." : "Aguardando pagamento"}
      </p>
      <ImageLoadingSurface state={imageState} className="aspect-square w-full max-w-56 rounded-lg"
        fallback={<OperationFailure className="mx-2" message="Não foi possível abrir o QR Code. Use o Pix copia e cola." />}>
        <Image src={"data:image/png;base64," + code.encodedImage} alt="QR Code Pix da cobrança" fill unoptimized
          className="bg-white object-contain p-3" onLoad={() => setImageState("ready")} onError={() => setImageState("error")} />
      </ImageLoadingSurface>
      <div className="grid min-w-0 gap-2">
        <label htmlFor={id} className="text-sm font-medium">Pix copia e cola</label>
        <Input id={id} readOnly value={code.payload} onFocus={(event) => event.currentTarget.select()} className="h-11 font-mono text-xs" />
        <Button type="button" onClick={() => void copy()}
          className="h-11 bg-(--checkout-accent) text-(--checkout-button-ink) shadow-none hover:bg-(--checkout-accent) hover:brightness-95">
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? "Código copiado" : "Copiar código Pix"}
        </Button>
      </div>
      {error && <OperationFailure message={error} />}
    </section>
  );
}

function CheckoutLoading() {
  return (
    <main className="flex min-h-dvh flex-col">
      <CheckoutNoticeStrip pixOnly={false} />
      <div className="grid flex-1 place-content-center justify-items-center gap-4 px-5">
        <BrandImage />
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoadingIndicator /> Abrindo checkout…
        </p>
      </div>
    </main>
  );
}

function CheckoutUnavailable({
  title = "Link de pagamento indisponível",
  message = "Confira o endereço ou peça um novo link a quem enviou a cobrança.",
  onRetry,
  fetching = false,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  fetching?: boolean;
}) {
  const titleId = useId();

  return (
    <main className="flex min-h-dvh flex-col">
      <CheckoutNoticeStrip pixOnly={false} />
      <div className="grid flex-1 place-items-center px-4 py-8 sm:px-6">
        <section aria-labelledby={titleId} className="w-full max-w-sm rounded-xl border border-border bg-card text-center">
          <div className="flex justify-center border-b border-border px-5 py-4">
            <BrandImage />
          </div>
          <div className="grid justify-items-center gap-5 px-5 py-6 sm:px-8 sm:py-8">
            <div role="alert" className="grid justify-items-center gap-4">
              <LoadingConfirmation size={44} outcome="failure" />
              <div className="grid gap-2">
                <h1 id={titleId} className="text-balance text-xl font-semibold sm:text-2xl">{title}</h1>
                <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{message}</p>
              </div>
            </div>
            {onRetry && (
              <Button
                type="button"
                size="lg"
                className="w-full px-4 text-sm shadow-none aria-disabled:cursor-wait aria-disabled:hover:bg-primary sm:w-auto sm:min-w-48"
                aria-busy={fetching || undefined}
                aria-disabled={fetching || undefined}
                onClick={() => {
                  if (!fetching) onRetry();
                }}
              >
                {fetching ? <LoadingIndicator /> : <RotateCw aria-hidden="true" />}
                {fetching ? "Consultando…" : "Tentar novamente"}
              </Button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
