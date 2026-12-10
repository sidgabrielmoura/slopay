"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Calculator, Copy, Handshake, Plus, UserRoundPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { z } from "zod";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { TablePagination } from "@/components/shared/table-pagination";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GlideSelect } from "@/components/ui/glide-select";
import { Input } from "@/components/ui/input";
import { LoadingConfirmation, OperationFailure } from "@/components/ui/loading-indicator";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import {
  maxSplitCents, pixSplitApiPath, splitId, splitList, splitPreview, splitRecord, splitRule, splitRuleInput, type splitTerm,
} from "./pix-split";

type Rule = z.infer<typeof splitRule>;
type Term = z.infer<typeof splitTerm>;
type TermDraft = { recipientId: string } & ({ type: "PERCENTAGE"; value: string } | { type: "FIXED"; value: number });
type Quote = z.infer<typeof splitPreview>;
type Confirmation = { kind: "recipient" | "rule"; id: string; title: string };
type Editor = { kind: "invite" } | { kind: "rule"; rule?: Rule } | { kind: "preview"; rule: Rule };

const typeOptions = [
  { value: "PERCENTAGE", label: "Percentual do bruto" },
  { value: "FIXED", label: "Valor fixo" },
];
const recipientStatus = { PENDING: "Aguardando aceite", ACTIVE: "Ativo", REVOKED: "Revogado" };
const emptyTerm = (): TermDraft => ({ recipientId: "", type: "PERCENTAGE", value: "" });

function termPayload(term: TermDraft): Term {
  if (term.type === "FIXED") return term;
  const [whole, decimals = ""] = term.value.replace(",", ".").split(".");
  const value = Number(whole) * 100 + Number(decimals.padEnd(2, "0"));
  return { ...term, value };
}

function request<T>(path: string, schema: z.ZodType<T>, input: object, key?: string): Promise<T> {
  return requestPixGateway(pixSplitApiPath + path, schema, "Não foi possível concluir a solicitação.", {
    method: "POST", headers: { "Content-Type": "application/json", ...(key && { "Idempotency-Key": key }) },
    body: JSON.stringify(input),
  });
}

function PixSplitSkeleton({ canManage }: { canManage: boolean }) {
  return (
    <div aria-hidden="true" className="space-y-6 [&_.animate-pulse]:animate-none">
      {[{ title: "Recebedores", showsCode: true }, { title: "Regras de divisão", showsCode: false }].map(({ title, showsCode }) => (
        <Card key={title}>
          <CardHeader className="flex-col gap-4 space-y-0 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-lg font-semibold">{title}</p>
              <Skeleton className="h-4 w-full max-w-72" />
            </div>
            {canManage && <Skeleton className="h-11 w-full sm:w-40" />}
          </CardHeader>
          <CardContent className="space-y-4">
            {showsCode && <Skeleton className="h-16" />}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-5">
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function PixSplitScreen({ merchantId, supportId, canManage, canManageInvites = canManage, inSupport = false, sandbox }: {
  merchantId: string; supportId?: string;
  /** Invites recipients and edits rules; in support it needs admin.support.split. */
  canManage: boolean;
  /** Accepts and revokes invites; in support it needs admin.support.splitinvites. */
  canManageInvites?: boolean;
  inSupport?: boolean;
  sandbox: boolean;
}) {
  const [[recipientsPage, rulesPage], setPages] = useState([1, 1]);
  const cache = useQueryClient();
  const router = useRouter();
  const queryScope = ["pix-split", sandbox, merchantId, supportId ?? null];
  const list = useQuery({
    queryKey: [...queryScope, recipientsPage, rulesPage],
    queryFn: ({ signal }) => requestPixGateway(`${pixSplitApiPath}?recipientsPage=${recipientsPage}&rulesPage=${rulesPage}`,
      splitList, "Não foi possível carregar os dados do split.", { signal }),
    placeholderData: previous => previous,
    retry: false,
  });
  const [companyCode, setCompanyCode] = useState("");
  const [name, setName] = useState("");
  const [terms, setTerms] = useState<TermDraft[]>([emptyTerm()]);
  const [editor, setEditor] = useState<Editor>();
  const [dialogError, setDialogError] = useState<string>();
  const editorTrigger = useRef<HTMLButtonElement>(null);
  const ruleHeading = useRef<HTMLHeadingElement>(null);
  const [recipientLabels, setRecipientLabels] = useState<Record<string, string>>({});
  const [grossInCents, setGrossInCents] = useState(0);
  const [feesInCents, setFeesInCents] = useState(0);
  const [quote, setQuote] = useState<Quote>();
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const [feedback, setFeedback] = useState<{ message: string; error: boolean }>();
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const saveAttempt = useRef<{ body: string; key: string } | null>(null);
  const data = list.data;
  const availability = data?.availability;
  const enabled = availability?.enabled ?? true;
  const maxRecipients = availability?.maxRecipients ?? 10;

  async function run(work: () => Promise<void>, message?: string) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setFeedback(undefined);
    setDialogError(undefined);
    try {
      await work();
      if (message) setFeedback({ message, error: false });
    } catch (error) {
      const message = error instanceof ApiError && error.code === "REAUTHENTICATION_REQUIRED"
        ? "Entre novamente para confirmar sua identidade e concluir a alteração."
        : error instanceof Error ? error.message : "Não foi possível concluir a solicitação.";
      if (editor) setDialogError(message);
      else setFeedback({ message, error: true });
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  function openEditor(next: Editor, trigger: HTMLButtonElement) {
    editorTrigger.current = trigger;
    setDialogError(undefined);
    setCompanyCode("");
    setQuote(undefined);
    setGrossInCents(0);
    setFeesInCents(0);
    if (next.kind === "rule") {
      setName(next.rule?.name ?? "");
      setTerms(next.rule?.terms.map(term => term.type === "FIXED" ? { ...term, type: "FIXED" }
        : { ...term, type: "PERCENTAGE", value: String(term.value / 100).replace(".", ",") }) ?? [emptyTerm()]);
    }
    setEditor(next);
  }

  function openConfirmation(next: Confirmation, trigger: HTMLButtonElement) {
    editorTrigger.current = trigger;
    setConfirmation(next);
  }

  function restoreFocus(event: Event) {
    event.preventDefault();
    const trigger = editorTrigger.current;
    if (trigger?.isConnected && !trigger.disabled) trigger.focus();
    else ruleHeading.current?.focus();
  }

  function invite(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      await request("/recipients", splitRecord, { recipientCompanyId: companyCode.trim() });
      await cache.invalidateQueries({ queryKey: queryScope });
      if (recipientsPage !== 1) setPages([1, rulesPage]);
      setEditor(undefined);
    }, "Convite enviado.");
  }

  function updateTerm(index: number, change: (term: TermDraft) => TermDraft) {
    setTerms(current => current.map((term, position) => position === index ? change(term) : term));
  }

  function saveRule(event: FormEvent) {
    event.preventDefault();
    if (editor?.kind !== "rule") return;
    const rule = editor.rule;
    void run(async () => {
      const input = splitRuleInput.safeParse({ name, terms: terms.map(termPayload), ...(rule && { replaceRuleId: rule.id }) });
      if (!input.success) throw new Error("Preencha o nome e os valores de cada parcela.");
      const body = JSON.stringify(input.data);
      if (saveAttempt.current?.body !== body) saveAttempt.current = { body, key: crypto.randomUUID() };
      await request("/rules", splitRule, input.data, saveAttempt.current.key);
      saveAttempt.current = null;
      await cache.invalidateQueries({ queryKey: queryScope });
      if (rulesPage !== 1) setPages([recipientsPage, 1]);
      setEditor(undefined);
    }, rule ? "Nova versão da regra salva." : "Regra salva.");
  }

  function preview(event: FormEvent) {
    event.preventDefault();
    if (editor?.kind !== "preview") return;
    const ruleId = editor.rule.id;
    setQuote(undefined);
    void run(async () => {
      setQuote(await request("/preview", splitPreview, { ruleId, grossInCents, feesInCents }));
    });
  }

  async function accept(id: string) {
    await run(async () => {
      await request("/recipients/action", splitRecord, { id, action: "ACCEPT" });
      await cache.invalidateQueries({ queryKey: queryScope });
      // Updates the pending invite badge in the panel menu.
      router.refresh();
    }, "Convite aceito.");
  }

  function confirmChange() {
    if (!confirmation) return;
    setConfirmation(undefined);
    void run(async () => {
      await (confirmation.kind === "recipient"
        ? request("/recipients/action", splitRecord, { id: confirmation.id, action: "REVOKE" })
        : request("/rules/archive", splitRecord, { ruleId: confirmation.id }));
      setQuote(undefined);
      await cache.invalidateQueries({ queryKey: queryScope });
    }, confirmation.kind === "recipient" ? "Vínculo revogado." : "Regra arquivada.");
  }
  const recipientOptions = (data?.recipients ?? [])
    .filter(recipient => recipient.issuerCompanyId === data?.companyId && recipient.status === "ACTIVE")
    .map(recipient => ({ value: recipient.id, label: recipient.recipientName ?? recipient.recipientCompanyId }));
  const canChooseRecipients = recipientOptions.length > 0 || Boolean(data && data.totalRecipients > data.pageSize);
  const canSaveRule = enabled && terms.length <= maxRecipients &&
    splitRuleInput.safeParse({ name, terms: terms.map(termPayload) }).success;
  const maxAmount = availability?.maxAmountInCents ?? maxSplitCents;
  const pendingReceived = data ? data.pendingReceived ?? data.recipients.filter(recipient =>
    recipient.recipientCompanyId === data.companyId && recipient.issuerCompanyId !== data.companyId && recipient.status === "PENDING") : [];
  const pendingReceivedCount = Math.max(data?.pendingReceivedCount ?? 0, pendingReceived.length);
  const dialogTitle = editor?.kind === "invite" ? "Convidar recebedor"
    : editor?.kind === "preview" ? "Simular divisão" : editor?.rule ? "Editar regra" : "Nova regra";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-balance text-2xl font-semibold sm:text-3xl">Split de pagamentos</h1>
        <p className="text-pretty text-sm text-muted-foreground">
          {canManage || canManageInvites ? "Gerencie quem recebe parte das suas cobranças Pix." : "Consulte os vínculos e as regras de divisão da empresa."}
        </p>
      </header>

      {feedback && (feedback.error ? <OperationFailure message={feedback.message} /> : (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm">
          <LoadingConfirmation size={20} animate />{feedback.message}
        </div>
      ))}
      <p role="status" className="sr-only">{!data && list.isPending ? "Carregando split Pix…" : ""}</p>

      {!data && list.isPending ? <PixSplitSkeleton canManage={canManage} /> : !data ? (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-3 pt-6">
            <p role="alert">{list.error?.message ?? "Split Pix indisponível."}</p>
            <Button variant="outline" onClick={() => void list.refetch()}>Tentar novamente</Button>
          </CardContent>
        </Card>
      ) : <>
        {!enabled && <p role="status" className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
          O split aguarda liberação do superadmin para esta empresa.
        </p>}
        {pendingReceivedCount > 0 && <Card role="region" aria-labelledby="split-pending-invites" className="border-primary/50">
          <CardHeader className="flex-row items-start gap-3 space-y-0">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary"><Handshake className="size-5" aria-hidden="true" /></span>
            <div className="min-w-0 space-y-1">
              <h2 id="split-pending-invites" className="text-balance text-lg font-semibold">
                {pendingReceivedCount === 1 ? "Você tem 1 convite de split aguardando aceite"
                  : `Você tem ${pendingReceivedCount} convites de split aguardando aceite`}
              </h2>
              <p className="text-pretty text-sm text-muted-foreground">
                {canManageInvites ? "Ao aceitar, a empresa pode incluir você nas regras de divisão das cobranças Pix dela."
                  : inSupport ? "Seu acesso de suporte não permite aceitar ou revogar convites de split."
                  : "Somente o titular da empresa pode aceitar o convite."}
              </p>
            </div>
          </CardHeader>
          {pendingReceived.length > 0 && <CardContent>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {pendingReceived.map(recipient => (
                <li key={recipient.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="wrap-anywhere text-sm font-medium">{recipient.issuerName}</p>
                    <p className="text-xs text-muted-foreground">Convidou você para receber parte das cobranças Pix</p>
                  </div>
                  {canManageInvites && <Button className="h-11" onClick={() => void accept(recipient.id)} disabled={busy || !enabled}>Aceitar</Button>}
                </li>
              ))}
            </ul>
            {pendingReceivedCount > pendingReceived.length && <p className="mt-2 text-xs text-muted-foreground">
              Os demais convites aparecem na lista de recebedores.
            </p>}
          </CardContent>}
        </Card>}
        <Card role="region" aria-labelledby="split-recipients">
          <CardHeader className="flex-col gap-4 space-y-0 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <h2 id="split-recipients" className="text-balance text-lg font-semibold">Recebedores</h2>
              <p className="text-pretty text-sm text-muted-foreground">Gerencie convites enviados, recebidos e vínculos ativos.</p>
            </div>
            {canManage && <Button className="h-11 sm:self-start" disabled={busy || !enabled}
              onClick={event => openEditor({ kind: "invite" }, event.currentTarget)}>
              <UserRoundPlus aria-hidden="true" /> Convidar recebedor
            </Button>}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-4 py-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">Código da empresa</p>
                <code className="break-all text-sm tabular-nums">{data.companyId}</code>
              </div>
              <Button variant="ghost" className="h-11 shrink-0" disabled={busy} aria-label="Copiar código da empresa"
                onClick={() => void run(() => navigator.clipboard.writeText(data.companyId), "Código copiado.")}>
                <Copy aria-hidden="true" /> Copiar
              </Button>
            </div>
            {data.recipients.length ? (
              <ul className="divide-y divide-border">
                {data.recipients.map(recipient => {
                  const outgoing = recipient.issuerCompanyId === data.companyId;
                  return (
                    <li key={recipient.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="wrap-anywhere text-sm font-medium">
                            {outgoing ? recipient.recipientName ?? recipient.recipientCompanyId : recipient.issuerName}
                          </p>
                          <Badge variant={recipient.status === "ACTIVE" ? "success" : "secondary"}>
                            {recipientStatus[recipient.status]}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{outgoing ? "Convite enviado" : "Convite recebido"}</p>
                      </div>
                      {canManageInvites && recipient.status !== "REVOKED" && <div className="flex flex-wrap gap-1">
                        {!outgoing && recipient.status === "PENDING" && <Button variant="outline" className="h-11"
                          onClick={() => void accept(recipient.id)} disabled={busy || !enabled}>Aceitar</Button>}
                        <Button variant="ghost" className="h-11" disabled={busy}
                          onClick={event => openConfirmation({ kind: "recipient", id: recipient.id, title: "Revogar vínculo" }, event.currentTarget)}>
                          Revogar
                        </Button>
                      </div>}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="rounded-lg border border-dashed border-border px-4 py-5">
                <p className="text-sm font-medium">Nenhum vínculo registrado</p>
                {canManage && enabled && <p className="mt-1 text-pretty text-sm text-muted-foreground">
                  Convide uma empresa ou compartilhe seu código para receber um convite.
                </p>}
              </div>
            )}
          </CardContent>
          {data.totalRecipients > data.pageSize && <TablePagination page={data.recipientsPage} pageSize={data.pageSize}
            total={data.totalRecipients} busy={list.isFetching || busy} label="Paginação dos recebedores"
            onPageChange={page => setPages([page, rulesPage])} />}
        </Card>

        <Card role="region" aria-labelledby="split-rules">
          <CardHeader className="flex-col gap-4 space-y-0 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <h2 id="split-rules" tabIndex={-1} ref={ruleHeading} className="text-balance text-lg font-semibold">Regras de divisão</h2>
              <p className="text-pretty text-sm text-muted-foreground">Defina os valores do repasse e simule o resultado de cada regra.</p>
            </div>
            {canManage && <Button className="h-11 sm:self-start" variant="outline" disabled={busy || !enabled || !canChooseRecipients}
              onClick={event => openEditor({ kind: "rule" }, event.currentTarget)}>
              <Plus aria-hidden="true" /> Nova regra
            </Button>}
          </CardHeader>
          <CardContent>
            {data.rules.length ? (
              <ul className="divide-y divide-border border-t border-border">
                {data.rules.map(rule => (
                  <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="wrap-anywhere text-sm font-medium">{rule.name}</p>
                        {rule.archivedAt && <Badge variant="secondary">Arquivada</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        Versão {rule.version} · {rule.terms.length} {rule.terms.length === 1 ? "recebedor" : "recebedores"}
                      </p>
                    </div>
                    {canManage && !rule.archivedAt && <div className="flex flex-wrap gap-1">
                      <Button variant="outline" className="h-11" disabled={busy || !enabled}
                        onClick={event => openEditor({ kind: "preview", rule }, event.currentTarget)}>
                        <Calculator aria-hidden="true" /> Simular
                      </Button>
                      <Button variant="ghost" className="h-11" disabled={busy || !enabled}
                        onClick={event => openEditor({ kind: "rule", rule }, event.currentTarget)}>Editar</Button>
                      <Button variant="ghost" className="h-11" disabled={busy}
                        onClick={event => openConfirmation({ kind: "rule", id: rule.id, title: "Arquivar regra" }, event.currentTarget)}>
                        Arquivar
                      </Button>
                    </div>}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-lg border border-dashed border-border px-4 py-5">
                <p className="text-sm font-medium">Nenhuma regra cadastrada</p>
                {canManage && enabled && <p className="mt-1 text-pretty text-sm text-muted-foreground">
                  {canChooseRecipients ? "Crie uma regra para definir quanto cada recebedor recebe."
                    : "Você precisa de um recebedor ativo para criar a primeira regra."}
                </p>}
              </div>
            )}
          </CardContent>
          {data.totalRules > data.pageSize && <TablePagination page={data.rulesPage} pageSize={data.pageSize}
            total={data.totalRules} busy={list.isFetching || busy} label="Paginação das regras"
            onPageChange={page => setPages([recipientsPage, page])} />}
        </Card>
      </>}

      <Dialog open={Boolean(editor)} onOpenChange={open => { if (!open && !working.current) setEditor(undefined); }}>
        <DialogContent className="max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] overflow-y-auto" onCloseAutoFocus={restoreFocus}>
          <DialogHeader className="pr-7 text-left">
            <DialogTitle className="text-balance">{dialogTitle}</DialogTitle>
            <DialogDescription className="text-pretty">
              {editor?.kind === "invite" ? "Informe o código da outra empresa. Ela precisará aceitar o convite."
                : editor?.kind === "preview" ? editor.rule.name + " · versão " + editor.rule.version
                  : editor?.rule ? "Salvar as alterações cria uma nova versão desta regra."
                    : "Escolha recebedores ativos e defina a parcela de cada um."}
            </DialogDescription>
          </DialogHeader>
          {dialogError && <OperationFailure message={dialogError} />}
          {editor?.kind === "invite" && (
            <form onSubmit={invite} className="grid min-w-0 gap-4">
              <label className="grid gap-2 text-sm font-medium">
                Código da empresa recebedora
                <Input value={companyCode} className="h-11" disabled={busy} onChange={event => setCompanyCode(event.target.value)}
                  autoComplete="off" maxLength={36} required />
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={() => setEditor(undefined)}>Cancelar</Button>
                <Button type="submit" className="h-11" disabled={busy || !enabled || !splitId.safeParse(companyCode.trim()).success}>
                  {busy ? "Enviando…" : "Enviar convite"}
                </Button>
              </div>
            </form>
          )}
          {editor?.kind === "rule" && data && (
            <form onSubmit={saveRule} className="grid min-w-0 gap-4">
              <label className="grid gap-2 text-sm font-medium">
                Nome da regra
                <Input className="h-11" value={name} disabled={busy} onChange={event => setName(event.target.value)} maxLength={80} required />
              </label>
              {!recipientOptions.length && <p className="text-pretty text-sm text-muted-foreground">
                {data.totalRecipients > data.pageSize ? "Nenhum recebedor ativo nesta página."
                  : "Aceite um vínculo para selecionar um recebedor."}
              </p>}
              {terms.map((term, index) => {
                const options = term.recipientId && !recipientOptions.some(option => option.value === term.recipientId)
                  ? [...recipientOptions, { value: term.recipientId, label: recipientLabels[term.recipientId] ?? "Vínculo " + term.recipientId.slice(0, 8) }]
                  : recipientOptions;
                return (
                  <fieldset key={index} className="grid min-w-0 gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
                    <legend className="px-1 text-xs text-muted-foreground">Recebedor {index + 1}</legend>
                    <GlideSelect className="w-full sm:col-span-2" size="lg" options={options} value={term.recipientId}
                      placeholder="Selecione o recebedor" aria-label={"Recebedor " + (index + 1)} required disabled={busy}
                      onChange={recipientId => {
                        const label = recipientOptions.find(option => option.value === recipientId)?.label;
                        if (label) setRecipientLabels(previous => ({ ...previous, [recipientId]: label }));
                        updateTerm(index, previous => ({ ...previous, recipientId }));
                      }} />
                    <label className="grid min-w-0 gap-2 text-sm">
                      Tipo de repasse
                      <GlideSelect className="w-full" size="lg" options={typeOptions} value={term.type} disabled={busy}
                        aria-label={"Tipo do repasse " + (index + 1)} onChange={type => updateTerm(index, previous => type === "FIXED"
                          ? { recipientId: previous.recipientId, type, value: 0 }
                          : { recipientId: previous.recipientId, type: "PERCENTAGE", value: "" })} />
                    </label>
                    <label className="grid min-w-0 gap-2 text-sm">
                      {term.type === "FIXED" ? "Valor" : "Percentual"}
                      {term.type === "FIXED" ? <CurrencyInput valueInCents={term.value} maxInCents={maxSplitCents} disabled={busy}
                        onValueChange={value => updateTerm(index, previous => ({ ...previous, type: "FIXED", value }))} /> :
                        <Input className="h-11 tabular-nums" inputMode="decimal" maxLength={5} value={term.value} placeholder="0,00%"
                          disabled={busy} onChange={event => {
                            const value = event.target.value;
                            if (/^\d{0,2}(?:[,.]\d{0,2})?$/.test(value)) {
                              updateTerm(index, previous => ({ ...previous, type: "PERCENTAGE", value }));
                            }
                          }} required />}
                    </label>
                    {terms.length > 1 && <Button type="button" variant="ghost" className="h-11 justify-self-start" disabled={busy}
                      onClick={() => setTerms(current => current.filter((_, position) => position !== index))}>
                      <X aria-hidden="true" /> Remover
                    </Button>}
                  </fieldset>
                );
              })}
              {data.totalRecipients > data.pageSize && <TablePagination page={data.recipientsPage} pageSize={data.pageSize}
                total={data.totalRecipients} busy={list.isFetching || busy} label="Paginação dos recebedores da regra"
                onPageChange={page => setPages([page, rulesPage])} />}
              <Button type="button" variant="outline" className="h-11 justify-self-start"
                disabled={busy || !enabled || terms.length >= maxRecipients || !canChooseRecipients}
                onClick={() => setTerms(current => [...current, emptyTerm()])}>
                <Plus aria-hidden="true" /> Adicionar recebedor
              </Button>
              <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={() => setEditor(undefined)}>Cancelar</Button>
                <Button type="submit" className="h-11" disabled={busy || !canSaveRule}>
                  {busy ? "Salvando…" : editor.rule ? "Salvar nova versão" : "Salvar regra"}
                </Button>
              </div>
            </form>
          )}
          {editor?.kind === "preview" && <>
            <form onSubmit={preview} className="grid gap-4">
              <p className="text-pretty text-sm text-muted-foreground">Use valores fictícios para conferir o repasse de cada recebedor.</p>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <label className="grid min-w-0 gap-2 text-sm font-medium">
                  Valor da cobrança
                  <CurrencyInput valueInCents={grossInCents} maxInCents={maxAmount} disabled={busy}
                    onValueChange={value => { setGrossInCents(value); setQuote(undefined); }} />
                </label>
                <label className="grid min-w-0 gap-2 text-sm font-medium">
                  Tarifa total simulada
                  <CurrencyInput valueInCents={feesInCents} maxInCents={maxSplitCents} disabled={busy}
                    onValueChange={value => { setFeesInCents(value); setQuote(undefined); }} />
                </label>
              </div>
              <Button type="submit" className="h-11 justify-self-end"
                disabled={busy || !enabled || grossInCents < 500 || grossInCents > maxAmount}>
                {busy ? "Calculando…" : "Calcular divisão"}
              </Button>
            </form>
            {quote && (
              <div role="status" className="rounded-lg border border-border">
                <h3 className="flex items-center gap-2 px-4 pt-3 text-sm font-semibold">
                  <LoadingConfirmation size={20} animate /> Resultado da simulação
                </h3>
                <dl className="divide-y divide-border px-4 text-sm">
                  {quote.allocations.map(item => <div key={item.recipientId} className="flex justify-between gap-3 py-2">
                    <dt className="min-w-0 wrap-anywhere">{item.recipientName}</dt>
                    <dd className="shrink-0 tabular-nums"><PanelAmount cents={item.amountInCents} /></dd>
                  </div>)}
                  <div className="flex justify-between gap-3 py-2">
                    <dt>Tarifas</dt><dd className="shrink-0 tabular-nums"><PanelAmount cents={quote.feesInCents} /></dd>
                  </div>
                  <div className="flex justify-between gap-3 py-3 font-semibold">
                    <dt>Líquido do emissor</dt><dd className="shrink-0 tabular-nums"><PanelAmount cents={quote.issuerNetInCents} /></dd>
                  </div>
                </dl>
              </div>
            )}
          </>}
        </DialogContent>
      </Dialog>
      <AlertDialog open={Boolean(confirmation)} onOpenChange={open => { if (!open) setConfirmation(undefined); }}>
        <AlertDialogContent onCloseAutoFocus={restoreFocus}>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmation?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirmation?.kind === "recipient"
              ? "As regras que usam esse recebedor precisarão ser atualizadas."
              : "A versão fica no histórico e sai das regras disponíveis para simulação."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmChange}>Confirmar</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
