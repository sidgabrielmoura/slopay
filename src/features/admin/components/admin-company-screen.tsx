"use client";

import { useDevelopmentFeatures } from "@/providers/app-providers";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, KeyRound, Pencil, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonReveal } from "@/components/ui/skeleton-reveal";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToastNotice } from "@/components/ui/toast-notice";
import { ApiError } from "@/lib/api-client";
import { formatDateTime } from "@/lib/dates";
import { formatBrazilianInput, formatCNPJ } from "@/lib/validators";
import { openingsPath } from "../account-openings";
import { adminCompanies, companiesPath, companiesQueryFrom, companyListParams, companySegments, companySizes, refreshAdminCompanyData, type CompanyDetail } from "../admin-companies";
import { operationalAccountsPath } from "../admin-operational-accounts";
import { retryAdminRead } from "../admin-query";
import { CompanyAudit, CompanyOperations } from "./admin-company-activity";
import { AdminCompanyEdit } from "./admin-company-edit";
import { AdminCompanyWithdrawalLimits } from "./admin-company-withdrawal-limits";
import { CompanyAccessDialog } from "./company-change-dialog";
import { CompanySupportAction } from "./company-support-action";
import { AdminClientUserDeleteDialog } from "./admin-client-user-delete-dialog";
import { useAdminAccess } from "./admin-access-provider";
import { AdminPixPricingCard } from "./admin-pix-pricing-card";
import { AdminPixPayerPolicyCard } from "./admin-pix-payer-policy-card";
import { AdminPixSplitSettings } from "./admin-pix-split-settings";
import { CompanyAccessBadge, CompanyField, CompanyReadError, CompanyRowsSkeleton } from "./company-display";
import { AdminPanel, type AdminIdentity } from "./layout/admin-panel";

const companyTabClass = "min-h-11 rounded-none border-b-2 border-transparent px-1.5 transition-colors focus-visible:ring-inset data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none motion-reduce:transition-none sm:px-3";

export function AdminCompanyScreen({ user, companyId, editing }: {
  user: AdminIdentity; companyId: string; editing: boolean;
}) {
  const suffix = companyListParams(companiesQueryFrom(useSearchParams()));
  const detailPath = companiesPath + "/" + companyId;
  const detailHref = detailPath + suffix;
  const listHref = companiesPath + suffix;
  const refresh = useQueryClient();
  const { can } = useAdminAccess();
  const result = useQuery({
    queryKey: ["admin-company", user.id, companyId],
    queryFn: ({ signal }) => adminCompanies.detail(companyId, signal),
    staleTime: 10_000, retry: retryAdminRead, refetchInterval: 30_000,
  });
  const company = result.data;
  const missing = result.error instanceof ApiError && result.error.status === 404;

  function refreshCompany() {
    refreshAdminCompanyData(refresh, user.id);
  }

  return (
    <AdminPanel user={user}>
      <Button asChild variant="ghost" className="-ml-2 h-11 w-fit px-2 text-muted-foreground">
        <Link href={editing ? detailHref : listHref} prefetch={false}>
          <ArrowLeft aria-hidden="true" />{editing ? "Detalhes da empresa" : "Empresas"}
        </Link>
      </Button>
      <ToastNotice message={result.isError && !missing ? result.error.message : null} />
      {result.isPending && <p role="status" className="sr-only">Carregando empresa</p>}
      <SkeletonReveal flow revealed={!result.isPending} skeleton={<CompanyDetailSkeleton />}>
        {company ? editing ? (
          <div className="grid min-w-0 gap-5">
            <header className="grid min-w-0 gap-1">
              <h1 className="text-balance text-2xl font-semibold sm:text-3xl">Editar cadastro</h1>
              <p className="wrap-anywhere text-pretty text-sm text-muted-foreground">{company.tradeName ?? company.legalName} · {company.cnpj ? formatCNPJ(company.cnpj) : "Pessoa física"}</p>
            </header>
            {company.canManage && can("admin.companies.edit") && !company.owner.operationalClosedAt
              ? <AdminCompanyEdit company={company} detailHref={detailHref} onChange={refreshCompany} /> : (
              <Card className="grid justify-items-start gap-3 p-5">
                <p className="text-pretty text-sm text-muted-foreground">A edição está indisponível.</p>
                <Button asChild variant="outline" className="h-11"><Link href={detailHref}>Consultar cadastro</Link></Button>
              </Card>
            )}
          </div>
        ) : (
          <CompanyDetails company={company} adminId={user.id} editHref={detailPath + "/editar" + suffix} onChange={refreshCompany} />
        ) : missing ? (
          <Card className="grid min-h-48 content-center justify-items-center gap-4 p-6 text-center">
            <h1 className="text-balance text-lg font-semibold">Empresa não encontrada</h1>
            <Button asChild variant="outline" className="h-11"><Link href={listHref}>Voltar às empresas</Link></Button>
          </Card>
        ) : result.isError && <CompanyReadError title="Cadastro indisponível" retry={() => void result.refetch()} />}
      </SkeletonReveal>
    </AdminPanel>
  );
}

function CompanyDetailSkeleton() {
  return (
    <div className="grid min-w-0 gap-5">
      <div className="grid gap-2"><Skeleton className="h-8 w-48 animate-none" /><Skeleton className="h-4 w-36 animate-none" /></div>
      <div className="grid gap-5 xl:grid-cols-2"><CompanyRowsSkeleton count={2} /><CompanyRowsSkeleton count={2} /></div>
      <CompanyRowsSkeleton count={2} />
    </div>
  );
}

function CompanyDetails({ company, adminId, editHref, onChange }: {
  company: CompanyDetail; adminId: string; editHref: string; onChange: () => void;
}) {
  const development = useDevelopmentFeatures();
  const router = useRouter();
  const params = useSearchParams();
  const { can } = useAdminAccess();
  const [accessDialog, setAccessDialog] = useState<{
    reopenVersion?: number; passwordReset?: { version: number; email: string };
    temporaryPasswordVersion?: number; validationPasswordVersion?: number;
  }>();
  const [termination, setTermination] = useState<"close" | "delete">();
  const deleted = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reopenVersion = company.reopenVersion;
  const canEdit = company.canManage && can("admin.companies.edit") && !company.owner.operationalClosedAt;
  const canAudit = can("admin.audit.read");
  const changeAccess = company.canManage && can("admin.companies.access") && !company.owner.operationalClosedAt &&
    (company.owner.status === "ACTIVE" || company.owner.status === "SUSPENDED");
  const passwordResetVersion = can("admin.companies.passwordreset") ? company.passwordResetVersion : null;
  const temporaryPasswordVersion = can("admin.companies.temporarypassword") ? company.temporaryPasswordVersion : null;
  const validationPasswordVersion = can("admin.companies.temporarypassword") ? company.validationPasswordVersion : null;
  const hasContact = company.contactName || company.contactRole || company.contactEmail || company.contactPhone;
  const openingHref = openingsPath + "/" + company.ownerId;
  const canSetPricing = !company.owner.operationalClosedAt && can("admin.pricing.company");
  const canSetPayerPolicy = !company.owner.operationalClosedAt && can("admin.companies.pixpolicy");
  const canSetSplit = !company.owner.operationalClosedAt && can("admin.companies.split");
  const hasOperations = development || canSetPayerPolicy || canSetSplit;
  const hasPasswordRecovery = passwordResetVersion != null || temporaryPasswordVersion != null || validationPasswordVersion != null;
  const hasAccessControls = changeAccess || company.terminationVersion != null || hasPasswordRecovery;
  const tabs = [
    { value: "cadastro", label: "Cadastro", visible: true },
    { value: "taxas-e-limites", label: "Taxas e limites", visible: true },
    { value: "operacao", label: "Operação", visible: hasOperations },
    { value: "acesso", label: "Acesso", visible: hasAccessControls },
    { value: "auditoria", label: "Auditoria", visible: canAudit },
  ].filter(tab => tab.visible);
  const activeTab = tabs.find(tab => tab.value === params.get("aba"))?.value ?? "cadastro";

  function changeTab(value: string) {
    const next = new URLSearchParams(params.toString());
    next.set("aba", value);
    window.history.pushState(null, "", "?" + next.toString());
  }

  return (
    <div className="grid min-w-0 gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid min-w-0 gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 ref={heading} tabIndex={-1} className="min-w-0 wrap-anywhere text-balance text-2xl font-semibold outline-none sm:text-3xl">
              {company.tradeName ?? company.legalName}
            </h1>
            <CompanyAccessBadge status={company.owner.status} />
          </div>
          <p className="text-sm tabular-nums text-muted-foreground">{company.cnpj ? formatCNPJ(company.cnpj) : "Pessoa física"}</p>
        </div>
        {(canEdit || company.canSupport) && (
          <div className="flex flex-wrap gap-2">
            {company.canSupport && <CompanySupportAction companyId={company.id} companyName={company.tradeName ?? company.legalName} />}
            {canEdit && <Button asChild className="h-11">
              <Link href={editHref} prefetch={false}><Pencil aria-hidden="true" />Editar cadastro</Link>
            </Button>}
          </div>
        )}
      </header>

      <Tabs value={activeTab} onValueChange={changeTab} className="min-w-0">
        <div className="border-b border-border">
          <TabsList aria-label="Detalhes da empresa" className="flex h-auto w-fit max-w-full flex-wrap justify-start gap-x-1 rounded-none bg-transparent p-0 sm:gap-x-2">
            {tabs.map(({ value, label }) => <TabsTrigger key={value} value={value} className={companyTabClass}>{label}</TabsTrigger>)}
          </TabsList>
        </div>
        <TabsContent value="cadastro" className="mt-5">
          <div className="grid min-w-0 items-start gap-5 xl:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader className="p-5 pb-4"><h2 className="text-balance text-lg font-semibold">Dados da empresa</h2></CardHeader>
              <CardContent className="px-5 pb-5">
                <dl className="grid min-w-0 gap-4 sm:grid-cols-2">
                  <CompanyField label="Razão social">{company.legalName}</CompanyField>
                  <CompanyField label="Criada em"><span className="tabular-nums">{formatDateTime(company.createdAt, "date-only")}</span></CompanyField>
                  <CompanyField label="Segmento">{company.segment ? companySegments[company.segment] : "Não informado"}</CompanyField>
                  <CompanyField label="Porte">{company.companySize ? companySizes[company.companySize] : "Não informado"}</CompanyField>
                  {company.website && <CompanyField label="Site">
                    <a href={company.website} target="_blank" rel="noreferrer" className="inline-flex min-h-11 min-w-0 items-center gap-1.5 text-primary hover:underline">
                      <span className="min-w-0 wrap-anywhere">{new URL(company.website).hostname}</span><ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </CompanyField>}
                </dl>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 p-5 pb-4">
                <h2 className="text-balance text-lg font-semibold">Titular</h2>
                <Button asChild variant="ghost" className="-mr-2 h-11 px-2">
                  <Link href={openingHref} prefetch={false}>Ver abertura <ArrowUpRight aria-hidden="true" /></Link>
                </Button>
              </CardHeader>
              <CardContent className="px-5 pb-5">
                <dl className="grid min-w-0 gap-4 sm:grid-cols-2">
                  <CompanyField label="Nome">{company.owner.fullName}</CompanyField>
                  <CompanyField label="Acesso ao Slopay"><CompanyAccessBadge status={company.owner.status} /></CompanyField>
                  <CompanyField label="E-mail">{company.owner.email}</CompanyField>
                  <CompanyField label="Telefone">{formatBrazilianInput("PHONE", company.owner.phone) || "Não informado"}</CompanyField>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                  <Badge variant={company.owner.isEmailVerified ? "success" : "warning"}>
                    {company.owner.isEmailVerified ? "E-mail verificado" : "E-mail pendente"}
                  </Badge>
                  <Badge variant={company.owner.twoFactorEnabled ? "success" : "warning"}>
                    {company.owner.twoFactorEnabled ? "Autenticador cadastrado" : "Autenticador pendente"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
            {hasContact && (
              <Card className="min-w-0 xl:col-span-2">
                <CardHeader className="p-5 pb-4"><h2 className="text-balance text-lg font-semibold">Contato comercial</h2></CardHeader>
                <CardContent className="px-5 pb-5">
                  <dl className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <CompanyField label="Nome">{company.contactName ?? "Não informado"}</CompanyField>
                    <CompanyField label="Cargo">{company.contactRole ?? "Não informado"}</CompanyField>
                    <CompanyField label="E-mail">{company.contactEmail ?? "Não informado"}</CompanyField>
                    <CompanyField label="Telefone">{formatBrazilianInput("PHONE", company.contactPhone ?? "") || "Não informado"}</CompanyField>
                  </dl>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
        <TabsContent value="taxas-e-limites" forceMount hidden={activeTab !== "taxas-e-limites"} className="mt-5 space-y-5">
          <AdminCompanyWithdrawalLimits adminId={adminId} companyId={company.id} ownerId={company.ownerId}
            canEdit={can("admin.companies.withdrawallimits") && !company.owner.operationalClosedAt} />
          {canSetPricing && <AdminPixPricingCard adminId={adminId} companyId={company.id} />}
        </TabsContent>
        {hasOperations && <TabsContent value="operacao" className="mt-5 space-y-5">
          {canSetPayerPolicy && <AdminPixPayerPolicyCard adminId={adminId} companyId={company.id} />}
          {canSetSplit && <AdminPixSplitSettings adminId={adminId} companyId={company.id} development={development} />}
          {development && <>
            <CompanyConnection company={company} openingHref={openingHref} />
            <CompanyOperations adminId={adminId} companyId={company.id} />
          </>}
        </TabsContent>}
        {canAudit && <TabsContent value="auditoria" className="mt-5">
          <CompanyAudit adminId={adminId} companyId={company.id} />
        </TabsContent>}
        {hasAccessControls && <TabsContent value="acesso" className="mt-5 space-y-5">
          {changeAccess && <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div className="space-y-1">
              <h2 className="text-balance text-lg font-semibold">Acesso do titular</h2>
              <CompanyAccessBadge status={company.owner.status} />
            </div>
            <Button type="button" ref={trigger} variant="outline" className="h-11" onClick={() => setAccessDialog({})}>
              <ShieldCheck aria-hidden="true" />{company.owner.status === "ACTIVE" ? "Suspender acesso" : "Reativar acesso"}
            </Button>
          </Card>}
          {hasPasswordRecovery && <Card className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 p-5">
            <div className="min-w-0 space-y-1">
              <h2 className="text-balance text-lg font-semibold">Recuperação de senha</h2>
              <p className="text-pretty text-sm text-muted-foreground">
                {validationPasswordVersion != null ? "Ajude o titular a retomar a validação do cadastro."
                  : temporaryPasswordVersion != null ? "Ajude o titular a recuperar o acesso à conta."
                    : "Envie um link de redefinição ao e-mail verificado do titular."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {validationPasswordVersion != null && <Button type="button" variant="outline" className="h-11" onClick={event => {
                trigger.current = event.currentTarget;
                setAccessDialog({ validationPasswordVersion });
              }}><KeyRound aria-hidden="true" />Definir senha de acesso</Button>}
              {temporaryPasswordVersion != null && <Button type="button" variant="outline" className="h-11" onClick={event => {
                trigger.current = event.currentTarget;
                setAccessDialog({ temporaryPasswordVersion });
              }}><KeyRound aria-hidden="true" />Definir senha temporária</Button>}
              {passwordResetVersion != null && <Button type="button" variant="outline" className="h-11" onClick={event => {
                trigger.current = event.currentTarget;
                setAccessDialog({ passwordReset: { version: passwordResetVersion, email: company.owner.email } });
              }}>Enviar link por e-mail</Button>}
            </div>
          </Card>}
          {company.terminationVersion != null && <Card className="grid min-w-0 gap-3 p-5">
            <h2 className="text-balance text-lg font-semibold">Encerramento da empresa</h2>
            <p className="text-pretty text-sm text-muted-foreground">
              {company.owner.operationalClosedAt
                ? "A empresa está encerrada. A reativação preserva os dados e o histórico."
                : "O encerramento bloqueia novas operações. A exclusão exige um cadastro sem vínculos ou movimentações."}
            </p>
            <div className="flex flex-wrap gap-2">
              {!company.owner.operationalClosedAt && <Button type="button" variant="outline" className="h-11" onClick={event => {
                trigger.current = event.currentTarget;
                setTermination("close");
              }}>Encerrar empresa</Button>}
              {reopenVersion != null && <Button type="button" className="h-11" onClick={event => {
                trigger.current = event.currentTarget;
                setAccessDialog({ reopenVersion });
              }}><ShieldCheck aria-hidden="true" />Reativar empresa</Button>}
              <Button type="button" variant="ghost" className="h-11 text-destructive" onClick={event => {
                trigger.current = event.currentTarget;
                setTermination("delete");
              }}>Excluir empresa</Button>
            </div>
          </Card>}
        </TabsContent>}
      </Tabs>
      {termination && company.terminationVersion != null && <AdminClientUserDeleteDialog
        target={{ id: company.id, name: company.tradeName ?? company.legalName, email: company.owner.email, version: company.terminationVersion, operation: termination, company: true }}
        onChanged={onChange} onDeleted={() => { if (termination === "delete") deleted.current = true; }}
        onClose={() => {
          setTermination(undefined);
          onChange();
          if (deleted.current) router.replace(companiesPath);
          else (trigger.current?.isConnected ? trigger.current : heading.current)?.focus();
        }} />}
      {accessDialog && <CompanyAccessDialog company={company} {...accessDialog} onChange={onChange}
        onClose={() => setAccessDialog(undefined)}
        restoreFocus={() => (trigger.current?.isConnected ? trigger.current : heading.current)?.focus()} />}
    </div>
  );
}

function CompanyConnection({ company, openingHref }: { company: CompanyDetail; openingHref: string }) {
  const connection = company.integration;
  return (
    <Card className="min-w-0">
      <CardHeader className="gap-2 p-5 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-balance text-lg font-semibold">Conta Sandbox</h2>
          <Badge variant={connection ? "info" : "secondary"}>{connection ? "Vinculada" : "Sem vínculo"}</Badge>
        </div>
      </CardHeader>
      <CardContent className="px-5 pb-5">
        {connection ? (
          <div className="grid justify-items-start gap-4">
            <dl className="grid w-full min-w-0 gap-4 sm:grid-cols-3">
              <CompanyField label="Vinculada em"><span className="tabular-nums">{formatDateTime(connection.linkedAt, "medium")}</span></CompanyField>
              <CompanyField label="Credencial verificada em"><span className="tabular-nums">{formatDateTime(connection.verifiedAt, "medium")}</span></CompanyField>
              <CompanyField label="Saques via API">{connection.withdrawalsEnabled ? "Habilitados" : "Desabilitados"}</CompanyField>
            </dl>
            {connection.id && <Button asChild variant="outline" className="h-11">
              <Link href={operationalAccountsPath + "/" + connection.id} prefetch={false}>Ver conta operacional <ArrowUpRight aria-hidden="true" /></Link>
            </Button>}
          </div>
        ) : (
          <div className="grid justify-items-start gap-3">
            <p className="text-pretty text-sm text-muted-foreground">Acompanhe o vínculo na abertura de contas.</p>
            <Button asChild variant="outline" className="h-11"><Link href={openingHref}>Abrir cadastro do titular</Link></Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
