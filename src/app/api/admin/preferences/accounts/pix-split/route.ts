import type { NextRequest } from "next/server";
import { developmentFeaturesEnabled } from "@/config/development";
import {
  adminPixSplitPath, splitSettingsSave, splitSettingsSaved, splitSettingsScope, splitSettingsUnavailable, splitSettingsView,
} from "@/features/admin/admin-pix-split";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export function GET(request: NextRequest) {
  if (!developmentFeaturesEnabled()) return integrationResponse({ message: "Configuração do split Pix indisponível." }, 404);
  const params = request.nextUrl.searchParams;
  const values = Object.fromEntries(params);
  if (params.size !== Object.keys(values).length || !splitSettingsScope.safeParse(values).success) {
    return integrationResponse({ message: "Confira o destino da configuração." }, 400);
  }
  return forwardIntegrationRequest(request, {
    path: adminPixSplitPath, output: splitSettingsView, searchParams: params, unavailable: splitSettingsUnavailable,
  });
}

export function POST(request: NextRequest) {
  if (!developmentFeaturesEnabled()) return integrationResponse({ message: "Configuração do split Pix indisponível." }, 404);
  return forwardIntegrationRequest(request, {
    path: adminPixSplitPath, input: splitSettingsSave, output: splitSettingsSaved, unavailable: splitSettingsUnavailable,
  });
}
