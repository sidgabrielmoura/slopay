import { z } from "zod";
import { ApiError } from "@/lib/api-client";
import { livenessApi, livenessCameraIssueResult, type LivenessCameraIssue } from "./opening-liveness";

export async function openingLivenessRequest<T>(path: string, schema: z.ZodType<T>, body?: object, signal?: AbortSignal) {
  const response = await fetch(path, {
    method: body ? "POST" : "GET", cache: "no-store", signal,
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const problem = z.object({ message: z.string().max(240), code: z.string().optional() }).safeParse(payload);
    throw new ApiError(problem.data?.message ?? "Não foi possível concluir a prova de vida.", response.status, problem.data?.code);
  }
  return schema.parse(payload);
}

export function reportLivenessCameraIssue(captureId: string, reason: LivenessCameraIssue, mobile: boolean) {
  const path = livenessApi + (mobile ? "/mobile/camera-issue" : "/camera-issue");
  return openingLivenessRequest(path, livenessCameraIssueResult, { captureId, reason });
}
