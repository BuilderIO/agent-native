import { callAction } from "@agent-native/core/client/hooks";
import {
  ProviderWritePendingError,
  waitForProviderWriteResult,
  type ProviderWriteClientProgress,
} from "@agent-native/core/client/provider-writes";

export const CALENDAR_PROVIDER_WRITE_PROGRESS =
  "calendar:provider-write-progress";

export const CALENDAR_PROVIDER_WRITE_TIMEOUT_MS = 15_000;

export type CalendarProviderWriteProgress = ProviderWriteClientProgress & {
  stoppedWaiting?: boolean;
};

export async function resolveCalendarProviderWrite(
  result: unknown,
  options: { signal?: AbortSignal; maxWaitMs?: number } = {},
): Promise<unknown> {
  const maxWaitMs = options.maxWaitMs ?? CALENDAR_PROVIDER_WRITE_TIMEOUT_MS;
  try {
    return await waitForProviderWriteResult(result, {
      ...(options.signal ? { signal: options.signal } : {}),
      maxWaitMs,
      resume: (id) =>
        callAction(
          "resume-provider-write",
          { id },
          {
            ...(options.signal ? { signal: options.signal } : {}),
            timeoutMs: maxWaitMs,
            headers: { "X-Agent-Native-Interactive": "1" },
          },
        ),
      onProgress: (progress) =>
        window.dispatchEvent(
          new CustomEvent<CalendarProviderWriteProgress>(
            CALENDAR_PROVIDER_WRITE_PROGRESS,
            { detail: progress },
          ),
        ),
    });
  } catch (error) {
    if (error instanceof ProviderWritePendingError) {
      window.dispatchEvent(
        new CustomEvent<CalendarProviderWriteProgress>(
          CALENDAR_PROVIDER_WRITE_PROGRESS,
          { detail: { ...error.progress, stoppedWaiting: true } },
        ),
      );
    }
    throw error;
  }
}

const mutationIds = new WeakMap<object, string>();

export function calendarProviderMutationId(variables: unknown): string {
  if (!variables || typeof variables !== "object")
    throw new TypeError("Calendar write intent is missing.");
  if (
    "clientMutationId" in variables &&
    typeof variables.clientMutationId === "string"
  )
    return variables.clientMutationId;
  let id = mutationIds.get(variables);
  if (!id) {
    id = crypto.randomUUID();
    mutationIds.set(variables, id);
  }
  return id;
}

export function forgetCalendarProviderMutation(variables: unknown): void {
  if (variables && typeof variables === "object") mutationIds.delete(variables);
}
