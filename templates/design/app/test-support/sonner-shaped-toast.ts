import type { Mock } from "vitest";

type Spy = (...args: unknown[]) => unknown;

const METHODS = [
  "error",
  "success",
  "info",
  "warning",
  "loading",
  "message",
  "dismiss",
] as const;

interface AddedToast {
  type?: string;
  color?: string;
  title?: unknown;
  timeout?: number;
  actionProps?: { children?: unknown; onClick?: unknown };
  [key: string]: unknown;
}

export function sonnerShapedToast(recorders: Spy | Record<string, unknown>) {
  const byName = recorders as unknown as Record<string, Spy | undefined>;
  const methods: Record<string, Spy | undefined> = {};
  for (const name of METHODS) methods[name] = byName[name];
  const fallback: Spy | undefined =
    typeof recorders === "function" ? recorders : methods.message;
  latest = methods;
  return {
    add: (options: AddedToast) => {
      const { type, color, title, timeout, actionProps, ...rest } = options;
      const kind =
        type === "error" || type === "success" || type === "loading"
          ? type
          : color === "info" || color === "warning"
            ? color
            : "message";
      const record = kind === "message" ? fallback : methods[kind];
      const forwarded: Record<string, unknown> = { ...rest };
      if (timeout !== undefined && !(kind === "loading" && timeout === 0)) {
        forwarded.duration = timeout === 0 ? Infinity : timeout;
      }
      if (actionProps !== undefined) {
        forwarded.action = {
          label: actionProps.children,
          onClick: actionProps.onClick,
        };
      }
      return record?.(
        title,
        ...(Object.keys(forwarded).length > 0 ? [forwarded] : []),
      );
    },
    close: (id?: string) => methods.dismiss?.(id),
  };
}

let latest: Record<string, Spy | undefined> = {};

type Method = (typeof METHODS)[number];

export const recordedToast = new Proxy(
  {},
  { get: (_target, name: string) => latest[name] },
) as Record<Method, Mock>;
