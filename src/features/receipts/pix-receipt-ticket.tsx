import type { ReactNode, Ref } from "react";
import { ArrowUpRight, Landmark } from "lucide-react";
import { BrandImage } from "@/components/shared/brand-image";
import { Button } from "@/components/ui/button";
import { LoadingConfirmation } from "@/components/ui/loading-indicator";
import { formatDateTime, formatMovementDateTime } from "@/lib/dates";
import { formatCentsToBrl } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { SharedReceipt } from "./pix-receipt-share";
import styles from "./shared-receipt.module.css";

export const receiptHeader = "grid justify-items-center gap-2 px-6 pt-7 pb-6 text-center";
export const receiptDetails = "grid gap-5 px-5 py-5 sm:px-7";
export const receiptSummary = "flex flex-wrap items-start justify-between gap-x-6 gap-y-3";
export const receiptFooter = "grid gap-4 px-5 pt-5 pb-7 sm:px-7";

type ReceiptTicketData = {
  receipt: Omit<SharedReceipt["receipt"], "amountInCents" | "providerId" | "createdAt"> & {
    amountInCents: number | null;
    providerId?: string | null;
    createdAt?: string;
  };
  expiresAt?: string;
};

export function PixReceiptTicket({ children, label = "Comprovante Pix" }: { children: ReactNode; label?: string }) {
  return <article className={styles.ticket} aria-label={label}>{children}</article>;
}

type ReceiptParty = NonNullable<SharedReceipt["receipt"]["payer"]>;

function PartyDetails({ heading, party }: { heading: string; party: ReceiptParty | null }) {
  return (
    <section aria-label={heading} className="flex min-w-0 items-start gap-3 rounded-lg bg-muted p-3">
      <Landmark className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="grid min-w-0 gap-1">
        <h2 className={styles.label}>{heading}</h2>
        {party ? <>
          {party.name && <p className="wrap-anywhere text-sm font-semibold">{party.name}</p>}
          {party.document && <p className="text-sm tabular-nums">{party.document}</p>}
          {party.institution && <p className="wrap-anywhere text-sm text-muted-foreground">{party.institution}</p>}
          {party.ispb && <p className="text-xs tabular-nums text-muted-foreground">ISPB {party.ispb}</p>}
          {party.source === "SLOPAY" && <p className="text-xs text-muted-foreground">Titular no Slopay</p>}
        </> : <p className="text-pretty text-sm text-muted-foreground">Dados indisponíveis.</p>}
      </div>
    </section>
  );
}

const checkoutApproval = {
  approved: "Pagamento aprovado",
  simulation: "Pagamento aprovado · Simulação",
  preview: "Pagamento aprovado · Prévia",
};

export function PixReceiptDocument({ data: { receipt, expiresAt }, confirmation, headingRef }: {
  data: ReceiptTicketData;
  confirmation?: { message: string; kind: keyof typeof checkoutApproval; embedded: boolean; light: boolean };
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const Title = confirmation?.embedded ? "h3" : "h1";
  const incoming = receipt.direction === "IN";
  const settled = receipt.settledAt ?? receipt.settledDate;
  const legacyParty = Object.values(receipt.counterparty).some(Boolean)
    ? { ...receipt.counterparty, source: "PROVIDER" as const } : null;
  const status = confirmation
    ? checkoutApproval[confirmation.kind]
    : receipt.kind === "refund" ? "Estorno Pix confirmado" : incoming ? "Recebimento confirmado" : "Saque confirmado";
  const paidBySlopay = receipt.paidBy === "SLOPAY";
  const hasFooter = paidBySlopay || receipt.providerId || receipt.endToEndId || (!settled && receipt.createdAt) || receipt.officialUrl || expiresAt;

  return (
    <>
      <header className={receiptHeader}>
        <BrandImage variant={confirmation?.light ? "graphite" : "logo"} className="h-5 print:hidden" />
        <BrandImage variant="graphite" className="hidden h-5 print:block" />
        <LoadingConfirmation size={44} animate={Boolean(confirmation)} />
        <Title ref={headingRef} tabIndex={headingRef ? -1 : undefined}
          className={cn("text-balance text-xl font-semibold", headingRef && "outline-none")}>Comprovante Pix</Title>
        <p className="text-sm text-muted-foreground">{status}</p>
        {confirmation?.message && <p className="wrap-anywhere whitespace-pre-line text-pretty text-sm">{confirmation.message}</p>}
        {receipt.environment === "sandbox" && <p className="text-sm text-muted-foreground">
          {receipt.simulated ? "Simulação de saque · Sandbox" : "Operação de teste · Sandbox"}
        </p>}
      </header>

      <div className={styles.perforation} aria-hidden="true" />

      <div className={receiptDetails}>
        <dl className="grid min-w-0 gap-4">
          <div className={receiptSummary}>
            <div className="min-w-0">
              <dt className={styles.label}>Valor do Pix</dt>
              <dd className="wrap-anywhere text-[clamp(1.25rem,7.7vw,1.875rem)] font-semibold tabular-nums">{
                receipt.amountInCents === null ? "Definido na emissão" : formatCentsToBrl(receipt.amountInCents)
              }</dd>
            </div>
            {settled && (
              <div className="min-w-0 sm:text-right">
                <dt className={styles.label}>Efetivado em{receipt.settledAt && " · Brasília"}</dt>
                <dd className="text-sm font-medium tabular-nums">
                  <time dateTime={settled}>{formatMovementDateTime(settled, !receipt.settledAt)}</time>
                </dd>
              </div>
            )}
          </div>
          {(receipt.feeInCents !== null || receipt.netInCents !== null) && (
            <div className="grid min-w-0 grid-cols-2 gap-4">
              {receipt.feeInCents !== null && (
                <div>
                  <dt className={styles.label}>Tarifa</dt>
                  <dd className="text-sm font-medium tabular-nums">{formatCentsToBrl(receipt.feeInCents)}</dd>
                </div>
              )}
              {receipt.netInCents !== null && (
                <div>
                  <dt className={styles.label}>Valor líquido</dt>
                  <dd className="text-sm font-medium tabular-nums">{formatCentsToBrl(receipt.netInCents)}</dd>
                </div>
              )}
            </div>
          )}
        </dl>

        <div className="grid min-w-0 gap-2">
          <PartyDetails heading="Pagador" party={receipt.payer ?? (incoming ? legacyParty : null)} />
          <PartyDetails heading="Recebedor" party={receipt.recipient ?? (incoming ? null : legacyParty)} />
        </div>
      </div>

      {hasFooter && <>
        <div className={styles.perforation} aria-hidden="true" />
        <footer className={receiptFooter}>
          <dl className="grid min-w-0 gap-3">
            {paidBySlopay && (
              <div>
                <dt className={styles.label}>Pagamento</dt>
                <dd className="text-sm">Pago pela Slopay</dd>
              </div>
            )}
            {receipt.providerId && (
              <div>
                <dt className={styles.label}>
                  {receipt.kind === "refund" ? "ID da cobrança original no provedor"
                    : incoming ? "ID da cobrança no provedor" : "ID da transferência no provedor"}
                </dt>
                <dd className="wrap-anywhere font-mono text-sm">{receipt.providerId}</dd>
              </div>
            )}
            {receipt.endToEndId && (
              <div>
                <dt className={styles.label}>Identificador Pix End-to-End</dt>
                <dd className="wrap-anywhere font-mono text-sm">{receipt.endToEndId}</dd>
              </div>
            )}
            {!settled && receipt.createdAt && (
              <div>
                <dt className={styles.label}>Solicitado em · Brasília</dt>
                <dd className="text-sm tabular-nums"><time dateTime={receipt.createdAt}>{formatMovementDateTime(receipt.createdAt)}</time></dd>
              </div>
            )}
          </dl>
          {receipt.officialUrl && (
            <Button asChild className={styles.action}>
              <a href={receipt.officialUrl} target="_blank" rel="noreferrer">
                Ver comprovante oficial do provedor <ArrowUpRight aria-hidden="true" />
              </a>
            </Button>
          )}
          {expiresAt && (
            <p className="no-print text-xs text-muted-foreground">
              Link disponível até <time dateTime={expiresAt}>{formatDateTime(expiresAt)}</time>.
            </p>
          )}
        </footer>
      </>}
    </>
  );
}
