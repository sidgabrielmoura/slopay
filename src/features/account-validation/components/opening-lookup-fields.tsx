"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCombobox } from "downshift";
import { Input } from "@/components/ui/input";
import { AuthField } from "@/features/auth/components/auth-form-controls";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { isValidCNPJ } from "@/lib/validators";
import { formatPostalCode } from "../account-opening-application";
import { openingLookupKey, openingLookups, type ApplyOpeningLookup } from "../account-opening-lookups";

type LookupFieldProps = {
  value: string;
  error?: string;
  enabled: boolean;
  onChange: (value: string) => void;
  onLookup: ApplyOpeningLookup;
};

const queryOptions = { staleTime: 300_000, retry: false, refetchOnWindowFocus: false } as const;
const noSuggestions: string[] = [];

function useDebouncedValue(value: string) {
  const [ready, setReady] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(value), 250);
    return () => window.clearTimeout(timer);
  }, [value]);
  return ready;
}

export function OpeningCnpjField({ value, error, enabled, onChange, onLookup }: LookupFieldProps) {
  const cnpj = openingLookupKey("cnpj", value);
  const debounced = useDebouncedValue(cnpj);
  const { data, isFetching, error: lookupError } = useQuery({
    ...queryOptions,
    queryKey: ["account-opening", "company-lookup", cnpj],
    queryFn: ({ signal }) => openingLookups.company(cnpj, signal),
    enabled: enabled && cnpj === debounced && isValidCNPJ(cnpj),
  });

  useEffect(() => {
    if (enabled && data) onLookup("cnpj", cnpj, data);
  }, [cnpj, data, enabled, onLookup]);

  let status = "";
  if (isFetching) status = "Consultando dados da empresa…";
  else if (lookupError instanceof ApiError && lookupError.status === 404) status = "CNPJ não encontrado. Preencha os dados da empresa.";
  else if (lookupError) status = "Consulta indisponível. Preencha os dados da empresa.";
  else if (data) status = "Dados do CNPJ encontrados. Confira o preenchimento.";
  return (
    <div className="min-w-0 space-y-1.5">
      <AuthField id="cnpj" label="CNPJ" mask="CNPJ" placeholder="00.000.000/0000-00"
        error={error} inlineError value={value} required aria-describedby={status ? "cnpj-lookup-status" : undefined}
        onChange={(event) => onChange(event.currentTarget.value)} />
      <p id="cnpj-lookup-status" role="status" className={status ? "text-pretty text-xs text-muted-foreground" : "sr-only"}>{status}</p>
    </div>
  );
}

export function OpeningPostalCodeField({ value, error, enabled, onChange, onLookup }: LookupFieldProps) {
  const code = openingLookupKey("postalCode", value);
  const debounced = useDebouncedValue(code);
  const complete = code.length === 8;
  const { data, isFetching, isError } = useQuery({
    ...queryOptions,
    queryKey: ["account-opening", "postal-lookup", code],
    queryFn: ({ signal }) => openingLookups.address(code, signal),
    enabled: enabled && code === debounced && code.length >= 5,
  });
  const address = data?.address;
  useEffect(() => {
    if (enabled && complete && address) onLookup("postalCode", code, address);
  }, [address, code, complete, enabled, onLookup]);

  const suggestions = enabled && !complete ? data?.suggestions ?? noSuggestions : noSuggestions;
  const { isOpen, highlightedIndex, getInputProps, getLabelProps, getMenuProps, getItemProps } = useCombobox({
    id: "opening-postal-code",
    inputId: "postalCode",
    items: suggestions,
    inputValue: formatPostalCode(value),
    selectedItem: null,
    itemToString: (item) => item ? formatPostalCode(item) : "",
    onSelectedItemChange: ({ selectedItem }) => {
      if (selectedItem) onChange(formatPostalCode(selectedItem));
    },
  });
  const showSuggestions = isOpen && suggestions.length > 0;
  const status = complete && isFetching ? "Buscando endereço…" : complete && isError
    ? "Endereço indisponível na consulta. Preencha os dados abaixo."
    : address ? "Endereço localizado. Confira os campos." : "";
  const describedBy = [status && "postal-code-status", error && "postal-code-error"].filter(Boolean).join(" ") || undefined;

  return (
    <div className="min-w-0 space-y-1.5">
      <label {...getLabelProps()} className="block text-sm font-medium">CEP</label>
      <div className="relative">
        <Input {...getInputProps({
          onChange: (event) => onChange(formatPostalCode(event.currentTarget.value)),
          "aria-describedby": describedBy,
        })} aria-expanded={showSuggestions} aria-invalid={Boolean(error) || undefined} name="postalCode"
          required autoComplete="postal-code" inputMode="numeric" placeholder="00000-000" maxLength={9}
          className="h-11 text-base tabular-nums sm:text-sm aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive" />
        <ul {...getMenuProps()} hidden={!showSuggestions}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-52 overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md">
          {showSuggestions && suggestions.map((item, index) => (
            <li key={item} {...getItemProps({ item, index })}
              className={cn("flex min-h-11 cursor-pointer items-center rounded-md px-3 text-sm tabular-nums",
                highlightedIndex === index && "bg-secondary")}>{formatPostalCode(item)}</li>
          ))}
        </ul>
      </div>
      {error && <p id="postal-code-error" role="alert" className="text-pretty text-xs text-destructive">{error}</p>}
      <p id="postal-code-status" role="status" className={status ? "text-pretty text-xs text-muted-foreground" : "sr-only"}>{status}</p>
    </div>
  );
}
