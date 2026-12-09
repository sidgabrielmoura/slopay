import { PanelAmount } from "@/components/layout/panel-privacy";
import type { LimitDraft, PlatformLimits } from "../automatic-withdrawal-limits";

/** Ceiling that every LIVE withdrawal must fit, shown next to the automatic withdrawal limits. */
export function PlatformCeilingNote({ ceiling, className }: { ceiling: PlatformLimits; className?: string }) {
  return (
    <p className={className ?? "text-pretty text-sm tabular-nums text-muted-foreground"}>
      Dentro do teto geral de <PanelAmount cents={ceiling.perWithdrawalCents} /> por saque e{" "}
      <PanelAmount cents={ceiling.dailyCents} /> por dia.
    </p>
  );
}

/** Ceiling shown as a hint below the limit fields. */
export function PlatformCeilingHint({ id, ceiling }: { id: string; ceiling: PlatformLimits }) {
  return (
    <p id={id} className="text-pretty text-sm tabular-nums text-muted-foreground">
      Teto geral: <PanelAmount cents={ceiling.perWithdrawalCents} /> por saque e <PanelAmount cents={ceiling.dailyCents} /> por dia.
    </p>
  );
}

/** The limit in force: the configured value, capped by the platform ceiling when there is one. */
export function effectiveLimit(limits: LimitDraft, ceiling: PlatformLimits | null | undefined, field: keyof LimitDraft) {
  const value = limits[field];
  return ceiling && value > ceiling[field] ? { cents: ceiling[field], capped: true } : { cents: value, capped: false };
}

/** Value of a limit with the "capped" note when the platform ceiling lowers it. */
export function EffectiveLimit({ limits, ceiling, field, className }: {
  limits: LimitDraft; ceiling: PlatformLimits | null | undefined; field: keyof LimitDraft; className: string;
}) {
  const { cents, capped } = effectiveLimit(limits, ceiling, field);
  return (
    <dd className={className}>
      <PanelAmount cents={cents} />
      {capped && <span className="mt-0.5 block text-xs font-normal text-muted-foreground">Limitado pelo teto geral.</span>}
    </dd>
  );
}

export const platformCeilingError = "Os limites precisam caber no teto geral de saque.";
