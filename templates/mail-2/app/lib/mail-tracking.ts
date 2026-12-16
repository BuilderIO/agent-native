import { scrubUrl } from "@agent-native/core/client/analytics";

export function mailTrackingProperties(
  _name: string,
  properties: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...Object.fromEntries(
      Object.entries(properties).map(([key, value]) => [
        key,
        typeof value === "string" && /^(?:\/|https?:\/\/)/iu.test(value)
          ? scrubUrl(value, ["q"])
          : value,
      ]),
    ),
    app: "Mail",
  };
}

export function mailTrackingOptions(pathname: string) {
  return {
    contentCapture: false,
    getDefaultProps: mailTrackingProperties,
    llmConnectionStatus: !/^(\/[^/]+)?\/shared\/[^/]+\/?$/.test(pathname),
  };
}
