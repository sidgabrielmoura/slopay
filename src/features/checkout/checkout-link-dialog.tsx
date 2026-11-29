import { useId, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Copy, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { GlideSelect } from "@/components/ui/glide-select";
import { Input } from "@/components/ui/input";
import { LoadingConfirmation, LoadingIndicator } from "@/components/ui/loading-indicator";
import { MAX_PIX_AMOUNT_IN_CENTS, MIN_ASAAS_PIX_AMOUNT_IN_CENTS } from "@/features/pix-receive/pix-receipt";
import { copyShareLink } from "@/lib/copy-share-link";
import { formatCentsToBrl } from "@/lib/money";
import { publicCheckoutPath } from "./checkout";
import type { CheckoutPaymentMethod } from "./checkout-draft";
import { checkoutLinkCreationUnavailable, createPayableCheckoutLink } from "./checkout-gateway";
import { checkoutMaximumInstallments, checkoutMinimumInstallment, checkoutQuote, defaultCheckoutPaymentTerms } from "./checkout-payment-terms";

const paymentLabels = { PIX: "Pix", CREDIT_CARD: "Cartão de crédito" };

export function CheckoutLinkDialog({ pixLimit, cardLimit, methods, sandbox }: {
  pixLimit: number; cardLimit: number; methods: CheckoutPaymentMethod[]; sandbox?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(0);
  const [description, setDescription] = useState("");
  const [terms, setTerms] = useState(defaultCheckoutPaymentTerms);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const requesting = useRef(false);
  const limits = { PIX: pixLimit, CREDIT_CARD: cardLimit };
  const minimums = { PIX: MIN_ASAAS_PIX_AMOUNT_IN_CENTS, CREDIT_CARD: checkoutMinimumInstallment * terms.cardMaxInstallments };
  const canCreate = amount > 0 && methods.every(method => {
    const quote = checkoutQuote(amount, terms, method);
    return quote.discountInCents <= amount && quote.totalInCents >= minimums[method] && quote.totalInCents <= limits[method];
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate || requesting.current) return;
    const title = description.trim();
    const payload = JSON.stringify([amount, title, terms]);
    const key = attempt.current?.payload === payload ? attempt.current.key : crypto.randomUUID();
    attempt.current = { key, payload };
    requesting.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await createPayableCheckoutLink({ idempotencyKey: key, amountInCents: amount, description: title, paymentTerms: terms });
      setUrl(new URL(publicCheckoutPath + "#" + response.shareToken, window.location.origin).href);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : checkoutLinkCreationUnavailable);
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
      setTerms(defaultCheckoutPaymentTerms);
      setCopyStatus("");
      attempt.current = null;
    }
    setOpen(next);
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="h-11">
          <Link2 aria-hidden="true" /> Criar link
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl">
        <DialogTitle>Criar link de checkout</DialogTitle>
        <DialogDescription>
          {sandbox ? "Checkout de teste · Sandbox. " : ""}
          As condições valem para este link.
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
                onValueChange={setAmount} disabled={busy} />
            </div>
            {methods.map(method => {
              const pix = method === "PIX";
              const feeKey = pix ? "pixFeeCents" : "cardFeeCents";
              const discountKey = pix ? "pixDiscountCents" : "cardDiscountCents";
              const quote = checkoutQuote(amount, terms, method);
              const rangeError = amount > 0 && (quote.totalInCents < minimums[method] || quote.totalInCents > limits[method]);
              return (
                <fieldset key={method} className="grid min-w-0 gap-3 border-t border-border pt-3">
                  <legend className="pr-3 text-sm font-semibold">{paymentLabels[method]}</legend>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid min-w-0 gap-1.5">
                      <label htmlFor={id + feeKey} className="text-sm font-medium">Taxa de serviço</label>
                      <CurrencyInput id={id + feeKey} valueInCents={terms[feeKey]} maxInCents={limits[method]}
                        onValueChange={value => setTerms(current => ({ ...current, [feeKey]: value }))} disabled={busy} />
                    </div>
                    <div className="grid min-w-0 gap-1.5">
                      <label htmlFor={id + discountKey} className="text-sm font-medium">Desconto</label>
                      <CurrencyInput id={id + discountKey} valueInCents={terms[discountKey]} maxInCents={MAX_PIX_AMOUNT_IN_CENTS}
                        onValueChange={value => setTerms(current => ({ ...current, [discountKey]: value }))} disabled={busy}
                        aria-invalid={amount > 0 && quote.discountInCents > amount || undefined} />
                    </div>
                  </div>
                  {!pix && (
                    <div className="grid gap-1.5">
                      <label className="text-sm font-medium" htmlFor={id + "-max-installments"}>Máximo de parcelas</label>
                      <GlideSelect id={id + "-max-installments"} size="lg" disabled={busy} className="w-full"
                        value={String(terms.cardMaxInstallments)} onChange={value => setTerms(current => ({ ...current, cardMaxInstallments: Number(value) }))}
                        options={Array.from({ length: checkoutMaximumInstallments }, (_, index) => {
                          const count = index + 1;
                          return { value: String(count), label: count === 1 ? "Somente à vista" : `Até ${count}x`,
                            disabled: amount > 0 && quote.totalInCents < count * checkoutMinimumInstallment };
                        })} />
                      <p className="text-xs text-muted-foreground">Parcela mínima de R$ 5,00. Acima de 12x para Visa e Mastercard.</p>
                    </div>
                  )}
                  <div className="flex flex-wrap justify-between gap-x-3 text-sm">
                    <span className="text-muted-foreground">Total para o comprador</span>
                    <span className="font-semibold tabular-nums">{formatCentsToBrl(quote.totalInCents)}</span>
                  </div>
                  {amount > 0 && quote.discountInCents > amount ? (
                    <p className="text-sm text-destructive" role="alert">O desconto excede o valor base.</p>
                  ) : rangeError && <p className="text-sm text-destructive" role="alert">
                    O total deve ficar de {formatCentsToBrl(minimums[method])} a {formatCentsToBrl(limits[method])}.
                  </p>}
                </fieldset>
              );
            })}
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
