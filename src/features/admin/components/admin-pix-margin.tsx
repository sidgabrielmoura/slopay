"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PanelAmount } from "@/components/layout/panel-privacy";
import { TablePagination } from "@/components/shared/table-pagination";
import { Card } from "@/components/ui/card";
import { GlideSelect } from "@/components/ui/glide-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { parseWalletProvider, walletProviderLabels } from "@/lib/payment-providers";
import { adminDatePeriod, adminDatePeriodLabels } from "../admin-date-period";
import { getPixMargin, pixMarginQuery } from "../admin-pix-margin";
import { retryAdminRead } from "../admin-query";
import { CompanyReadError } from "./company-display";

const periods = adminDatePeriod.options.map(value => ({ value, label: adminDatePeriodLabels[value] }));
const columns = [
  { key: "chargedInCents", label: "Tarifa cobrada" },
  { key: "returnedInCents", label: "Tarifa devolvida" },
  { key: "providerCostInCents", label: "Custo do provedor" },
  { key: "marginInCents", label: "Margem Pix" },
] as const;

export function AdminPixMargin({ adminId }: { adminId: string }) {
  const [query, setQuery] = useState(() => pixMarginQuery.parse({}));
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ["admin-pix-margin", adminId, query.period, query.page],
    queryFn: ({ signal }) => getPixMargin(query, signal), staleTime: 15_000, retry: retryAdminRead,
  });

  return <Card role="region" aria-labelledby="admin-pix-margin-heading" aria-busy={isFetching} className="min-w-0 overflow-hidden">
    <header className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-5">
      <div className="min-w-0 space-y-1">
        <h2 id="admin-pix-margin-heading" className="text-lg font-semibold">Margem Pix</h2>
        <p className="text-pretty text-sm text-muted-foreground">Tarifas cobradas, devoluções e custos confirmados pela data do lançamento, no horário de Brasília.</p>
      </div>
      <GlideSelect aria-label="Período dos lançamentos" size="lg" value={query.period} options={periods}
        onChange={period => setQuery({ period: adminDatePeriod.parse(period), page: 1 })} />
    </header>
    {isError ? <CompanyReadError title="Consulta de margem Pix indisponível" retry={() => void refetch()} /> :
      isPending ? <div className="grid grid-cols-2 gap-4 border-t border-border px-4 py-5 sm:grid-cols-4 sm:px-5">
        <span role="status" className="sr-only">Carregando margem Pix</span>
        {columns.map(({ key }) => <Skeleton key={key} className="h-10" />)}
      </div> : data.items.length ? <>
        <dl className="grid grid-cols-2 gap-4 border-t border-border px-4 py-4 sm:grid-cols-4 sm:px-5">
          {columns.map(({ key, label }) => <div key={key} className="min-w-0 space-y-0.5">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="wrap-anywhere text-lg font-semibold tabular-nums"><PanelAmount cents={BigInt(data.summary[key])} /></dd>
          </div>)}
        </dl>
        <Table scrollLabel="Margem Pix por carteira" className="border-t border-border">
          <TableHeader><TableRow>
            <TableHead scope="col">Carteira</TableHead>
            <TableHead scope="col" className="text-right">Operações liquidadas</TableHead>
            {columns.map(({ key, label }) => <TableHead key={key} scope="col" className="whitespace-nowrap text-right">{label}</TableHead>)}
          </TableRow></TableHeader>
          <TableBody>{data.items.map(item => {
            const provider = parseWalletProvider(item.providerCode);
            return <TableRow key={item.id}>
              <TableCell><span className="block min-w-32 font-medium">{item.name}</span>
                <span className="text-xs text-muted-foreground">{provider ? walletProviderLabels[provider] : item.providerCode}</span>
              </TableCell>
              <TableCell className="text-right tabular-nums">{item.operations.toLocaleString("pt-BR")}</TableCell>
              {columns.map(({ key }) => <TableCell key={key} className="whitespace-nowrap text-right tabular-nums">
                <PanelAmount cents={BigInt(item[key])} />
              </TableCell>)}
            </TableRow>;
          })}</TableBody>
        </Table>
        <TablePagination {...data.pagination} busy={isFetching} onPageChange={page => setQuery({ ...query, page })} />
      </> : <p className="border-t border-border px-4 py-8 text-center text-sm text-muted-foreground">Nenhum lançamento de margem no período.</p>}
  </Card>;
}
