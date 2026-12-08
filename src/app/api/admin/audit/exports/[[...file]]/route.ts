import type { NextRequest } from "next/server";
import { z } from "zod";
import { auditExportFile, auditExportJob, auditExportLatest, auditExportRequest, auditExportUnavailable } from "@/features/admin/admin-audit";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

type RouteContext = { params: Promise<{ file?: string[] }> };

export async function GET(request: NextRequest, { params }: RouteContext) {
  const { file } = await params;
  if (!file?.length) return forwardIntegrationRequest(request, {
    path: "/admin/audit/exports", output: auditExportLatest, unavailable: auditExportUnavailable,
  });
  const id = z.uuid().safeParse(file[0]);
  if (file.length !== 1 || !id.success) return integrationResponse({ message: "Exportação não encontrada." }, 404);
  return forwardIntegrationRequest(request, {
    path: `/admin/audit/exports/${id.data}`, output: auditExportFile, unavailable: auditExportUnavailable,
  });
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  if ((await params).file?.length) return integrationResponse({ message: "Exportação não encontrada." }, 404);
  return forwardIntegrationRequest(request, {
    path: "/admin/audit/exports", input: auditExportRequest, output: auditExportJob,
    unavailable: auditExportUnavailable, inputMaxBytes: 2_048,
  });
}
