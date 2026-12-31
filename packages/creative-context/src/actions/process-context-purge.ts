import {
  defineAction,
  defineActionErrors,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { z } from "zod";

import { serializePublicJob } from "../server/public-serialization.js";
import {
  getJob,
  purgeContextSourceArtifacts,
  updateJob,
} from "../store/index.js";

const errors = defineActionErrors("purge_job_unavailable");

export default defineAction({
  errors,
  description:
    "Process an already-approved source purge job: remove private blobs, derived search indexes, corpus children, and deprecate promoted derivatives.",
  schema: z.object({ jobId: z.string().min(1) }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async ({ jobId }) => {
    const job = await getJob(jobId);
    if (!job || job.kind !== "purge" || !job.sourceId) {
      return errors.fail(
        "Approved purge job not found or is no longer available.",
        "purge_job_unavailable",
        { statusCode: 404 },
      );
    }
    const result = await purgeContextSourceArtifacts(job.sourceId);
    return {
      job: serializePublicJob(
        await updateJob(job.id, { status: "completed", result }),
      ),
      result,
    };
  },
});
