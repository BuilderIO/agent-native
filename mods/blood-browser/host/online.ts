import { spawn } from "node:child_process";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { binary } from "./engine";
import { connectSite, destination } from "./network";
import { dependencies } from "./permissions";

export type Gesture =
  | { kind: "drag"; x: number; y: number; endX: number; endY: number }
  | { kind: "click"; x: number; y: number }
  | { kind: "scroll"; delta: number }
  | { kind: "refresh" };
type Reply = {
  targetId?: string;
  sessionId?: string;
  result?: { value?: unknown };
  data?: string;
};
type Paused = {
  frameId: string;
  requestId: string;
  resourceType: string;
  request: { url: string; method: string };
};
type Pending = { resolve: (v: Reply) => void; reject: (e: Error) => void };
const failure = () => Error("Blood could not display this site.");
export async function openSite(
  url: string,
  width: number,
  height: number,
  signal: AbortSignal,
  extra = false,
) {
  const target = destination(url);
  const budget = { remaining: 16 * 1024 * 1024, requests: 96 };
  const scripts = { remaining: 64 * 1024 * 1024, requests: 96 };
  let images = 0;
  const site = await connectSite(target, signal, budget);
  const initial = await site.load(target.href);
  if (
    !/^text\/(?:html|plain)\b/i.test(initial.contentType) ||
    initial.status >= 400
  )
    throw Error("This site did not return a public page.");
  const extras = extra ? dependencies(target) : [];
  const sites = new Map([[target.origin, Promise.resolve(site)]]);
  let primary: string | undefined;
  let denied = 0;
  const child = spawn(
    "/usr/bin/sandbox-exec",
    [
      "-D",
      "BIN=" + binary,
      "-f",
      join(__dirname, "live.sb"),
      binary,
      "--remote-debugging-pipe",
      "--no-startup-window",
      "--disable-extensions",
      "--window-size=" + width + "," + height,
      "--allow-origin=" + target.origin,
      ...extras.map((x) => "--allow-origin=" + x),
    ],
    {
      cwd: "/",
      env: { HOME: "/var/empty", PATH: "/usr/bin:/bin" },
      stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"],
      signal,
    },
  );
  const input = child.stdio[3] as import("node:stream").Writable,
    output = child.stdio[4] as import("node:stream").Readable;
  const pending = new Map<number, Pending>();
  let sequence = 0,
    sessionId: string | undefined,
    buffer = "",
    paused = 0;
  const progress = { loaded: false, first: true, done: false };
  function close() {
    if (progress.done) return;
    progress.done = true;
    input.end();
    for (const task of pending.values()) task.reject(failure());
    pending.clear();
    const force = setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null)
        child.kill("SIGKILL");
    }, 500);
    force.unref();
  }
  for (const stream of [input, output, child]) stream.on("error", close);
  child.on("exit", close);
  function send(method: string, params: object = {}) {
    return new Promise<Reply>((resolve, reject) => {
      if (progress.done || pending.size >= 160) return reject(failure());
      const id = ++sequence;
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(failure());
        close();
      }, 12000);
      pending.set(id, {
        resolve: (result) => {
          clearTimeout(timeout);
          resolve(result);
        },
        reject: (error) => {
          clearTimeout(timeout);
          reject(error);
        },
      });
      input.write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });
  }
  async function fulfill(p: Paused) {
    const requestId = p.requestId;
    try {
      if (
        typeof requestId !== "string" ||
        typeof p.request.url !== "string" ||
        p.request.method !== "GET"
      )
        throw failure();
      const resource = destination(p.request.url);
      // v0.1.14 can lose its renderer during Wikipedia's post-load scripts.
      if (target.hostname === "en.wikipedia.org" && p.resourceType === "Script")
        throw failure();
      const doc = p.resourceType === "Document" && p.frameId === primary;
      if (
        doc &&
        (!progress.first ||
          resource.href.split("#")[0] !== initial.url.href.split("#")[0])
      )
        throw failure();
      if (
        !doc &&
        ![
          "Image",
          "Stylesheet",
          "Font",
          "Script",
          "Fetch",
          "XHR",
          "Document",
        ].includes(p.resourceType)
      )
        throw failure();
      if (doc) progress.first = false;
      if (resource.origin !== target.origin) {
        if (!extras.includes(resource.origin)) throw failure();
        if (
          target.hostname === "en.wikipedia.org" &&
          (++images > 18 ||
            p.resourceType !== "Image" ||
            !resource.pathname.startsWith("/wikipedia/"))
        )
          throw failure();
        const script = resource.hostname === "cdn.builder.io";
        if (
          script &&
          !(
            (p.resourceType === "Script" &&
              (resource.pathname.startsWith("/static/js/") ||
                resource.pathname.startsWith("/js/"))) ||
            (p.resourceType === "Stylesheet" &&
              resource.pathname.startsWith("/static/css/"))
          )
        )
          throw failure();
        if (!sites.has(resource.origin))
          sites.set(
            resource.origin,
            connectSite(
              resource,
              signal,
              budget,
              script
                ? "fiddle"
                : resource.hostname === "preview.builder.codes" &&
                    extras.includes("https://cdn.builder.codes")
                  ? "preview"
                  : target.hostname === "en.wikipedia.org"
                    ? "image"
                    : "page",
              scripts,
            ),
          );
      }
      const site = sites.get(resource.origin);
      if (!site) throw failure();
      const result = doc ? initial : await (await site).load(p.request.url);
      if (
        resource.origin !== target.origin &&
        target.hostname === "en.wikipedia.org" &&
        !result.contentType.startsWith("image/")
      )
        throw failure();
      if (
        resource.origin !== target.origin &&
        resource.hostname === "cdn.builder.io" &&
        !(
          p.resourceType === "Stylesheet"
            ? /^text\/css/i
            : /javascript|ecmascript/i
        ).test(result.contentType)
      )
        throw failure();
      await send("Fetch.fulfillRequest", {
        requestId,
        responseCode: result.status,
        responseHeaders: result.headers,
        body: result.body.toString("base64"),
      });
    } catch {
      denied++;
      await send("Fetch.failRequest", {
        requestId,
        errorReason: "BlockedByClient",
      }).catch(() => {});
    }
  }
  output.setEncoding("utf8");
  output.on("data", (part) => {
    buffer += part;
    if (buffer.length > 16 * 1024 * 1024) return close();
    let pos;
    while ((pos = buffer.indexOf("\0")) >= 0) {
      let msg;
      try {
        msg = JSON.parse(buffer.slice(0, pos));
      } catch {
        return close();
      }
      buffer = buffer.slice(pos + 1);
      if (msg?.id) {
        const callback = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) callback?.reject(failure());
        else callback?.resolve(msg.result);
      } else if (
        msg?.sessionId === sessionId &&
        msg?.method === "Fetch.requestPaused" &&
        msg.params?.request
      ) {
        if (++paused > 96) return close();
        void fulfill(msg.params).finally(() => paused--);
      } else if (msg?.method === "Page.loadEventFired") progress.loaded = true;
    }
  });
  const evaluate = async (expression: string) =>
    (await send("Runtime.evaluate", { expression, returnByValue: true })).result
      ?.value;
  try {
    const { targetId } = await send("Target.createTarget", {
      url: "about:blank",
    });
    primary = targetId;
    sessionId = (
      await send("Target.attachToTarget", { targetId, flatten: true })
    ).sessionId;
    await send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
    await send("Page.enable");
    await send("Page.navigate", { url: initial.url.href });
    for (let n = 0; n < 120 && !progress.loaded && !progress.done; n++)
      await delay(50, undefined, { signal });
    if (progress.first || progress.done) throw failure();
  } catch (e) {
    close();
    throw e;
  }
  async function paint(action: Gesture = { kind: "refresh" }) {
    if (action.kind === "scroll" && Number.isFinite(action.delta)) {
      await evaluate(
        "window.scrollBy(0," +
          Math.round(Math.min(2400, Math.max(-2400, action.delta))) +
          ")",
      );
    } else if (action.kind === "click" || action.kind === "drag") {
      const x = Math.round(action.x),
        y = Math.round(action.y);
      if (!(x >= 0 && x < width && y >= 0 && y < height)) throw failure();
      const link = await evaluate(
        "(()=>{const el=document.elementFromPoint(" +
          x +
          "," +
          y +
          ');const a=el?.closest("a[href]");if(a)return new URL(a.getAttribute("href"),document.baseURI).href;if(el?.closest("input,textarea,select,[contenteditable],form"))return "blocked";return null})()',
      );
      if (typeof link === "string" && link) return { link };
      const mouse = (type: string, x: number, y: number, buttons: number) =>
        send("Input.dispatchMouseEvent", {
          type,
          x,
          y,
          button: "left",
          buttons,
          clickCount: 1,
        });
      let endX = x,
        endY = y;
      if (action.kind === "drag") {
        endX = Math.round(action.endX);
        endY = Math.round(action.endY);
        if (!(endX >= 0 && endX < width && endY >= 0 && endY < height))
          throw failure();
      }
      await mouse("mouseMoved", x, y, 0);
      await mouse("mousePressed", x, y, 1);
      if (action.kind === "drag")
        for (let n = 1; n <= 12; n++)
          await mouse(
            "mouseMoved",
            x + ((endX - x) * n) / 12,
            y + ((endY - y) * n) / 12,
            1,
          );
      await mouse("mouseReleased", endX, endY, 0);
      await delay(90, undefined, { signal });
    }
    const title = await evaluate("document.title.slice(0,120)");
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    if (!data?.startsWith("iVBOR")) throw failure();
    const header = Buffer.from(data.slice(0, 40), "base64");
    if (header.readUInt32BE(16) !== width || header.readUInt32BE(20) !== height)
      throw failure();
    return {
      png: data,
      denied,
      width,
      height,
      title: typeof title === "string" ? title : target.hostname,
      url: initial.url.href,
    };
  }
  return { paint, close };
}
