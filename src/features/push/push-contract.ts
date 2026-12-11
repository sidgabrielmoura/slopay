import { z } from "zod";

const projectId = z.string().regex(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/);
const installationId = z.string().regex(/^[c-f][A-Za-z0-9_-]{21}$/);
const deviceId = z.uuidv4();
const accountId = z.uuid();

export const pushDeviceInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), accountId, deviceId: deviceId.optional() }),
  z.object({ action: z.enum(["activate", "refresh"]), accountId, deviceId, projectId, installationId }),
  z.object({ action: z.literal("deactivate"), accountId, deviceId }),
]);

export const pushDeviceResponse = z.object({
  projectId: projectId.nullable(), active: z.boolean(), testAvailable: z.boolean(), loginAt: z.iso.datetime().optional(),
});
export const pushTestInput = z.object({ accountId, deviceId });
export const pushTestResponse = z.object({ queued: z.literal(true) });
