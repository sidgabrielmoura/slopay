import { BriefcaseBusiness, ChevronRight, UserRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CurrencyInput } from "@/components/ui/currency-input";
import { GlideSelect, type GlideOption } from "@/components/ui/glide-select";
import { companySegments, companySizes } from "@/features/account/company-profile";
import { AuthField } from "@/features/auth/components/auth-form-controls";
import { formatBrazilianInput, formatCPF, formatCNPJ } from "@/lib/validators";
import {
  accountTypeLabels, companyTypes, formatOpeningDate, formatOpeningIncome, formatPostalCode, incomeBandOptions,
  maxDeclaredIncome, openingCompanySections, openingIncomeBand, stateOptions, type OpeningApplication, type OpeningDraft, type OpeningFieldIssue,
} from "../account-opening-application";
import type { ApplyOpeningLookup } from "../account-opening-lookups";
import { OpeningCnpjField, OpeningPostalCodeField } from "./opening-lookup-fields";

type FieldProps = {
  draft: OpeningDraft;
  issue?: OpeningFieldIssue;
  update: <K extends keyof OpeningDraft>(field: K, value: OpeningDraft[K]) => void;
};
type LookupFieldProps = FieldProps & { lookupEnabled: boolean; onLookup: ApplyOpeningLookup };

const segmentOptions = Object.entries(companySegments).map(([value, label]) => ({ value, label }));
const sizeOptions = Object.entries(companySizes).map(([value, label]) => ({ value, label }));
const relationships = [
  "Titular do MEI", "Proprietário", "Sócio", "Sócio-administrador", "Administrador",
  "Representante legal", "Procurador", "Colaborador autorizado",
];
const contactRoles = [
  "Proprietário", "Sócio", "Sócio-administrador", "Administrador", "Presidente", "Diretor",
  "Gerente", "Coordenador", "Supervisor", "Analista", "Assistente", "Responsável financeiro",
  "Responsável comercial", "Atendimento",
];
const businessActivities = [
  "Comércio varejista", "Comércio atacadista", "Tecnologia e software", "Serviços profissionais",
  "Indústria", "Alimentação e hospedagem", "Educação", "Saúde e bem-estar", "Construção civil",
  "Atividades imobiliárias", "Transporte e logística", "Agricultura e pecuária", "Serviços financeiros",
  "Artes, cultura e entretenimento",
];
const otherChoice = "__other";

function fieldError(issue: OpeningFieldIssue | undefined, field: keyof OpeningDraft) {
  return issue?.field === field ? issue.message : undefined;
}

export function AccountTypeChoices({ current, pending, onChoose }: {
  current?: OpeningDraft["accountType"];
  pending: boolean;
  onChoose: (type: OpeningDraft["accountType"]) => void;
}) {
  const choices = [
    { type: "PF", details: "Abra a conta em seu nome, usando seu CPF.", Icon: UserRound },
    { type: "PJ", details: "Abra a conta em nome de um negócio com CNPJ.", Icon: BriefcaseBusiness },
  ] as const;
  return (
    <div className="grid gap-2.5">
      {choices.map(({ type, details, Icon }) => (
        <Button key={type} type="button" variant="outline" disabled={pending} onClick={() => onChoose(type)}
          className="h-auto min-h-18 w-full justify-start gap-3.5 whitespace-normal rounded-xl bg-card px-3.5 py-3.5 text-left hover:border-primary/60 hover:bg-secondary/60 data-[selected=true]:border-primary/50 sm:px-4"
          data-selected={current === type}>
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
            <Icon size={19} aria-hidden="true" />
          </span>
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="text-sm font-semibold">{accountTypeLabels[type]}</span>
            <span className="text-xs leading-relaxed font-normal text-muted-foreground">{details}</span>
          </span>
          <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-muted-foreground" />
        </Button>
      ))}
    </div>
  );
}

function OpeningSelect({ field, label, options, value, error, onChange, menuWidth = 224 }: {
  field: string; label: string; options: GlideOption[]; value?: string; error?: string; onChange: (value: string) => void;
  menuWidth?: number;
}) {
  const errorId = error ? field + "-error" : undefined;
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={field} className="block text-sm font-medium">{label}</label>
      <GlideSelect id={field} name={field} options={options} value={value ?? ""} size="lg"
        menuWidth={menuWidth} required aria-invalid={Boolean(error) || undefined} aria-describedby={errorId} className="w-full"
        onChange={onChange} />
      {error && <p id={errorId} role="alert" className="text-pretty text-xs text-destructive">{error}</p>}
    </div>
  );
}

function OpeningTextChoice({ field, label, options, value, error, maxLength, otherLabel = "Outro", onChange }: {
  field: string; label: string; options: string[]; value?: string; error?: string;
  maxLength: number; otherLabel?: string; onChange: (value: string) => void;
}) {
  const [custom, setCustom] = useState(false);
  const choices = [...(value && !custom && !options.includes(value) ? [value] : []), ...options]
    .map((option) => ({ value: option, label: option }));
  choices.push({ value: otherChoice, label: otherLabel });
  return (
    <div className="grid min-w-0 gap-2">
      <OpeningSelect field={field} label={label} options={choices} value={custom ? otherChoice : value}
        error={custom ? undefined : error} menuWidth={320} onChange={(selected) => {
          const other = selected === otherChoice;
          setCustom(other);
          onChange(other ? "" : selected);
        }} />
      {custom && <AuthField id={field + "-other"} label={field === "activity" ? "Informe a atividade" :
        field === "contactRole" ? "Informe o cargo" : "Informe seu vínculo"} maxLength={maxLength} required
        value={value ?? ""} error={error} inlineError onChange={(event) => onChange(event.currentTarget.value)} />}
    </div>
  );
}

export function AccountIdentityFields({ owner, draft, issue, update, lookupEnabled, onLookup }:
  LookupFieldProps & { owner: OpeningApplication["owner"] }) {
  return (
    <div className="grid gap-4">
      <dl className="grid min-w-0 gap-x-4 gap-y-2.5 rounded-xl border border-border bg-card p-3.5 text-sm sm:grid-cols-2 sm:p-4">
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Titular</dt>
          <dd className="mt-0.5 wrap-anywhere font-medium">{owner.name}</dd>
        </div>
        {owner.cpf && <div><dt className="text-xs text-muted-foreground">CPF</dt>
          <dd className="mt-0.5 font-medium tabular-nums">{formatCPF(owner.cpf)}</dd></div>}
        <div className="min-w-0 sm:col-span-2">
          <dt className="text-xs text-muted-foreground">E-mail do cadastro</dt>
          <dd className="mt-0.5 wrap-anywhere font-medium">{owner.email}</dd>
        </div>
      </dl>
      <AuthField id="whatsapp" label="WhatsApp com DDD" mask="PHONE" autoComplete="tel"
        placeholder="(11) 99999-9999" error={fieldError(issue, "whatsapp")} inlineError value={draft.whatsapp ?? ""} required
        onChange={(event) => update("whatsapp", event.currentTarget.value)} />
      {draft.accountType === "PF" ? (
        <AuthField id="birthDate" label="Data de nascimento" type="date" autoComplete="bday" required
          error={fieldError(issue, "birthDate")} inlineError value={draft.birthDate ?? ""}
          onChange={(event) => update("birthDate", event.currentTarget.value)} />
      ) : (
        <section className="grid min-w-0 gap-4 border-t border-border pt-4" aria-labelledby="opening-company-title">
          <h2 id="opening-company-title" className="text-balance text-sm font-semibold">Dados da empresa</h2>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)]">
            <OpeningCnpjField error={fieldError(issue, "cnpj")} value={draft.cnpj ?? ""}
              enabled={lookupEnabled} onLookup={onLookup} onChange={(value) => update("cnpj", value)} />
            <OpeningSelect field="companyType" label="Tipo de empresa" options={[...companyTypes]} value={draft.companyType}
              error={fieldError(issue, "companyType")} onChange={(value) => update("companyType", value as OpeningDraft["companyType"])} />
          </div>
          <AuthField id="legalName" label="Razão social" autoComplete="organization" maxLength={150}
            error={fieldError(issue, "legalName")} inlineError value={draft.legalName ?? ""} required
            onChange={(event) => update("legalName", event.currentTarget.value)} />
          <div className="grid gap-1">
            <AuthField id="tradeName" label="Nome fantasia" maxLength={150}
              error={fieldError(issue, "tradeName")} inlineError value={draft.tradeName ?? ""}
              required={draft.tradeName !== null} disabled={draft.tradeName === null}
              onChange={(event) => update("tradeName", event.currentTarget.value)} />
            <label htmlFor="opening-no-trade-name" className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm">
              <Checkbox id="opening-no-trade-name" checked={draft.tradeName === null}
                onChange={(event) => update("tradeName", event.currentTarget.checked ? null : "")} />
              Não possui nome fantasia
            </label>
          </div>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <OpeningSelect field="segment" label="Segmento" options={segmentOptions} value={draft.segment}
              error={fieldError(issue, "segment")} onChange={(value) => update("segment", value as OpeningDraft["segment"])} />
            <OpeningSelect field="companySize" label="Porte" options={sizeOptions} value={draft.companySize}
              error={fieldError(issue, "companySize")} onChange={(value) => update("companySize", value as OpeningDraft["companySize"])} />
          </div>
          <div className="grid gap-1">
            <AuthField id="website" label="Site" type="url" autoComplete="url" placeholder="https://empresa.com.br" maxLength={250}
              error={fieldError(issue, "website")} inlineError value={draft.website ?? ""}
              required={draft.website !== null} disabled={draft.website === null}
              onChange={(event) => update("website", event.currentTarget.value)} />
            <label htmlFor="opening-no-website" className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm">
              <Checkbox id="opening-no-website" checked={draft.website === null}
                onChange={(event) => update("website", event.currentTarget.checked ? null : "")} />
              Não possui site
            </label>
          </div>
          <OpeningTextChoice field="representativeRole" label="Seu vínculo com a empresa" options={relationships}
            maxLength={80} error={fieldError(issue, "representativeRole")} value={draft.representativeRole}
            onChange={(value) => update("representativeRole", value)} />
        </section>
      )}
      {draft.accountType === "PJ" && <CommercialContactFields owner={owner} draft={draft} issue={issue} update={update} />}
    </div>
  );
}

function CommercialContactFields({ owner, draft, issue, update }: FieldProps & { owner: OpeningApplication["owner"] }) {
  function useOwnerDetails() {
    update("contactName", owner.name);
    update("contactRole", draft.representativeRole ?? "");
    update("contactEmail", owner.email);
    update("contactPhone", draft.whatsapp || owner.phone || "");
  }

  return (
    <section className="grid min-w-0 gap-3 border-t border-border pt-4" aria-labelledby="opening-contact-title">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id="opening-contact-title" className="text-balance text-sm font-semibold">Contato comercial</h2>
        <Button type="button" variant="ghost" size="sm" className="min-h-11 px-2 text-primary" onClick={useOwnerDetails}>
          Usar dados do titular
        </Button>
      </div>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <AuthField id="contactName" label="Nome do contato" autoComplete="section-commercial name" maxLength={150}
          error={fieldError(issue, "contactName")} inlineError value={draft.contactName ?? ""} required
          onChange={(event) => update("contactName", event.currentTarget.value)} />
        <OpeningTextChoice field="contactRole" label="Cargo" options={contactRoles} maxLength={100}
          error={fieldError(issue, "contactRole")} value={draft.contactRole}
          onChange={(value) => update("contactRole", value)} />
        <AuthField id="contactEmail" label="E-mail comercial" type="email" autoComplete="section-commercial email" maxLength={254}
          error={fieldError(issue, "contactEmail")} inlineError value={draft.contactEmail ?? ""} required
          onChange={(event) => update("contactEmail", event.currentTarget.value)} />
        <AuthField id="contactPhone" label="Telefone comercial" mask="PHONE" autoComplete="section-commercial tel"
          error={fieldError(issue, "contactPhone")} inlineError value={draft.contactPhone ?? ""} required
          onChange={(event) => update("contactPhone", event.currentTarget.value)} />
      </div>
    </section>
  );
}

export function AccountAddressFields({ draft, issue, update, lookupEnabled, onLookup }: LookupFieldProps) {
  const incomeError = fieldError(issue, "incomeInCents");
  return (
    <div className="grid gap-3.5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,0.75fr)_minmax(0,1.35fr)]">
        <OpeningPostalCodeField value={draft.postalCode ?? ""} error={fieldError(issue, "postalCode")}
          enabled={lookupEnabled} onLookup={onLookup} onChange={(value) => update("postalCode", value)} />
        <AuthField id="address" label="Rua ou avenida" autoComplete="address-line1" maxLength={120}
          value={draft.address ?? ""} required error={fieldError(issue, "address")} inlineError
          onChange={(event) => update("address", event.currentTarget.value)} />
      </div>
      <div className="grid grid-cols-[minmax(0,0.75fr)_minmax(0,1.35fr)] gap-3">
        <AuthField id="addressNumber" label="Número" maxLength={18} value={draft.addressNumber ?? ""}
          required error={fieldError(issue, "addressNumber")} inlineError
          onChange={(event) => update("addressNumber", event.currentTarget.value)} />
        <AuthField id="complement" label="Complemento (opcional)" autoComplete="address-line2" maxLength={80}
          value={draft.complement ?? ""} onChange={(event) => update("complement", event.currentTarget.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_6rem]">
        <AuthField id="province" label="Bairro" autoComplete="address-level3" maxLength={80} value={draft.province ?? ""}
          error={fieldError(issue, "province")} inlineError required onChange={(event) => update("province", event.currentTarget.value)} />
        <AuthField id="city" label="Cidade" autoComplete="address-level2" maxLength={80} value={draft.city ?? ""}
          error={fieldError(issue, "city")} inlineError required onChange={(event) => update("city", event.currentTarget.value)} />
        <OpeningSelect field="state" label="UF" options={stateOptions} value={draft.state} error={fieldError(issue, "state")}
          onChange={(value) => update("state", value as OpeningDraft["state"])} />
      </div>
      {draft.accountType === "PJ" ? <>
        <OpeningTextChoice field="activity" label="Atividade principal" options={businessActivities} otherLabel="Outra"
          maxLength={250} value={draft.activity} error={fieldError(issue, "activity")} onChange={(value) => update("activity", value)} />
        <OpeningSelect field="incomeBand" label="Faturamento mensal estimado" options={[...incomeBandOptions]}
          value={openingIncomeBand(draft)} error={fieldError(issue, "incomeBand")} menuWidth={320}
          onChange={(value) => update("incomeBand", value as OpeningDraft["incomeBand"])} />
      </> : <>
        <AuthField id="activity" label="Profissão ou atividade" maxLength={100} value={draft.activity ?? ""}
          error={fieldError(issue, "activity")} inlineError required onChange={(event) => update("activity", event.currentTarget.value)} />
        <div className="min-w-0 space-y-1.5">
          <label htmlFor="incomeInCents" className="block text-sm font-medium">Renda mensal estimada</label>
          <CurrencyInput id="incomeInCents" valueInCents={draft.incomeInCents} maxInCents={maxDeclaredIncome} required
            aria-invalid={Boolean(incomeError) || undefined} aria-describedby={incomeError ? "opening-income-error" : undefined}
            className="text-base aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive"
            onValueChange={(cents) => update("incomeInCents", cents)}
            onBlur={() => { if (draft.incomeInCents === undefined) update("incomeInCents", 0); }} />
          {incomeError && <p role="alert" id="opening-income-error" className="text-pretty text-xs text-destructive">{incomeError}</p>}
        </div>
      </>}
    </div>
  );
}

function ReviewSection({ title, rows, onEdit }: {
  title: string; rows: Array<{ label: string; value: string }>; onEdit: () => void;
}) {
  return (
    <section className="grid gap-2.5 border-b border-border pb-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-balance text-sm font-semibold">{title}</h2>
        <Button type="button" variant="ghost" size="sm" className="min-h-11 text-primary" onClick={onEdit}
          aria-label={`Editar ${title.toLowerCase()}`}>Editar</Button>
      </div>
      <dl className="grid gap-2.5 text-sm sm:grid-cols-2">
        {rows.map(({ label, value }) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function AccountReview({ owner, draft, confirmed, onConfirm, onEdit }: {
  owner: OpeningApplication["owner"]; draft: OpeningDraft; confirmed: boolean;
  onConfirm: (value: boolean) => void; onEdit: (step: number) => void;
}) {
  return (
    <div className="grid gap-3">
      <ReviewSection title="Identificação" onEdit={() => onEdit(2)} rows={[
        { label: "Tipo de conta", value: accountTypeLabels[draft.accountType] },
        { label: "Titular", value: owner.name },
        ...(owner.cpf ? [{ label: "CPF", value: formatCPF(owner.cpf) }] : []),
        { label: "E-mail", value: owner.email },
        { label: "WhatsApp", value: formatBrazilianInput("PHONE", draft.whatsapp ?? "") ?? "" },
        ...(draft.accountType === "PJ" ? [
          { label: "CNPJ", value: formatCNPJ(draft.cnpj ?? "") },
          { label: "Tipo de empresa", value: companyTypes.find(({ value }) => value === draft.companyType)?.label ?? "" },
          { label: "Vínculo com a empresa", value: draft.representativeRole ?? "" },
        ] : [
          { label: "Nascimento", value: draft.birthDate ? formatOpeningDate(draft.birthDate) : "" },
        ]),
      ]} />
      {draft.accountType === "PJ" && openingCompanySections(draft).map(({ title, rows }) => (
        <ReviewSection key={title} title={title} rows={rows} onEdit={() => onEdit(2)} />
      ))}
      <ReviewSection title="Endereço e atividade" onEdit={() => onEdit(3)} rows={[
        { label: "Endereço", value: [draft.address, draft.addressNumber, draft.complement, draft.province].filter(Boolean).join(", ") },
        { label: "Cidade e CEP", value: `${draft.city} / ${draft.state} · ${formatPostalCode(draft.postalCode ?? "")}` },
        { label: "Atividade", value: draft.activity ?? "" },
        { label: draft.accountType === "PJ" ? "Faturamento mensal" : "Renda mensal", value: formatOpeningIncome(draft) },
      ]} />
      <label className="flex cursor-pointer items-start gap-2.5 py-2 text-sm leading-6" htmlFor="opening-confirmed">
        <Checkbox id="opening-confirmed" checked={confirmed} required className="mt-0.5"
          onChange={(event) => onConfirm(event.currentTarget.checked)} />
        Confirmo que os dados informados estão corretos.
      </label>
    </div>
  );
}
