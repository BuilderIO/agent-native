import {
  callAction as callCoreAction,
  useActionQuery as useCoreActionQuery,
  useActionMutation as useCoreActionMutation,
} from "@agent-native/core/client/hooks";
import { isSurfaceHidden } from "@agent-native/core/surface-visibility";

export {
  actionErrorCode,
  actionErrorMessage,
  callAction,
  invalidateForegroundActionQueries,
  isTerminalActionError,
  tryCallActionKeepalive,
  useSession,
} from "@agent-native/core/client/hooks";

export const useActionQuery = ((
  ...args: Parameters<typeof useCoreActionQuery>
) =>
  useCoreActionQuery(args[0], args[1], {
    interactive: true,
    // Every Mail refetch() is a Try again or a readback after the person's own
    // write; none run on a timer.
    foregroundRefetch: true,
    ...args[2],
  })) as typeof useCoreActionQuery;

export const useActionMutation = ((
  ...args: Parameters<typeof useCoreActionMutation>
) =>
  useCoreActionMutation(args[0], {
    interactive: true,
    ...args[1],
  })) as typeof useCoreActionMutation;

export const callInteractiveMailAction = ((
  ...args: Parameters<typeof callCoreAction>
) =>
  callCoreAction(args[0], args[1], {
    ...args[2],
    headers: {
      ...args[2]?.headers,
      "X-Agent-Native-Interactive": !isSurfaceHidden() ? "1" : "0",
    },
  })) as typeof callCoreAction;
