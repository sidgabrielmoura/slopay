import { useId, useState, type FormEvent } from "react";
import { ArrowUpRight, CreditCard, QrCode } from "lucide-react";
import { BrazilianInput } from "@/components/ui/brazilian-input";
import { Button } from "@/components/ui/button";
import { HelpTooltip } from "@/components/ui/help-tooltip";
import { Input } from "@/components/ui/input";
import { LoadingIndicator } from "@/components/ui/loading-indicator";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { pixCheckoutMethods, type CheckoutPaymentMethod } from "./checkout-draft";
import { readCheckoutPayer, type CheckoutPayer } from "./checkout-payer";

const checkoutActionClass = "h-auto min-h-11 w-full rounded-md bg-(--checkout-accent) px-4 py-2 text-center text-sm font-semibold text-(--checkout-button-ink)";
const fieldClass = "h-11 bg-card text-base";
type FieldErrors = Partial<Record<keyof CheckoutPayer, string>>;

export function CheckoutPayerForm({ buttonText, methods = pixCheckoutMethods, cardUnavailable, onSubmit, previewName,
  simulation, busy, error, method: selectedMethod, onMethodChange, onOpenCard, resumeCard, switchingFromCard }: {
  buttonText: string;
  methods?: CheckoutPaymentMethod[];
  cardUnavailable?: string;
  previewName?: string;
  simulation?: { onConfirm: (method: CheckoutPaymentMethod) => void; disabled: boolean };
  onSubmit?: (payer: CheckoutPayer) => void;
  busy?: boolean;
  error?: string | null;
  method?: CheckoutPaymentMethod;
  onMethodChange?: (method: CheckoutPaymentMethod) => void;
  onOpenCard?: () => void;
  resumeCard?: boolean;
  switchingFromCard?: boolean;
}) {
  const id = useId();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [localMethod, setLocalMethod] = useState<CheckoutPaymentMethod>("PIX");
  const selected = selectedMethod ?? localMethod;
  const method = methods.includes(selected) ? selected : methods[0] ?? "PIX";
  const card = method === "CREDIT_CARD";
  const preview = !onSubmit;
  const cardBlocked = Boolean(cardUnavailable);
  const actionLabel = card ? resumeCard ? "Voltar ao pagamento" : "Pagar com cartão" : buttonText;

  function choose(option: CheckoutPaymentMethod) {
    if (busy || (option === "CREDIT_CARD" && cardBlocked)) return;
    setErrors({});
    if (onMethodChange) onMethodChange(option);
    else setLocalMethod(option);
    if (option === "CREDIT_CARD") onOpenCard?.();
  }

  function clearError(name: keyof CheckoutPayer) {
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (card || !onSubmit || busy) return;
    const result = readCheckoutPayer(new FormData(event.currentTarget));
    if (result.success) {
      setErrors({});
      onSubmit(result.data);
      return;
    }
    const next: FieldErrors = {};
    for (const issue of result.error.issues) next[issue.path[0] as keyof FieldErrors] ??= issue.message;
    setErrors(next);
    const first = result.error.issues[0]?.path[0];
    if (first) document.getElementById(id + "-" + String(first))?.focus();
  }

  function field(name: keyof CheckoutPayer) {
    return {
      id: id + "-" + name, name, required: true, className: fieldClass, disabled: busy,
      "aria-invalid": Boolean(errors[name]) || undefined,
      "aria-describedby": errors[name] ? id + "-error-" + name : undefined,
      onChange: () => clearError(name),
    };
  }

  return (
    <form method="post" autoComplete={preview ? "off" : undefined} noValidate onSubmit={submit}
      className="@container grid min-w-0 gap-4" aria-busy={busy}>
      <div hidden={card} className={cn("min-w-0 gap-4", card ? "hidden" : "grid")}>
        <div className="grid gap-1.5">
          <label htmlFor={id + "-name"} className="text-sm font-medium">Nome completo</label>
          <Input {...field("name")} autoComplete={preview ? "off" : "name"} maxLength={100} defaultValue={previewName} />
          {errors.name && <p id={id + "-error-name"} className="text-sm text-destructive" role="alert">{errors.name}</p>}
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={id + "-email"} className="text-sm font-medium">E-mail</label>
          <Input {...field("email")} type="email" autoComplete={preview ? "off" : "email"} maxLength={254} />
          {errors.email && <p id={id + "-error-email"} className="text-sm text-destructive" role="alert">{errors.email}</p>}
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={id + "-phone"} className="text-sm font-medium">Telefone</label>
          <BrazilianInput {...field("phone")} mask="PHONE" autoComplete={preview ? "off" : "tel"} placeholder="(00) 00000-0000" />
          {errors.phone && <p id={id + "-error-phone"} className="text-sm text-destructive" role="alert">{errors.phone}</p>}
        </div>
        <div className="grid gap-1.5">
          <div className="flex min-h-6 items-center gap-1">
            <label htmlFor={id + "-document"} className="text-sm font-medium">CPF ou CNPJ</label>
            <TooltipProvider delayDuration={150}>
              <HelpTooltip label="Por que pedimos seu CPF ou CNPJ?" className="size-7 pointer-coarse:size-11">
                Seu documento identifica o pagador na emissão do Pix.
              </HelpTooltip>
            </TooltipProvider>
          </div>
          <BrazilianInput {...field("document")} mask="CPF_OR_CNPJ" autoComplete="off" />
          {errors.document && <p id={id + "-error-document"} className="text-sm text-destructive" role="alert">{errors.document}</p>}
        </div>
      </div>
      {methods.length > 1 && (
        <fieldset className="grid min-w-0 grid-cols-2 gap-2.5 border-t border-border pt-3" disabled={busy}>
          <legend className="pr-3 text-sm font-semibold">Forma de pagamento</legend>
          {methods.map((option) => {
            const credit = option === "CREDIT_CARD";
            const Icon = credit ? CreditCard : QrCode;
            return (
              <Button key={option} type="button" variant="outline" aria-pressed={option === method}
                aria-describedby={credit && cardUnavailable ? id + "-card-unavailable" : undefined}
                disabled={credit && cardBlocked} onClick={() => choose(option)}
                className={cn("h-auto min-h-14 min-w-0 justify-start gap-2 rounded-lg bg-card px-3 py-2.5 shadow-none",
                  option === method && "border-(--checkout-accent) bg-(--checkout-accent)/10 ring-1 ring-inset ring-(--checkout-accent)")}>
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-normal text-left text-pretty">{credit ? "Cartão de crédito" : "Pix"}</span>
                {credit && !preview && <ArrowUpRight className="ml-auto size-3.5 shrink-0" aria-hidden="true" />}
              </Button>
            );
          })}
        </fieldset>
      )}
      {cardUnavailable && <p id={id + "-card-unavailable"} className="text-pretty text-sm text-muted-foreground" role="status">{cardUnavailable}</p>}
      {card && !cardBlocked && (
        <p className="text-pretty text-sm text-muted-foreground">
          {resumeCard ? "Seu link de cartão está ativo. Você pode retomar o pagamento." : "Preencha os dados do cartão no checkout do provedor."}
        </p>
      )}
      {!card && switchingFromCard && (
        <p className="text-pretty text-sm text-muted-foreground">Ao gerar o Pix, o link de cartão será encerrado.</p>
      )}
      {error && <p className="text-pretty text-sm text-destructive" role="alert">{error}</p>}
      {preview && !simulation ? (
        <span className={cn(checkoutActionClass, "flex items-center justify-center wrap-anywhere")}>{actionLabel}</span>
      ) : (
        <Button type={card || simulation ? "button" : "submit"} disabled={busy || simulation?.disabled || (card && cardBlocked)}
          onClick={simulation ? () => simulation.onConfirm(method) : card ? onOpenCard : undefined}
          className={cn(checkoutActionClass, "wrap-anywhere shadow-none hover:bg-(--checkout-accent) hover:brightness-95 focus-visible:ring-(--checkout-accent)")}>
          {busy && <LoadingIndicator />}
          {busy ? (card ? "Abrindo checkout do provedor…" : "Gerando Pix…") : simulation ? "Simular pagamento" : actionLabel}
        </Button>
      )}
    </form>
  );
}
