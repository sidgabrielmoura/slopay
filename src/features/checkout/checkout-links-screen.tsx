"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, ChevronRight, Copy, Link2 } from "lucide-react";
import { toast } from "sonner";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { FilterInput, FilterSelect, FilterSheet } from "@/components/shared/filter-sheet";
import { TablePagination } from "@/components/shared/table-pagination";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { LoadingIndicator, OperationFailure } from "@/components/ui/loading-indicator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonReveal } from "@/components/ui/skeleton-reveal";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { IntegrationHeading } from "@/features/integrations/components/integration-heading";
import { copyShareLink } from "@/lib/copy-share-link";
import { formatDateTime, formatMovementDateTime } from "@/lib/dates";
import { checkoutLinksTitle, publicCheckoutPath } from "./checkout";
import { CheckoutLinkDialog, type CheckoutLinkCreation } from "./checkout-link-dialog";
import { checkoutLinksQuery, checkoutLinkStatus, readCheckoutLinks, readCheckoutShareLink, type CheckoutLink } from "./checkout-links";

const defaultQuery = checkoutLinksQuery.parse({});
const states: Record<CheckoutLink["status"], { label: string; tone: BadgeProps["variant"] }> = {
  OPEN: { label: "Aberto", tone: "info" },
  PROCESSING: { label: "Processando", tone: "warning" },
  PAID: { label: "Pago", tone: "success" },
  PARTIALLY_REFUNDED: { label: "Estorno parcial", tone: "warning" },
  REFUNDED: { label: "Estornado", tone: "secondary" },
  FAILED: { label: "Falhou", tone: "destructive" },
  EXPIRED: { label: "Expirado", tone: "secondary" },
};
const methods = { PIX: "Pix", CREDIT_CARD: "Cartão de crédito" };
const origins = { PLATFORM: "Painel", API: "API" };
const statusOptions = [
  { value: "ALL", label: "Todas as situações" },
  ...checkoutLinkStatus.options.map(value => ({ value, label: states[value].label })),
];
const originOptions = [{ value: "ALL", label: "Todas as origens" }, { value: "PLATFORM", label: "Painel" }, { value: "API", label: "API" }];

export function CheckoutLinksScreen({ scope, creation, unavailable, creationMessage }: {
  scope: string;
  creation?: CheckoutLinkCreation;
  unavailable?: string;
  creationMessage?: string;
}) {
  const client = useQueryClient();
  const [query, setQuery] = useState(defaultQuery);
  const [selected, setSelected] = useState<CheckoutLink>();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsTrigger = useRef<HTMLButtonElement>(null);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const queryKey = ["checkout-links", scope] as const;
  const result = useQuery({
    queryKey: [...queryKey, query], queryFn: ({ signal }) => readCheckoutLinks(query, signal),
    enabled: !unavailable, retry: false, placeholderData: keepPreviousData,
    refetchInterval: query => query.state.data?.items.some(link => link.status === "OPEN" || link.status === "PROCESSING") ? 20_000 : false,
  });
  const data = result.data;
  const filtered = Boolean(query.search || query.status !== "ALL" || query.origin !== "ALL");
  const shown = data?.items.find(link => link.id === selected?.id) ?? selected;

  return (
    <div className="grid min-w-0 gap-5">
      <IntegrationHeading title={checkoutLinksTitle} description="Crie links de pagamento e acompanhe cada cobrança."
        action={!unavailable && <div className="flex flex-wrap gap-2">
          <FilterSheet value={query} defaults={defaultQuery} active={filtered} triggerRef={filterTrigger}
            onApply={(draft) => {
              const checked = checkoutLinksQuery.safeParse({ ...draft, page: 1 });
              if (!checked.success) return "Confira os filtros informados.";
              setQuery(checked.data);
            }}>
            {(draft, setDraft) => <>
              <FilterInput label="Buscar link" placeholder="Descrição ou referência" maxLength={100} value={draft.search}
                onChange={event => setDraft({ ...draft, search: event.target.value })} />
              <FilterSelect label="Situação" options={statusOptions} value={draft.status}
                onChange={value => setDraft({ ...draft, status: checkoutLinksQuery.shape.status.parse(value) })} />
              <FilterSelect label="Origem" options={originOptions} value={draft.origin}
                onChange={value => setDraft({ ...draft, origin: checkoutLinksQuery.shape.origin.parse(value) })} />
            </>}
          </FilterSheet>
          {creation && <CheckoutLinkDialog {...creation} onCreated={() => {
            setQuery(current => ({ ...current, page: 1 }));
            void client.invalidateQueries({ queryKey });
          }} />}
        </div>} />
      {!unavailable && !creation && creationMessage && (
        <p className="rounded-lg border border-border bg-card px-4 py-3 text-pretty text-sm text-muted-foreground">{creationMessage}</p>
      )}

      <Card aria-label="Histórico de links" className="min-w-0 overflow-hidden" aria-busy={result.isPending || result.isPlaceholderData}>
        {unavailable ? (
          <Empty icon={<Link2 aria-hidden="true" />} title="Links indisponíveis" description={unavailable} className="border-0" />
        ) : (
          <SkeletonReveal flow revealed={!result.isPending} skeleton={<CheckoutLinksTable />}>
            {result.isError ? (
              <div className="grid justify-items-start gap-3 p-5">
                <OperationFailure message={result.error.message} animate={false} />
                <Button type="button" variant="outline" className="h-11" onClick={() => void result.refetch()}>
                  Tentar novamente
                </Button>
              </div>
            ) : data && (data.items.length ? (
              <>
                <CheckoutLinksTable links={data.items} onDetails={(link, trigger) => {
                  detailsTrigger.current = trigger;
                  setSelected(link);
                  setDetailsOpen(true);
                }} />
                <TablePagination {...data.pagination} busy={result.isPlaceholderData}
                  onPageChange={page => setQuery(current => ({ ...current, page }))} label="Paginação dos links de checkout" />
              </>
            ) : (
              <Empty icon={<Link2 aria-hidden="true" />} title={filtered ? "Nenhum link encontrado" : "Nenhum link criado"}
                className="border-0" description={filtered ? "Ajuste os filtros para encontrar outros links."
                  : creation ? "Crie um link de checkout para receber o primeiro pagamento." : undefined}
                action={filtered && <Button type="button" variant="outline" onClick={() => setQuery(defaultQuery)}>Limpar filtros</Button>} />
            ))}
          </SkeletonReveal>
        )}
      </Card>

      <Sheet open={detailsOpen} onOpenChange={setDetailsOpen}>
        <SheetContent side="right" className="w-full space-y-5 sm:max-w-md"
          onCloseAutoFocus={(event) => {
            const trigger = detailsTrigger.current?.isConnected ? detailsTrigger.current : filterTrigger.current;
            if (trigger) {
              event.preventDefault();
              trigger.focus();
            }
          }}>
          {shown && <CheckoutLinkDetails key={shown.id} link={shown} scope={scope} live={data?.environment === "LIVE"} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function CheckoutLinksTable({ links, onDetails }: {
  links?: CheckoutLink[];
  onDetails?: (link: CheckoutLink, trigger: HTMLButtonElement) => void;
}) {
  return <Table className="table-fixed" aria-label={links ? "Links de checkout" : undefined}>
    <TableHeader className="bg-muted/40">
      <TableRow className="hover:bg-transparent">
        <TableHead scope="col">Link</TableHead>
        <TableHead scope="col" className="hidden w-36 lg:table-cell">Situação</TableHead>
        <TableHead scope="col" className="w-32 px-2 text-right sm:w-36 sm:px-4">Valor base</TableHead>
        <TableHead scope="col" className="hidden w-44 lg:table-cell">Válido até</TableHead>
        <TableHead scope="col" className="w-16 px-2 text-right sm:w-18 sm:px-3"><span className="sr-only">Detalhes</span></TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {links ? links.map(link => (
        <TableRow key={link.id}>
          <TableCell className="min-w-0 py-3 pr-1 sm:px-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="hidden size-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground sm:grid">
                <Link2 className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <p className="truncate font-semibold" title={link.description ?? undefined}>{link.description || "Link de checkout"}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {origins[link.origin]} · {link.externalReference ?? link.reference.slice(0, 8)}
                </p>
                <Badge variant={states[link.status].tone} className="max-w-full lg:hidden">{states[link.status].label}</Badge>
              </div>
            </div>
          </TableCell>
          <TableCell className="hidden lg:table-cell"><Badge variant={states[link.status].tone}>{states[link.status].label}</Badge></TableCell>
          <TableCell className="whitespace-nowrap px-2 text-right tabular-nums sm:px-4">
            <span className="block font-semibold"><PanelAmount cents={link.amountInCents} /></span>
            <time dateTime={link.expiresAt} className="mt-1 block text-xs text-muted-foreground lg:hidden">
              <span className="sr-only">Válido até </span>{formatDateTime(link.expiresAt, "short")}
            </time>
          </TableCell>
          <TableCell className="hidden whitespace-nowrap text-muted-foreground tabular-nums lg:table-cell">
            <time dateTime={link.expiresAt}>{formatDateTime(link.expiresAt)}</time>
          </TableCell>
          <TableCell className="px-2 py-2 text-right sm:px-3">
            <Button type="button" variant="ghost" size="icon" className="size-11" aria-haspopup="dialog"
              aria-label={"Ver detalhes de " + (link.description || link.reference.slice(0, 8))}
              onClick={event => onDetails?.(link, event.currentTarget)}>
              <ChevronRight aria-hidden="true" />
            </Button>
          </TableCell>
        </TableRow>
      )) : Array.from({ length: 4 }, (_, index) => (
        <TableRow key={index}>
          <TableCell><Skeleton className="h-4 w-32 max-w-full animate-none" /><Skeleton className="mt-2 h-3 w-20 max-w-full animate-none" /></TableCell>
          <TableCell className="hidden lg:table-cell"><Skeleton className="h-5 w-20 animate-none" /></TableCell>
          <TableCell><Skeleton className="ml-auto h-4 w-16 max-w-full animate-none" /></TableCell>
          <TableCell className="hidden lg:table-cell"><Skeleton className="h-4 w-28 animate-none" /></TableCell>
          <TableCell><Skeleton className="ml-auto size-5 animate-none" /></TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>;
}

function CheckoutLinkDetails({ link, scope, live }: { link: CheckoutLink; scope: string; live: boolean }) {
  return (
    <>
      <SheetHeader className="gap-2 pr-7 text-left">
        <SheetTitle className="text-balance">Detalhes do link</SheetTitle>
        <SheetDescription className="wrap-anywhere">{link.description || "Link de checkout"}</SheetDescription>
      </SheetHeader>
      <dl className="grid grid-cols-2 gap-4 rounded-lg border border-border p-4 text-sm">
        <div><dt className="text-muted-foreground">Situação</dt><dd className="mt-1"><Badge variant={states[link.status].tone}>{states[link.status].label}</Badge></dd></div>
        <div><dt className="text-muted-foreground">Valor base</dt><dd className="mt-1 font-semibold tabular-nums"><PanelAmount cents={link.amountInCents} /></dd></div>
        <div><dt className="text-muted-foreground">Origem</dt><dd>{origins[link.origin]}</dd></div>
        <div><dt className="text-muted-foreground">Válido até</dt><dd className="tabular-nums"><time dateTime={link.expiresAt}>{formatDateTime(link.expiresAt)}</time></dd></div>
        {link.createdAt && <div><dt className="text-muted-foreground">Criado em</dt><dd className="tabular-nums"><time dateTime={link.createdAt}>{formatMovementDateTime(link.createdAt)}</time></dd></div>}
        {link.confirmedAt && <div><dt className="text-muted-foreground">Confirmado em</dt><dd className="tabular-nums"><time dateTime={link.confirmedAt}>{formatMovementDateTime(link.confirmedAt)}</time></dd></div>}
        <div className="col-span-2"><dt className="text-muted-foreground">Identificador</dt><dd className="wrap-anywhere font-mono text-xs">{link.reference}</dd></div>
        {link.externalReference && <div className="col-span-2"><dt className="text-muted-foreground">Referência do pedido</dt><dd className="wrap-anywhere">{link.externalReference}</dd></div>}
      </dl>
      <div className="grid gap-3">
        <h3 className="text-sm font-semibold">Valores por método</h3>
        {link.paymentMethods.map(method => {
          const total = link.totals[method];
          return total && <div key={method} className="grid gap-2 rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
              <span>{methods[method]}</span><span className="tabular-nums"><PanelAmount cents={total.totalInCents} /></span>
            </div>
            <dl className="grid gap-1 text-xs text-muted-foreground">
              {total.feeInCents > 0 && <div className="flex justify-between"><dt>Taxa de serviço</dt><dd className="tabular-nums"><PanelAmount cents={total.feeInCents} /></dd></div>}
              {total.discountInCents > 0 && <div className="flex justify-between"><dt>Desconto</dt><dd className="tabular-nums"><PanelAmount cents={total.discountInCents} /></dd></div>}
              {method === "CREDIT_CARD" && link.totals.CREDIT_CARD && (
                <div className="flex justify-between"><dt>Parcelamento</dt><dd>Até {link.totals.CREDIT_CARD.maxInstallments}x</dd></div>
              )}
            </dl>
          </div>;
        })}
      </div>
      {link.method && link.paymentAmountInCents !== null && (
        <dl className="grid gap-2 border-t border-border pt-4 text-sm">
          <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Método utilizado</dt><dd>{methods[link.method]}</dd></div>
          <div className="flex justify-between gap-2"><dt className="text-muted-foreground">{link.confirmedAt ? "Valor pago" : "Valor da tentativa"}</dt>
            <dd className="tabular-nums"><PanelAmount cents={link.paymentAmountInCents} /></dd></div>
          {link.refundedInCents > 0 && <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Valor estornado</dt><dd className="tabular-nums"><PanelAmount cents={link.refundedInCents} /></dd>
          </div>}
        </dl>
      )}
      {live && link.paymentId && (
        <Button asChild variant="outline" className="h-11">
          <Link href={"/movimentacoes/" + link.paymentId} prefetch={false}>Ver movimentação <ArrowUpRight aria-hidden="true" /></Link>
        </Button>
      )}
      {link.canShare && link.status !== "FAILED" && <CheckoutShareActions id={link.id} scope={scope} />}
    </>
  );
}

function CheckoutShareActions({ id, scope }: { id: string; scope: string }) {
  const share = useQuery({
    queryKey: ["checkout-share-link", scope, id],
    queryFn: ({ signal }) => readCheckoutShareLink(id, signal), gcTime: 0, retry: false,
  });
  const input = useRef<HTMLInputElement>(null);
  if (share.isPending) return <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
    <LoadingIndicator size={16} /> Carregando endereço…
  </p>;
  if (share.isError) return <div className="grid gap-2 text-sm">
    <p role="alert" className="text-destructive">{share.error.message}</p>
    <Button type="button" variant="outline" className="w-fit" onClick={() => void share.refetch()}>Tentar novamente</Button>
  </div>;
  const url = new URL(publicCheckoutPath + "#" + share.data.shareToken, window.location.origin).href;
  return (
    <div className="grid min-w-0 gap-2 border-t border-border pt-4">
      <label htmlFor="checkout-share-address" className="text-sm font-medium">Endereço do checkout</label>
      <Input id="checkout-share-address" ref={input} value={url} readOnly className="h-11"
        onFocus={event => event.currentTarget.select()} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="h-11" onClick={() => void copyShareLink(Promise.resolve(url)).then(copied => {
          if (copied) toast.success("Link copiado.");
          else input.current?.focus();
        })}><Copy aria-hidden="true" /> Copiar link</Button>
        <Button asChild variant="outline" className="h-11">
          <a href={url} target="_blank" rel="noreferrer">Abrir checkout <ArrowUpRight aria-hidden="true" /></a>
        </Button>
      </div>
    </div>
  );
}
