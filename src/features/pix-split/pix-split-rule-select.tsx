"use client";

import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { GlideSelect } from "@/components/ui/glide-select";
import { requestPixGateway } from "@/lib/pix-gateway-client";
import { useLivePixSplit } from "@/providers/app-providers";
import { pixSplitApiPath, selectableSplitRules } from "./pix-split";

export function PixSplitRuleSelect({ value, onChange, active, disabled, checkout = false }: {
  value: string; onChange: (value: string) => void; active: boolean; disabled: boolean; checkout?: boolean;
}) {
  const id = useId();
  const live = useLivePixSplit();
  const { data, isError } = useQuery({
    queryKey: ["selectable-pix-split-rules", id],
    queryFn: ({ signal }) => requestPixGateway(pixSplitApiPath + "/selectable", selectableSplitRules,
      "Não foi possível consultar as regras de split.", { signal }),
    enabled: live && active, retry: false, gcTime: 0,
  });
  if (!live || (!value && !data?.rules.length)) return isError && live
    ? <p role="status" className="text-sm text-muted-foreground">Regras de split indisponíveis.</p> : null;
  const options = [{ value: "none", label: "Sem split" },
    ...(data?.rules ?? []).map(rule => ({ value: rule.id, label: rule.name + " · v" + rule.version }))];
  if (value && !options.some(option => option.value === value)) options.push({ value, label: "Regra da cobrança em andamento" });
  return <div className="grid min-w-0 gap-1.5">
    <label htmlFor={id} className="text-sm font-medium">Regra de split <span className="font-normal text-muted-foreground">(opcional)</span></label>
    <GlideSelect id={id} aria-describedby={checkout && value ? id + "-tip" : undefined}
      size="lg" options={options} value={value || "none"} onChange={option => onChange(option === "none" ? "" : option)}
      disabled={disabled} className="w-full" />
    {checkout && value && <p id={id + "-tip"} className="text-sm text-muted-foreground">Links com split recebem por Pix.</p>}
  </div>;
}
