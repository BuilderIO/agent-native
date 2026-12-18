import { setTimeout as delay } from "node:timers/promises";

import { WebSocket, type RawData } from "ws";
import { z } from "zod";

import { mintFusionToolSession, type FusionBranchRef } from "./fusion-app.js";

const WAKE_DEADLINE_MS = 3 * 60_000;
const REFRESH_LEAD_MS = 2 * 60_000;
const IDLE_CLOSE_MS = 5 * 60_000;
const METHOD_NOT_FOUND = -32601;

const responseFrameSchema = z.object({
  id: z.number(),
  result: z.unknown().optional(),
  error: z.object({ code: z.number(), message: z.string() }).optional(),
});

export class FusionToolSocketError extends Error {
  constructor(
    message: string,
    readonly code?: number,
  ) {
    super(message);
    this.name = "FusionToolSocketError";
  }
}

export interface FusionToolSocket {
  /** Calls a dev-tools method. A dropped socket reconnects on the next call; the branch lock survives it. */
  call<T = unknown>(method: string, params: unknown[]): Promise<T>;
  close(): void;
}

interface PendingCall {
  method: string;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

async function mintReadySession(ref: FusionBranchRef) {
  const deadline = Date.now() + WAKE_DEADLINE_MS;
  for (;;) {
    const session = await mintFusionToolSession(ref);
    if (session.status === "ready") return session;
    if (session.status === "unavailable") {
      throw new FusionToolSocketError(
        `The app's container is unavailable: ${session.reason}`,
      );
    }
    const wait = Math.max(1000, session.retryAfterMs);
    if (Date.now() + wait > deadline) {
      throw new FusionToolSocketError("The app's container did not start.");
    }
    await delay(wait);
  }
}

/** Opens a JSON-RPC client to a branch container's dev tools, authenticated with a minted tools token. */
export function openFusionToolSocket(ref: FusionBranchRef): FusionToolSocket {
  const pending = new Map<number, PendingCall>();
  let ws: WebSocket | undefined;
  let opening: Promise<WebSocket> | undefined;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  let expiresAt = 0;
  let lastUsedAt = Date.now();
  let nextId = 1;
  let closed = false;

  function onMessage(data: RawData) {
    let frame: unknown;
    try {
      frame = JSON.parse(data.toString());
    } catch (error) {
      console.warn("[fusion-tool-socket] ignored a non-JSON frame", error);
      return;
    }
    // Notifications carry no id and are not ours to answer.
    const parsed = responseFrameSchema.safeParse(frame);
    const call = parsed.success ? pending.get(parsed.data.id) : undefined;
    if (!parsed.success || !call) return;
    pending.delete(parsed.data.id);
    const { error, result } = parsed.data;
    if (!error) return call.resolve(result);
    call.reject(
      new FusionToolSocketError(
        error.code === METHOD_NOT_FOUND
          ? `The app's container runs an older version without the ${call.method} tool.`
          : error.message,
        error.code,
      ),
    );
  }

  function onClose(socket: WebSocket, code: number) {
    if (ws !== socket) return;
    ws = undefined;
    clearTimeout(refreshTimer);
    for (const call of pending.values()) {
      call.reject(
        new FusionToolSocketError(
          `The connection to the app's container closed (${code}).`,
          code,
        ),
      );
    }
    pending.clear();
  }

  function send<T>(socket: WebSocket, method: string, params: unknown[]) {
    const id = nextId++;
    return new Promise<T>((resolve, reject) => {
      pending.set(id, {
        method,
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      socket.send(
        JSON.stringify({ jsonrpc: "2.0", id, method, params }),
        (error) => {
          if (!error) return;
          pending.delete(id);
          reject(error);
        },
      );
    });
  }

  function scheduleRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(
      () => void refresh(),
      Math.max(0, expiresAt - REFRESH_LEAD_MS - Date.now()),
    );
    refreshTimer.unref();
  }

  async function refresh() {
    const socket = ws;
    if (!socket) return;
    // A turn that never committed would otherwise keep minting tokens forever;
    // the next call reconnects.
    if (pending.size === 0 && Date.now() - lastUsedAt > IDLE_CLOSE_MS) {
      socket.close();
      return;
    }
    try {
      const session = await mintReadySession(ref);
      const refreshed = await send<{ expiresAt: string }>(
        socket,
        "fusion.refreshAuth",
        [session.token],
      );
      expiresAt = Date.parse(refreshed.expiresAt);
      scheduleRefresh();
    } catch (error) {
      console.warn(
        "[fusion-tool-socket] token refresh failed; the next call reconnects",
        error,
      );
      // Keep in-flight calls; an idle socket would otherwise carry the expiring token into the next call.
      if (ws === socket && pending.size === 0) {
        ws = undefined;
        socket.close();
      }
    }
  }

  async function connect(): Promise<WebSocket> {
    const session = await mintReadySession(ref);
    const socket = new WebSocket(session.socketUrl, [session.token]);
    socket.on("message", onMessage);
    socket.on("close", (code) => onClose(socket, code));
    await new Promise<void>((resolve, reject) => {
      socket.on("error", reject);
      socket.once("open", () => resolve());
      socket.once("unexpected-response", (_req, res) => {
        reject(
          new FusionToolSocketError(
            `The app's container refused the connection (HTTP ${res.statusCode}).`,
            res.statusCode,
          ),
        );
        socket.terminate();
      });
    });
    if (closed) {
      socket.close();
      throw new FusionToolSocketError("The tool connection was closed.");
    }
    ws = socket;
    expiresAt = Date.parse(session.expiresAt);
    scheduleRefresh();
    return socket;
  }

  function close() {
    closed = true;
    clearTimeout(refreshTimer);
    ws?.close();
  }

  return {
    async call<T>(method: string, params: unknown[]) {
      if (closed) {
        throw new FusionToolSocketError("The tool connection was closed.");
      }
      lastUsedAt = Date.now();
      const socket =
        ws ??
        (await (opening ??= connect().finally(() => {
          opening = undefined;
        })));
      return send<T>(socket, method, params);
    },
    close,
  };
}
