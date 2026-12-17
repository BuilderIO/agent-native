import {
  callAction as callCoreAction,
  useActionQuery as useCoreActionQuery,
  useActionMutation as useCoreActionMutation,
} from "@agent-native/core/client/hooks";
import { isSurfaceHidden } from "@agent-native/core/surface-visibility";
import { useEffect, useRef } from "react";

import {
  calendarProviderMutationId,
  forgetCalendarProviderMutation,
  resolveCalendarProviderWrite,
} from "./calendar-provider-writes";

export {
  actionErrorMessage,
  callAction,
  getBrowserTabId,
  invalidateForegroundActionQueries,
  prepareUiActionCapability,
  tryCallActionKeepalive,
  useSession,
  type ActionRegistry,
} from "@agent-native/core/client/hooks";

export const useActionQuery = ((
  ...args: Parameters<typeof useCoreActionQuery>
) =>
  useCoreActionQuery(args[0], args[1], {
    interactive: true,
    ...args[2],
  })) as typeof useCoreActionQuery;

export const useActionMutation = ((
  ...args: Parameters<typeof useCoreActionMutation>
) => {
  const pending = useRef(new Set<AbortController>());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      for (const controller of pending.current) controller.abort();
      pending.current.clear();
    };
  }, []);
  const options = args[1];
  const providerWrite =
    args[0] === "manage-event" || args[0] === "create-event";
  return useCoreActionMutation(args[0], {
    interactive: true,
    ...options,
    ...(providerWrite
      ? {
          resolveResult: async (result: unknown, variables: unknown) => {
            const controller = new AbortController();
            if (!mounted.current) controller.abort();
            pending.current.add(controller);
            try {
              const resolved = await resolveCalendarProviderWrite(result, {
                signal: controller.signal,
              });
              forgetCalendarProviderMutation(variables);
              return options?.resolveResult
                ? options.resolveResult(resolved, variables)
                : resolved;
            } finally {
              pending.current.delete(controller);
            }
          },
        }
      : {}),
    headers: (variables) => {
      const headers =
        typeof options?.headers === "function"
          ? options.headers(variables)
          : options?.headers;
      return providerWrite
        ? {
            ...headers,
            "X-Provider-Mutation-Id":
              new Headers(headers).get("X-Provider-Mutation-Id") ??
              calendarProviderMutationId(variables),
          }
        : headers;
    },
  });
}) as typeof useCoreActionMutation;

/**
 * A plain `callAction` carries no foreground scope, so under the foreground-only pause mode the gate
 * refuses it as a background call. Anything a person starts from the visible page - typing in search,
 * clicking export - has to say so the same way the two hooks above do, through the interactive header,
 * and respects the surface-hidden test so a hidden tab never claims a reader is looking.
 */
export const callInteractiveAction = ((
  ...args: Parameters<typeof callCoreAction>
) =>
  callCoreAction(args[0], args[1], {
    ...args[2],
    headers: {
      ...args[2]?.headers,
      ...(args[0] === "manage-event" || args[0] === "create-event"
        ? {
            "X-Provider-Mutation-Id":
              new Headers(args[2]?.headers).get("X-Provider-Mutation-Id") ??
              calendarProviderMutationId(args[1]),
          }
        : {}),
      "X-Agent-Native-Interactive": !isSurfaceHidden() ? "1" : "0",
    },
  })
    .then((result) =>
      args[0] === "manage-event" || args[0] === "create-event"
        ? resolveCalendarProviderWrite(
            result,
            args[2]?.signal ? { signal: args[2].signal } : {},
          )
        : result,
    )
    .then((result) => {
      forgetCalendarProviderMutation(args[1]);
      return result;
    })) as typeof callCoreAction;
