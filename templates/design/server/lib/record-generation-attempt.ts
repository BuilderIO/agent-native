import { GENERATION_ATTEMPT_MARKER_KEY } from "../../shared/generation-attempt-marker.js";
import { mutateDesignData } from "./design-data-mutation.js";

export function recordGenerationAttempt(
  designId: string,
  generationAttemptId: string,
): Promise<unknown> {
  return mutateDesignData({
    designId,
    mutate: (current) => ({
      ...current,
      [GENERATION_ATTEMPT_MARKER_KEY]: generationAttemptId,
    }),
    isApplied: (current) =>
      current[GENERATION_ATTEMPT_MARKER_KEY] === generationAttemptId,
  });
}
