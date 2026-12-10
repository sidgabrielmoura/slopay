import { z } from "zod";
import { integrationProofSchema } from "@/features/integrations/integration-proof";

export const livenessApi = "/api/account-opening/liveness";
export const livenessMobilePath = "/capturar-prova-de-vida";
export const frameCount = 10;
export const frameLimit = 56_000;
export const livenessAttemptLimit = 3;
export const livenessLockedMessage = "As tentativas acabaram. A equipe pode liberar novas tentativas após revisar o cadastro.";
export const captureTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const cameraIssueReason = z.enum(["PERMISSION_DENIED", "UNAVAILABLE"]);
export const livenessStatusSchema = z.object({
  state: z.enum(["READY", "CAPTURING", "ANALYZING", "RETRY", "LOCKED", "VERIFIED"]),
  attempts: z.int().min(0).max(livenessAttemptLimit),
  verifiedAt: z.iso.datetime().nullable(),
  compared: z.boolean(),
  evidenceId: z.uuidv4().nullable(),
  qrExpiredAt: z.iso.datetime().nullish(),
  analysisUnavailableAt: z.iso.datetime().nullish(),
  cameraIssue: z.object({ reason: cameraIssueReason, reportedAt: z.iso.datetime() }).nullish(),
  /** Released by the team without a new capture; the state is then VERIFIED and compared. */
  waived: z.boolean().optional(),
  waivedAt: z.iso.datetime().nullish(),
  waivedReason: z.string().max(300).nullish(),
});
export const livenessCaptureSchema = z.object({
  captureId: z.uuidv4(),
  instruction: z.enum(["LEFT", "RIGHT", "NEAR"]),
  expiresAt: z.iso.datetime(),
  attempts: livenessStatusSchema.shape.attempts.optional(),
});
export const livenessStartSchema = livenessCaptureSchema.extend({ pairing: captureTokenSchema.nullable() });
export const livenessStartInput = z.strictObject({ otherDevice: z.boolean(), alternate: z.boolean() });
export const livenessReference = z.strictObject({ captureId: z.uuidv4() });
export const livenessCameraIssueInput = livenessReference.extend({ reason: cameraIssueReason });
export const livenessCameraIssueResult = z.object({ recorded: z.literal(true) });
export const livenessFrames = livenessReference.extend({
  frames: z.array(z.string().max(frameLimit).regex(/^[A-Za-z0-9+/]+={0,2}$/)).length(frameCount),
});
export const livenessResult = livenessStatusSchema.extend({ quality: z.boolean() });
export const livenessReview = z.strictObject({
  action: z.enum(["UNLOCK", "RECAPTURE", "COMPARE", "WAIVE"]), version: z.int().min(0),
  reason: z.string().trim().max(300).regex(/^[^\p{Cc}\p{Cf}]+$/u).optional(),
});
export const confirmedLivenessReview = livenessReview.extend({ proof: integrationProofSchema });
export type LivenessReview = z.infer<typeof livenessReview>;

export type OpeningLiveness = z.infer<typeof livenessStatusSchema>;
export type LivenessCapture = z.infer<typeof livenessCaptureSchema>;
export type LivenessCameraIssue = z.infer<typeof cameraIssueReason>;

export function livenessAttemptsLabel(attempts?: number) {
  if (attempts === undefined) return "Não foi possível confirmar as tentativas restantes.";
  const remaining = livenessAttemptLimit - attempts;
  return remaining === 1 ? "1 tentativa restante" : `${remaining} tentativas restantes`;
}

export function livenessFailureMessage(result: z.infer<typeof livenessResult>) {
  if (result.state === "LOCKED") return livenessLockedMessage;
  if (result.analysisUnavailableAt) return "A análise está temporariamente indisponível. Suas tentativas foram preservadas.";
  if (result.quality) return "Mantenha o rosto visível e bem iluminado durante toda a captura.";
  return "A captura precisa ser refeita. Siga a instrução de movimento na tela.";
}
