import { z } from "zod";

const MIB = 1024 * 1024;

export const stagedUploadsConfig = z.object({
  transportCeilingBytes: z.number().int().min(MIB).nullable().optional().meta({
    env: "AGENT_NATIVE_TRANSPORT_CEILING_BYTES",
    doc: "Largest request or response body the host lets through one function call, in bytes. Unset uses 4 MB on serverless hosts and no ceiling elsewhere; null means no ceiling.",
  }),
  maxUploadBytes: z
    .number()
    .int()
    .positive()
    .default(50 * MIB)
    .meta({
      env: "AGENT_NATIVE_STAGED_UPLOAD_MAX_BYTES",
      doc: "Largest single file a staged upload may hold, in bytes.",
    }),
  perUserQuotaBytes: z
    .number()
    .int()
    .positive()
    .default(256 * MIB)
    .meta({
      env: "AGENT_NATIVE_STAGED_UPLOAD_USER_QUOTA_BYTES",
      doc: "Most bytes one user may hold in unexpired staged uploads at once. The 256 MB default is over twice a 100 MB Design export, so a retry or a second tab fits before the first copy expires.",
    }),
});
