"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, CirclePause, CirclePlay, Ellipsis, KeyRound, Plus, Trash2, TriangleAlert } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { TablePagination } from "@/components/shared/table-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { LoadingConfirmation } from "@/components/ui/loading-indicator";
import { CodeSlots, useCodeVerification } from "@/features/auth/components/code-slots";
import { OperationFactorActions, usePasskeyConfirmation } from "@/features/auth/components/passkey-confirmation";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { ApiError } from "@/lib/api-client";
import { formatDateTime } from "@/lib/dates";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import {
  automaticWithdrawalPermission, integrationKeyPermissions, liveKeyPermissions, issuedKeySchema, keyDraftSchema, sandboxKeyPermissions, sandboxKeySchema,
  type IssuedKey, type KeyChange, type KeyDraft, type KeyProof, type SandboxKey,
} from "../sandbox-keys";
import { apiKeysPath, integrationSecurityPath } from "../navigation";
import { ApiKeyIssuedContent } from "./api-key-issued-content";
import { ApiKeyQuickStart } from "./api-key-quick-start";
import { IntegrationHeading } from "./integration-heading";

const endpoint = "/api/integrations/keys";
const unavailable = "As chaves de API estão temporariamente indisponíveis.";

const actionTitles = { pause: "Pausar chave", resume: "Reativar chave", revoke: "Revogar chave" } as const;
const actionResults = { pause: "Chave pausada", resume: "Chave reativada", revoke: "Chave revogada" } as const;
const statusLabels = { active: "Ativa", paused: "Pausada", expired: "Expirada", revoked: "Revogada" } as const;
const statusVariants = { active: "success", paused: "warning", expired: "secondary", revoked: "secondary" } as const;

type Confirmation =
  | { kind: "create"; draft: KeyDraft }
  | { kind: "change"; key: SandboxKey; action: KeyChange };

type Modal =
  | { kind: "form" }
  | { kind: "confirm"; operation: Confirmation }
  | { kind: "issued"; key: IssuedKey }
  | { kind: "done"; action: KeyChange };

type Confirmed =
  | { kind: "issued"; key: IssuedKey }
  | { kind: "changed"; key: SandboxKey; action: KeyChange };

type DraftValues = { name: string; scopes: string[]; expiresOn: string };
type Correction = "EXPIRATION" | "WITHDRAWAL_REQUEST_SCOPE" | "ALLOWED_NETWORKS";
/** A key creation that failed verification: kept per account and environment, never with a secret. */
type PendingDraft = { values: DraftValues; corrections: Correction[]; message?: string };
type PasskeyOptions = z.infer<typeof passkeyOptionsSchema>;

const corrections = ["EXPIRATION", "WITHDRAWAL_REQUEST_SCOPE", "ALLOWED_NETWORKS"] as const satisfies readonly Correction[];
const storedDraftSchema = z.object({
  values: z.object({ name: z.string().max(80), scopes: z.array(z.string().max(40)).max(20), expiresOn: z.string().max(10) }),
  corrections: z.array(z.enum(corrections)).max(3),
  message: z.string().max(300).optional(),
});
const requirementCodes = new Set(["AUTOMATIC_WITHDRAWAL_KEY_REQUIREMENTS", "AUTOMATIC_WITHDRAWAL_NETWORK_REQUIRED"]);

/** What the automatic withdrawal permission still needs in the form; IPs are only known by the backend. */
function formCorrections(values: DraftValues): Correction[] {
  if (!values.scopes.includes(automaticWithdrawalPermission)) return [];
  return [
    ...(values.expiresOn ? [] : ["EXPIRATION" as const]),
    ...(values.scopes.includes("pix:withdrawals:request") ? [] : ["WITHDRAWAL_REQUEST_SCOPE" as const]),
  ];
}

function correctionsFromError(error: ApiError, values: DraftValues): Correction[] {
  if (error.code === "AUTOMATIC_WITHDRAWAL_NETWORK_REQUIRED") return ["ALLOWED_NETWORKS"];
  return error.code === "AUTOMATIC_WITHDRAWAL_KEY_REQUIREMENTS" ? formCorrections(values) : [];
}

function DraftCorrections({ issue }: { issue: PendingDraft }) {
  return (
    <div className="grid gap-1.5 rounded-lg border border-warning/40 bg-warning-surface p-3 text-sm">
      <p className="flex items-center gap-2 font-medium"><TriangleAlert aria-hidden="true" className="size-4 shrink-0 text-warning" /> Corrija antes de continuar</p>
      {issue.corrections.length ? <ul className="list-disc space-y-1 pl-6 marker:text-muted-foreground">
        {issue.corrections.map((item) => <li key={item}>{item === "EXPIRATION" ? "Defina uma data de vencimento."
          : item === "WITHDRAWAL_REQUEST_SCOPE" ? "Marque Solicitar saques para aprovação."
            : <>Cadastre os IPs permitidos em{" "}
              <Link href={integrationSecurityPath} className="font-medium underline underline-offset-4">Segurança da API</Link>.</>}</li>)}
      </ul> : <p className="text-pretty text-muted-foreground">{issue.message ?? "Revise os dados da chave."}</p>}
    </div>
  );
}

function post(body: object): RequestInit {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

function ApiKeyPermissions({ name, scopes }: Pick<SandboxKey, "name" | "scopes">) {
  if (!scopes.length) return <p className="px-2.5 py-3.5 text-sm text-muted-foreground">Sem permissões</p>;

  const label = scopes.length === 1 ? "1 permissão" : `${scopes.length} permissões`;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" className="min-h-11 gap-1.5 px-2.5 tabular-nums"
          aria-label={`Ver ${label} da chave ${name}`}>
          {label}<ChevronRight aria-hidden="true" className="text-muted-foreground" />
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}
        className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto">
        <DialogHeader className="min-w-0 pr-8 text-left">
          <DialogTitle className="text-balance wrap-anywhere">Permissões de {name}</DialogTitle>
        </DialogHeader>
        <ul role="list" className="divide-y divide-border text-sm">
          {scopes.map((scope) => (
            <li key={scope} className="text-pretty py-2.5 first:pt-0 last:pb-0">{integrationKeyPermissions[scope]}</li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

export function SandboxIntegrationKeysScreen({
  keys, pagination, companyName, development, apiOrigin, canManage = true, automaticWithdrawalsAvailable = false, draftScope,
}: {
  keys: SandboxKey[];
  pagination: { page: number; pageSize: number; total: number };
  companyName: string;
  development: boolean;
  apiOrigin: string | null;
  canManage?: boolean;
  automaticWithdrawalsAvailable?: boolean;
  /** Account and environment that own the saved draft, e.g. `<merchantId>:live`. */
  draftScope?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [listPending, startListTransition] = useTransition();
  const availablePermissions = development ? sandboxKeyPermissions : liveKeyPermissions;
  const permissions = Object.entries(automaticWithdrawalsAvailable && !development ? integrationKeyPermissions : availablePermissions)
    .filter(([scope]) => automaticWithdrawalsAvailable || scope !== automaticWithdrawalPermission);
  const [modal, setModal] = useState<Modal | null>(null);
  const button = useRef<HTMLElement | null>(null);
  const listTitle = useRef<HTMLHeadingElement>(null);
  const formName = useRef<HTMLInputElement>(null);
  const confirmation = modal?.kind === "confirm" ? modal.operation : null;
  const draftKey = draftScope ? "slopay:api-key-draft:" + draftScope : null;
  const [pendingDraft, setPendingDraft] = useState<PendingDraft | null>(null);
  const [formIssue, setFormIssue] = useState<PendingDraft | null>(null);
  const [prefill, setPrefill] = useState<DraftValues | null>(null);
  const [verifying, setVerifying] = useState(false);
  const preloaded = useRef<{ scope: string; options: PasskeyOptions } | null>(null);
  const draftHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!draftKey) return;
    try {
      const stored = storedDraftSchema.safeParse(JSON.parse(localStorage.getItem(draftKey) ?? "null"));
      if (stored.success) setPendingDraft(stored.data);
    } catch {
      // Unreadable storage keeps the screen without a draft.
    }
  }, [draftKey]);

  function saveDraft(next: PendingDraft | null) {
    setPendingDraft(next);
    if (!draftKey) return;
    try {
      if (next) localStorage.setItem(draftKey, JSON.stringify(next));
      else localStorage.removeItem(draftKey);
    } catch {
      // The draft still shows for this visit.
    }
  }

  function openForm(values: DraftValues | null, issue: PendingDraft | null) {
    setPrefill(values);
    setFormIssue(issue);
    setModal({ kind: "form" });
  }

  /** Checks the draft with the backend (passkey options) and opens the confirmation, or records what to correct. */
  async function verify(values: DraftValues, fromForm: boolean) {
    const local = formCorrections(values);
    if (local.length) {
      const issue = { values, corrections: local };
      saveDraft(issue);
      if (fromForm) setFormIssue(issue);
      else draftHeading.current?.focus();
      return;
    }
    const draft = keyDraftSchema.safeParse({
      name: values.name, scopes: values.scopes, expiresAt: values.expiresOn ? values.expiresOn + "T23:59:59-03:00" : undefined,
    });
    if (!draft.success) {
      if (fromForm && !values.name.trim()) formName.current?.focus();
      toast.error("Informe um nome e selecione as permissões da chave.");
      return;
    }
    if (draft.data.expiresAt && Date.parse(draft.data.expiresAt) <= Date.now()) {
      toast.error("Escolha uma data de vencimento futura.");
      return;
    }
    setVerifying(true);
    try {
      const options = await requestPixGateway(endpoint + "/passkey-options", passkeyOptionsSchema, unavailable, post(draft.data));
      preloaded.current = { scope: JSON.stringify(draft.data), options };
      setFormIssue(null);
      setModal({ kind: "confirm", operation: { kind: "create", draft: draft.data } });
    } catch (error) {
      if (error instanceof ApiError && error.status >= 400 && error.status < 500 && ![401, 403, 429].includes(error.status)) {
        const issue = { values, corrections: correctionsFromError(error, values), message: error.message };
        saveDraft(issue);
        if (fromForm) setFormIssue(issue);
        else draftHeading.current?.focus();
      } else {
        toast.error(error instanceof Error ? error.message : unavailable);
      }
    } finally {
      setVerifying(false);
    }
  }

  function changePage(page: number) {
    const query = new URLSearchParams(searchParams.toString());
    if (page === 1) query.delete("pagina");
    else query.set("pagina", String(page));
    const search = query.toString();
    startListTransition(() => router.replace(search ? `${apiKeysPath}?${search}` : apiKeysPath, { scroll: false }));
  }

  async function mutate(proof: KeyProof): Promise<Confirmed> {
    if (confirmation?.kind === "create") {
      try {
        const key = await requestPixGateway(endpoint, issuedKeySchema, unavailable, post({ ...confirmation.draft, proof }));
        saveDraft(null);
        return { kind: "issued", key };
      } catch (error) {
        // Requirements can change between the check and the creation (IPs removed meanwhile).
        if (error instanceof ApiError && requirementCodes.has(error.code ?? "")) {
          const values = pendingDraft?.values ?? { name: confirmation.draft.name, scopes: [...confirmation.draft.scopes],
            expiresOn: confirmation.draft.expiresAt?.slice(0, 10) ?? "" };
          saveDraft({ values, corrections: correctionsFromError(error, values), message: error.message });
        }
        throw error;
      }
    }
    if (confirmation?.kind === "change") {
      const { key, action } = confirmation;
      const updated = await requestPixGateway(endpoint + "/" + key.id + "/status",
        sandboxKeySchema, unavailable, post({ action, proof }));
      return { kind: "changed", key: updated, action };
    }
    throw new Error("Revise a operação antes de confirmar.");
  }

  function apply(result: Confirmed) {
    if (result.kind === "issued") {
      setModal(result);
      return;
    }
    if (result.key.status === "revoked") button.current = null;
    setModal({ kind: "done", action: result.action });
  }

  const code = useCodeVerification({
    verify: (verificationCode: string) => mutate({ verificationCode }),
    onSuccess: apply,
    isRejection: (error) => error instanceof ApiError && error.code === "INTEGRATION_CODE_REJECTED",
    failureMessage: unavailable,
  });
  const passkey = usePasskeyConfirmation({
    scope: confirmation ? (confirmation.kind === "create" ? JSON.stringify(confirmation.draft) : confirmation.key.id + confirmation.action) : null,
    loadOptions: () => confirmation?.kind === "create"
      ? takePreloaded(JSON.stringify(confirmation.draft)) ?? requestPixGateway(endpoint + "/passkey-options", passkeyOptionsSchema, unavailable, post(confirmation.draft))
      : confirmation ? requestPixGateway(endpoint + "/" + confirmation.key.id + "/passkey-options",
        passkeyOptionsSchema, unavailable, post({ action: confirmation.action }))
        : Promise.resolve({ options: null }),
    verify: (credential) => mutate({ credential }),
    verifySession: (sessionConfirmation) => mutate({ sessionConfirmation }),
    onSuccess: apply,
  });
  const busy = modal?.kind === "confirm" && (code.busy || passkey.busy);

  function takePreloaded(scope: string) {
    const ready = preloaded.current;
    preloaded.current = null;
    return ready?.scope === scope ? Promise.resolve(ready.options) : undefined;
  }

  function close() {
    if (busy) return;
    // Refresh after dismissal so a failed reload can't interrupt access to the issued secret.
    if (modal?.kind === "issued" && pagination.page !== 1) changePage(1);
    else if (modal?.kind === "issued" || modal?.kind === "done" || code.field.status.status === "failed" || passkey.error) {
      startListTransition(() => router.refresh());
    }
    code.reset();
    setModal(null);
  }

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void verify({
      name: String(form.get("name") ?? "").trim(),
      scopes: form.getAll("scopes").map(String),
      expiresOn: String(form.get("expiresOn") ?? ""),
    }, true);
  }

  const title = modal?.kind === "done" ? actionResults[modal.action]
    : confirmation?.kind === "change" ? actionTitles[confirmation.action]
      : confirmation ? "Confirmar criação da chave" : "Nova chave de API";

  return (
    <div className="mx-auto grid w-full min-w-0 max-w-6xl gap-6">
      <IntegrationHeading
        title="Chaves de API"
        description={development ? "Gerencie o acesso das aplicações ao Sandbox da sua empresa." : "Gerencie o acesso das aplicações à sua conta Slopay."}
        action={canManage && <Button className="h-11 w-full sm:w-auto" onClick={(event) => {
          button.current = event.currentTarget;
          openForm(null, null);
        }}><Plus aria-hidden="true" data-icon="inline-start" /> Nova chave</Button>}
      />

      <section className="@container grid min-w-0 gap-3" aria-labelledby="api-keys-list-title" aria-busy={listPending}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="grid min-w-0 gap-0.5">
            <h2 id="api-keys-list-title" ref={listTitle} tabIndex={-1} className="text-balance text-lg font-semibold">Chaves cadastradas</h2>
            <p className="text-pretty wrap-anywhere text-sm text-muted-foreground">{companyName}</p>
          </div>
          {development && <Badge variant="secondary" className="shrink-0">Sandbox</Badge>}
        </div>
        {canManage && pendingDraft && <Card className="grid min-w-0 gap-3 border-warning/40 p-4 sm:p-5">
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                <KeyRound aria-hidden="true" className="size-4" />
              </span>
              <div className="grid min-w-0 gap-0.5">
                <h3 ref={draftHeading} tabIndex={-1} className="text-balance wrap-anywhere font-semibold leading-snug">
                  {pendingDraft.values.name || "Nova chave"}
                </h3>
                <p className="text-xs text-muted-foreground">Rascunho de chave</p>
              </div>
            </div>
            <Badge variant="warning">Aguardando correções</Badge>
          </div>
          <DraftCorrections issue={pendingDraft} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" className="h-11" disabled={verifying} onClick={() => saveDraft(null)}>Descartar rascunho</Button>
            <Button type="button" variant="outline" className="h-11" disabled={verifying} onClick={(event) => {
              button.current = event.currentTarget;
              openForm(pendingDraft.values, pendingDraft);
            }}>Corrigir</Button>
            <Button type="button" className="h-11" disabled={verifying} onClick={(event) => {
              button.current = event.currentTarget;
              void verify(pendingDraft.values, false);
            }}>{verifying ? "Verificando…" : "Continuar"}</Button>
          </div>
        </Card>}
        {keys.length === 0 ? (
          <Card>
            <Empty icon={<KeyRound aria-hidden="true" />} className="border-0" title="Nenhuma chave cadastrada"
              description={canManage ? "Crie uma chave para conectar uma aplicação à API." : undefined} />
          </Card>
        ) : (
          <>
            <ul role="list" className="grid min-w-0 gap-3 @3xl:grid-cols-2" aria-labelledby="api-keys-list-title">
              {keys.map((key) => (
                <li key={key.id} className="min-w-0">
                  <Card className="flex h-full min-w-0 flex-col">
                    <div className="flex min-w-0 items-start justify-between gap-2 px-4 pt-4 sm:px-5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                          <KeyRound aria-hidden="true" className="size-4" />
                        </span>
                        <div className="grid min-w-0 gap-0.5">
                          <h3 className="text-balance wrap-anywhere font-semibold leading-snug">{key.name}</h3>
                          <code className="wrap-anywhere font-mono text-xs text-muted-foreground">{key.keyPrefix}</code>
                        </div>
                      </div>
                      {canManage && <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" size="icon" variant="ghost"
                            className="-mr-1 size-11 shrink-0 text-muted-foreground"
                            aria-label={`Ações da chave ${key.name}`} onFocus={(event) => { button.current = event.currentTarget; }}>
                            <Ellipsis aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onCloseAutoFocus={(event) => { if (modal) event.preventDefault(); }}>
                          {(key.status === "active" || key.status === "paused") && <>
                            <DropdownMenuItem className="min-h-10" onSelect={() => setModal({
                              kind: "confirm", operation: { kind: "change", key, action: key.status === "active" ? "pause" : "resume" },
                            })}>
                              {key.status === "active" ? <CirclePause aria-hidden="true" /> : <CirclePlay aria-hidden="true" />}
                              {key.status === "active" ? actionTitles.pause : actionTitles.resume}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                          </>}
                          <DropdownMenuItem className="min-h-10 text-destructive" onSelect={() => setModal({
                            kind: "confirm", operation: { kind: "change", key, action: "revoke" },
                          })}>
                            <Trash2 aria-hidden="true" /> Revogar chave
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>}
                    </div>
                    <div className="grid gap-3 px-4 py-4 sm:px-5">
                      <div className="justify-self-start">
                        <Badge variant={statusVariants[key.status]}>
                          <span className="sr-only">Status da chave: </span>{statusLabels[key.status]}
                        </Badge>
                      </div>
                      <dl className="grid grid-cols-2 gap-x-3 text-sm tabular-nums">
                        <div className="grid gap-0.5">
                          <dt className="text-xs text-muted-foreground">Vencimento</dt>
                          <dd>{key.expiresAt ? <time dateTime={key.expiresAt}>{formatDateTime(key.expiresAt, "date-only")}</time> : "Sem vencimento"}</dd>
                        </div>
                        <div className="grid gap-0.5">
                          <dt className="text-xs text-muted-foreground">Último uso</dt>
                          <dd>{key.lastUsedAt ? <time dateTime={key.lastUsedAt}>{formatDateTime(key.lastUsedAt, "short")}</time> : "Ainda sem uso"}</dd>
                        </div>
                      </dl>
                    </div>
                    <div className="mt-auto border-t border-border px-2 py-0.5 sm:px-3">
                      <ApiKeyPermissions name={key.name} scopes={key.scopes} />
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
            <TablePagination {...pagination} busy={listPending} label="Paginação das chaves de API" onPageChange={(page) => {
              listTitle.current?.focus();
              changePage(page);
            }} />
          </>
        )}
      </section>

      <Dialog open={canManage && modal !== null} onOpenChange={(open) => { if (!open) close(); }}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] gap-5 overflow-y-auto p-4 sm:max-w-lg sm:p-6"
          onInteractOutside={(event) => { if (busy || modal?.kind === "issued") event.preventDefault(); }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            (button.current?.isConnected ? button.current : listTitle.current)?.focus();
          }}>
          {modal?.kind !== "issued" && (
            <div className="flex min-w-0 items-center gap-3 pr-6">
              {modal?.kind === "done" && <LoadingConfirmation size={40} animate />}
              <DialogHeader className="min-w-0 text-left">
                <DialogTitle className="text-balance text-xl leading-snug">{title}</DialogTitle>
                <DialogDescription className="wrap-anywhere text-pretty">
                  {modal?.kind === "done" ? "O novo status já vale para as próximas requisições."
                    : confirmation?.kind === "change" ? `Confirme a alteração de acesso da chave ${confirmation.key.name}.`
                      : confirmation ? "Confira as permissões antes de confirmar sua identidade."
                        : "Defina quais operações a aplicação poderá realizar."}
                </DialogDescription>
              </DialogHeader>
            </div>
          )}

          {modal?.kind === "form" && (
            <form key={JSON.stringify(prefill)} className="grid min-w-0 gap-5" onSubmit={review}>
              <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <div className="grid min-w-0 gap-1.5">
                  <label htmlFor="sandbox-key-name" className="text-sm font-medium">Nome da chave</label>
                  <Input ref={formName} id="sandbox-key-name" name="name" required autoComplete="off" maxLength={80}
                    placeholder="Ex. ERP da empresa" className="h-11" defaultValue={prefill?.name} />
                </div>
                <div className="grid min-w-0 gap-1.5">
                  <label htmlFor="sandbox-key-expiration" className="text-sm font-medium">Vencimento <span className="text-muted-foreground">(opcional)</span></label>
                  <Input id="sandbox-key-expiration" name="expiresOn" type="date" className="h-11 min-w-0 scheme-dark" defaultValue={prefill?.expiresOn} />
                </div>
              </div>
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-medium">Permissões</legend>
                <div className="divide-y rounded-lg border bg-background">
                  {permissions.map(([scope, label]) => (
                    <label key={scope} className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                      <Checkbox name="scopes" value={scope} defaultChecked={prefill ? prefill.scopes.includes(scope) : scope === "pix:charges:read"} />
                      <span className="grid gap-0.5">{label}
                        {scope === automaticWithdrawalPermission && <span className="text-pretty text-xs text-muted-foreground">
                          Exige vencimento, a permissão Solicitar saques para aprovação e IPs permitidos em Segurança da API.
                        </span>}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {formIssue && <DraftCorrections issue={formIssue} />}
              <footer className="flex justify-end gap-2 border-t pt-4">
                <Button type="button" variant="ghost" className="h-11" onClick={close}>Cancelar</Button>
                <Button type="submit" className="h-11" disabled={verifying}>{verifying ? "Verificando…" : "Continuar"}</Button>
              </footer>
            </form>
          )}

          {confirmation && (
            <div className="grid gap-4">
              {confirmation.kind === "create" && (
                <dl className="grid min-w-0 gap-3 rounded-lg border bg-background p-4 text-sm">
                  <div className="grid gap-1">
                    <dt className="text-xs text-muted-foreground">Nome da chave</dt>
                    <dd className="wrap-anywhere font-medium">{confirmation.draft.name}</dd>
                  </div>
                  <div className="grid gap-1">
                    <dt className="text-xs text-muted-foreground">Permissões</dt>
                    <dd>
                      <ul className="list-disc space-y-1 pl-4 text-sm marker:text-muted-foreground">
                        {confirmation.draft.scopes.map((scope) => <li key={scope}>{integrationKeyPermissions[scope]}</li>)}
                      </ul>
                    </dd>
                  </div>
                  <div className="grid gap-1">
                    <dt className="text-xs text-muted-foreground">Vencimento</dt>
                    <dd className="tabular-nums">{confirmation.draft.expiresAt
                      ? <time dateTime={confirmation.draft.expiresAt}>{formatDateTime(confirmation.draft.expiresAt, "date-only")}</time>
                      : "Sem vencimento"}</dd>
                  </div>
                </dl>
              )}
              <OperationFactorActions prompt={passkey}>
                <CodeSlots {...code.field} id="sandbox-key-confirmation" format="totp" label="Código do autenticador"
                  autoFocus successLabel="Identidade confirmada." />
                {passkey.available && <Button variant="outline" className="h-11" disabled={busy} onClick={() => {
                  code.reset();
                  passkey.choosePasskey();
                }}>Usar biometria</Button>}
              </OperationFactorActions>
              <footer className="flex justify-end border-t pt-4">
                <Button variant="ghost" className="h-11" disabled={busy} onClick={close}>Cancelar</Button>
              </footer>
            </div>
          )}

          {modal?.kind === "issued" && <ApiKeyIssuedContent name={modal.key.name} secret={modal.key.secret} onClose={close} />}

          {modal?.kind === "done" && <footer className="flex justify-end border-t pt-4">
            <Button variant="outline" className="h-11 w-full sm:w-auto" onClick={close}
              ref={(control) => { control?.focus({ preventScroll: true }); }}>Concluir</Button>
          </footer>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

