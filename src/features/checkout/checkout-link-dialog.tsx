import { useId, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Copy, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { LoadingConfirmation, LoadingIndicator } from "@/components/ui/loading-indicator";
import { MAX_PIX_AMOUNT_IN_CENTS, MIN_PIX_AMOUNT_IN_CENTS } from "@/features/pix-receive/pix-receipt";
import { ApiError } from "@/lib/api-client";
import { copyShareLink } from "@/lib/copy-share-link";
import { formatCentsToBrl } from "@/lib/money";
import { publicCheckoutPath } from "./checkout";
import type { CheckoutPaymentMethod } from "./checkout-draft";
import { checkoutLinkCreationUnavailable, createPayableCheckoutLink, readCheckoutPricing } from "./checkout-gateway";
import { checkoutMinimumInstallment, checkoutQuote } from "./checkout-payment-terms";
import { PixSplitRuleSelect } from "@/features/pix-split/pix-split-rule-select";

const paymentLabels = { PIX: "Pix", CREDIT_CARD: "Cartão de crédito" };

export type CheckoutLinkCreation = {
  pixLimit: number; cardLimit: number; methods: CheckoutPaymentMethod[]; sandbox?: boolean;
};

export function CheckoutLinkDialog({ pixLimit, cardLimit, methods, sandbox, onCreated }: CheckoutLinkCreation & {
  onCreated: () => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(0);
  const [description, setDescription] = useState("");
  const [splitRuleId, setSplitRuleId] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const requesting = useRef(false);
  const pricing = useQuery({
    queryKey: ["checkout-pricing", sandbox === true], queryFn: ({ signal }) => readCheckoutPricing(signal),
    enabled: open && !url, staleTime: 0, retry: false,
  });
  const terms = pricing.data;
  const limits = { PIX: pixLimit, CREDIT_CARD: cardLimit };
  const minimums = { PIX: terms?.minimumChargeInCents ?? MIN_PIX_AMOUNT_IN_CENTS, CREDIT_CARD: checkoutMinimumInstallment };
  const quotes = terms ? (splitRuleId ? methods.filter(method => method === "PIX") : methods).map(method => {
    const quote = checkoutQuote(amount, terms, method);
    const issue = quote.discountInCents > amount ? "O valor base precisa cobrir o desconto da plataforma."
      : quote.totalInCents < minimums[method] || quote.totalInCents > limits[method]
        ? `O total deve ficar de ${formatCentsToBrl(minimums[method])} a ${formatCentsToBrl(limits[method])}.` : null;
    return { method, quote, issue };
  }) : [];
  const canCreate = amount > 0 && !pricing.isFetching && !pricing.isError && quotes.length > 0 && quotes.every(item => !item.issue);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate || !terms || requesting.current) return;
    const title = description.trim();
    const pricingVersion = terms.version;
    const payload = JSON.stringify([amount, title, pricingVersion, splitRuleId]);
    const key = attempt.current?.payload === payload ? attempt.current.key : crypto.randomUUID();
    attempt.current = { key, payload };
    requesting.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await createPayableCheckoutLink({ idempotencyKey: key, amountInCents: amount, description: title, pricingVersion,
        splitRuleId: splitRuleId || undefined });
      setUrl(new URL(publicCheckoutPath + "#" + response.shareToken, window.location.origin).href);
      onCreated();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : checkoutLinkCreationUnavailable);
      if (failure instanceof ApiError && failure.code === "CHECKOUT_PRICING_CHANGED") await pricing.refetch();
    } finally {
      requesting.current = false;
      setBusy(false);
    }
  }

  function changeOpen(next: boolean) {
    if (!next && requesting.current) return;
    if (!next && url) {
      setUrl("");
      setAmount(0);
      setDescription("");
      setSplitRuleId("");
      setCopyStatus("");
      attempt.current = null;
    }
    setOpen(next);
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" className="h-11">
          <Plus aria-hidden="true" /> Criar link
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl">
        <DialogTitle>Criar link de checkout</DialogTitle>
        <DialogDescription>
          {sandbox ? "Checkout de teste · Sandbox. " : ""}
          A plataforma aplica as taxas e os descontos de cada forma de pagamento.
        </DialogDescription>
        {url ? (
          <div className="grid min-w-0 gap-3">
            <div className="flex items-center gap-2 font-medium" role="status">
              <LoadingConfirmation size={22} animate /> Link criado
            </div>
            <label htmlFor={id + "-url"} className="text-sm font-medium">Link do checkout</label>
            <Input id={id + "-url"} readOnly value={url} className="h-11" onFocus={(event) => event.currentTarget.select()} />
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" className="h-11" onClick={() => void copyShareLink(Promise.resolve(url)).then((ok) =>
                setCopyStatus(ok ? "Link copiado." : "Selecione o endereço para copiar."))}>
                <Copy aria-hidden="true" /> Copiar link
              </Button>
              <Button asChild variant="outline" className="h-11">
                <a href={url} target="_blank" rel="noreferrer">Abrir checkout <ArrowUpRight aria-hidden="true" /></a>
              </Button>
            </div>
            <p role="status" className="sr-only">{copyStatus}</p>
          </div>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="grid gap-4" aria-busy={busy}>
            <div className="grid gap-1.5">
              <label htmlFor={id + "-amount"} className="text-sm font-medium">Valor base da cobrança</label>
              <CurrencyInput id={id + "-amount"} valueInCents={amount} maxInCents={MAX_PIX_AMOUNT_IN_CENTS}
                onValueChange={value => { setAmount(value); setError(""); }} disabled={busy} />
            </div>
            {!sandbox && methods.includes("PIX") && <PixSplitRuleSelect value={splitRuleId}
              onChange={value => { setSplitRuleId(value); setError(""); }} active={open && !url} disabled={busy} checkout />}
            {pricing.isError ? (
              <div className="grid justify-items-start gap-2">
                <p className="text-sm text-destructive" role="alert">{pricing.error.message}</p>
                <Button type="button" size="sm" variant="outline" disabled={pricing.isFetching}
                  onClick={() => void pricing.refetch()}>Tentar novamente</Button>
              </div>
            ) : !terms ? (
              <p className="text-sm text-muted-foreground" role="status">Consultando condições do checkout…</p>
            ) : quotes.map(({ method, quote, issue }) => (
              <div key={method} className="grid min-w-0 gap-1.5 border-t border-border pt-3 text-sm">
                <p className="font-semibold">{paymentLabels[method]}</p>
                <dl className="grid gap-1.5">
                  {quote.serviceFeeInCents > 0 && <div className="flex flex-wrap justify-between gap-x-3">
                    <dt className="text-muted-foreground">Taxa de serviço</dt>
                    <dd className="tabular-nums">{formatCentsToBrl(quote.serviceFeeInCents)}</dd>
                  </div>}
                  {quote.discountInCents > 0 && <div className="flex flex-wrap justify-between gap-x-3">
                    <dt className="text-muted-foreground">Desconto</dt>
                    <dd className="tabular-nums">− {formatCentsToBrl(quote.discountInCents)}</dd>
                  </div>}
                  <div className="flex flex-wrap justify-between gap-x-3">
                    <dt className="text-muted-foreground">Total para o comprador</dt>
                    <dd className="font-semibold tabular-nums">{amount > 0 && !issue ? formatCentsToBrl(quote.totalInCents) : "—"}</dd>
                  </div>
                </dl>
                {amount > 0 && issue && <p className="text-destructive" role="alert">{issue}</p>}
              </div>
            ))}
            <div className="grid gap-1.5">
              <label htmlFor={id + "-description"} className="text-sm font-medium">Descrição <span className="text-muted-foreground">(opcional)</span></label>
              <Input id={id + "-description"} value={description} maxLength={80} className="h-11" disabled={busy}
                onChange={(event) => setDescription(event.target.value)} />
            </div>
            {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
            <Button type="submit" className="h-11" disabled={busy || !canCreate}>
              {busy && <LoadingIndicator />}
              {busy ? "Criando link…" : "Gerar link"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
