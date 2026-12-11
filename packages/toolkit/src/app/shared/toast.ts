import type * as React from "react";
import { toast as sonnerToast } from "sonner";

import { getAgentKitControlsRoute } from "../../design-system/agentkit-controls-route.js";
import { getBaseUiToast } from "../../design-system/base-ui-toast-handle.js";

export interface AppToastOptions {
  id?: string | number;
  description?: React.ReactNode;
  duration?: number;
  action?: { label: React.ReactNode; onClick: () => void };
}

type Kind = "message" | "success" | "error" | "info" | "warning" | "loading";

function raise(
  kind: Kind,
  message: React.ReactNode,
  options?: AppToastOptions,
): string | number {
  if (getAgentKitControlsRoute() !== "base-ui") {
    const call = kind === "message" ? sonnerToast : sonnerToast[kind];
    return options === undefined ? call(message) : call(message, options);
  }
  const baseUiToast = getBaseUiToast();
  let id = options?.id === undefined ? undefined : String(options.id);
  const action = options?.action;
  const duration =
    kind === "loading"
      ? 0
      : options?.duration === Infinity
        ? 0
        : options?.duration;
  id = baseUiToast.add({
    title: message,
    ...(id === undefined ? {} : { id }),
    ...(kind === "success" || kind === "error" || kind === "loading"
      ? { type: kind }
      : {}),
    ...(kind === "info" || kind === "warning" ? { color: kind } : {}),
    ...(options?.description === undefined
      ? {}
      : { description: options.description }),
    ...(duration === undefined ? {} : { timeout: duration }),
    ...(action === undefined
      ? {}
      : {
          actionProps: {
            children: action.label,
            onClick: () => {
              action.onClick();
              baseUiToast.close(id);
            },
          },
        }),
  });
  return id;
}

function dismiss(id?: string | number) {
  if (getAgentKitControlsRoute() !== "base-ui") {
    return id === undefined ? sonnerToast.dismiss() : sonnerToast.dismiss(id);
  }
  getBaseUiToast().close(id === undefined ? undefined : String(id));
  return id;
}

/**
 * Sonner's toast API, drawn by the Base UI Toaster when the design system
 * opts into Base UI AgentKit controls and by Sonner otherwise.
 */
export const toast = Object.assign(
  (message: React.ReactNode, options?: AppToastOptions) =>
    raise("message", message, options),
  {
    success: (message: React.ReactNode, options?: AppToastOptions) =>
      raise("success", message, options),
    error: (message: React.ReactNode, options?: AppToastOptions) =>
      raise("error", message, options),
    info: (message: React.ReactNode, options?: AppToastOptions) =>
      raise("info", message, options),
    warning: (message: React.ReactNode, options?: AppToastOptions) =>
      raise("warning", message, options),
    loading: (message: React.ReactNode, options?: AppToastOptions) =>
      raise("loading", message, options),
    message: (message: React.ReactNode, options?: AppToastOptions) =>
      raise("message", message, options),
    dismiss,
  },
);
