import { useCallback, useEffect, useState } from "react";

import type { McpConnectIdentity } from "../shared/mcp-connect-content.js";
import { appServerPath } from "./api-path.js";

export type McpConnectIdentityState =
  | { status: "loading" }
  | { status: "ready"; identity: McpConnectIdentity }
  | { status: "error"; error: Error };

function isMcpConnectIdentity(value: unknown): value is McpConnectIdentity {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.serverName === "string" &&
    candidate.serverName.length > 0 &&
    typeof candidate.appName === "string" &&
    typeof candidate.appUrl === "string" &&
    typeof candidate.mcpUrl === "string" &&
    candidate.mcpUrl.length > 0 &&
    typeof candidate.environment === "string" &&
    typeof candidate.connect === "boolean"
  );
}

/**
 * The server name and MCP URL this app hands to MCP clients, as the server
 * resolves them. Surfaces must not derive a name from the hostname: that is
 * how settings, the connect page and the CLI wrote three different names.
 * Nor may they rewrite the URLs, even to the page's own scheme: they are the
 * resource OAuth discovery advertises, and a client installed at any other
 * URL fails resource matching when it signs in.
 */
export async function fetchMcpConnectIdentity(): Promise<McpConnectIdentity> {
  const response = await fetch(appServerPath("/mcp/connect/identity"), {
    headers: { accept: "application/json" },
    priority: "low",
  });
  if (!response.ok) {
    throw new Error(`MCP connect identity request failed (${response.status})`);
  }
  const body: unknown = await response.json();
  if (!isMcpConnectIdentity(body)) {
    throw new Error("MCP connect identity response was malformed");
  }
  return body;
}

let sharedIdentity: Promise<McpConnectIdentity> | undefined;

function sharedMcpConnectIdentity(): Promise<McpConnectIdentity> {
  if (!sharedIdentity) {
    const request = fetchMcpConnectIdentity();
    sharedIdentity = request;
    const clear = () => {
      if (sharedIdentity === request) sharedIdentity = undefined;
    };
    request.then(clear, clear);
  }
  return sharedIdentity;
}

export function useMcpConnectIdentity(): McpConnectIdentityState & {
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<McpConnectIdentityState>({
    status: "loading",
  });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    sharedMcpConnectIdentity().then(
      (identity) => {
        if (!cancelled) setState({ status: "ready", identity });
      },
      (error: unknown) => {
        if (cancelled) return;
        setState({
          status: "error",
          error: error instanceof Error ? error : new Error(String(error)),
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...state, retry };
}
