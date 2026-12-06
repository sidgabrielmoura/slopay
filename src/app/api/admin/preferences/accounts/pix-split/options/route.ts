import type { NextRequest } from "next/server";
import { developmentFeaturesEnabled } from "@/config/development";
import { adminPixSplitPath, splitSettingsDraft, splitSettingsUnavailable } from "@/features/admin/admin-pix-split";
import { passkeyOptionsSchema } from "@/features/auth/passkey-contract";
import { forwardIntegrationRequest, integrationResponse } from "@/lib/server/integration-request";

export function POST(request: NextRequest) {
  if (!developmentFeaturesEnabled()) return integrationResponse({ message: "Configuração do split Pix indisponível." }, 404);
  return forwardIntegrationRequest(request, {
    path: adminPixSplitPath + "/options" as `/${string}`, input: splitSettingsDraft, output: passkeyOptionsSchema,
    unavailable: splitSettingsUnavailable,
  });
}
