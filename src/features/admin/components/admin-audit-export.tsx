"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";
import { adminAudit, type AdminAuditQuery } from "../admin-audit";
import { downloadAdminCsv } from "./admin-csv-export";

const columns = ["ID do registro", "Data e hora (UTC)", "Evento", "Responsável", "Ambiente", "ID relacionado"];

export function AdminAuditExport({ userId, query }: { userId: string; query: AdminAuditQuery }) {
  const queryClient = useQueryClient();
  const key = ["admin-audit-export", userId];
  const result = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => adminAudit.latestExport(signal),
    refetchInterval: ({ state }) => state.status === "success" && state.data?.job?.status === "PENDING" ? 4_000 : false,
    retry: false,
  });
  const job = result.data?.job;
  const request = useMutation({
    mutationFn: () => adminAudit.requestExport(query, crypto.randomUUID()),
    onSuccess: (job) => queryClient.setQueryData(key, { job }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  const download = useMutation({
    mutationFn: async (id: string) => {
      const { rows } = await adminAudit.exportFile(id);
      downloadAdminCsv("auditoria-slopay.csv", columns, rows);
    },
  });
  const message = request.error?.message ?? download.error?.message ?? result.error?.message;

  return <div className="grid gap-2 border-t border-border px-4 py-3 sm:px-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p role="status" className="text-sm text-muted-foreground">
        {job?.status === "PENDING" ? "Preparando o CSV da trilha de auditoria."
          : job?.status === "READY" ? `CSV disponível até ${formatDateTime(job.expiresAt)}.`
          : job?.status === "TOO_MANY_EVENTS" ? "O período tem mais de 5.000 eventos. Reduza o intervalo ou aplique filtros."
          : job?.status === "FAILED" ? "Não foi possível gerar o CSV. Solicite outra exportação."
          : query.from && query.to ? "O CSV inclui as páginas de todo o período filtrado."
          : "Escolha um período em Consultar histórico para exportar."}
      </p>
      <div className="flex flex-wrap gap-2">
        {query.from && query.to && <Button type="button" variant="outline" disabled={Boolean(
          request.isPending || result.isPending || result.isError || job?.status === "PENDING",
        )} onClick={() => { download.reset(); request.mutate(); }}>
          {request.isPending ? "Solicitando…" : "Exportar CSV"}
        </Button>}
        {job?.status === "READY" && !result.isError && <Button type="button" variant="outline" disabled={download.isPending}
          onClick={() => { request.reset(); download.mutate(job.id); }}>
          {download.isPending ? "Baixando…" : "Baixar CSV"}
        </Button>}
      </div>
    </div>
    {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
    {result.isError && <Button type="button" variant="ghost" className="w-fit" onClick={() => void result.refetch()}>
      Atualizar exportação
    </Button>}
  </div>;
}
