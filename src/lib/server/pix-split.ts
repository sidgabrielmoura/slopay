import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";
import { pixSplitScreensEnabled } from "@/config/development";
import { splitList } from "@/features/pix-split/pix-split";
import { requestBackend } from "./auth-backend";
import { accessCookie } from "./session";

const availabilitySchema = splitList.pick({ availability: true });

export const isPixSplitAvailable = cache(async () => {
  if (!pixSplitScreensEnabled()) return false;
  const accessToken = (await cookies()).get(accessCookie)?.value;
  if (!accessToken) return false;

  try {
    const response = await requestBackend("/merchant/pix-split", { method: "GET", accessToken });
    if (!response.ok) return false;

    const result = availabilitySchema.safeParse(await response.json());
    return result.success && result.data.availability?.enabled === true;
  } catch {
    return false;
  }
});
