import { requiredElement } from "./dom";
import type { Gesture } from "./online";
import { dependencies } from "./permissions";
type Frame =
  | { png: string; title: string; url: string; width: number; height: number }
  | { link: string };
export type Bridge = {
  trust(url: string, extra: boolean): Promise<void>;
  stop(id: number): Promise<void>;
  load(
    id: number,
    url: string,
    width: number,
    height: number,
  ): Promise<Frame | null>;
  input(id: number, action: Gesture): Promise<Frame | null>;
  security(): Promise<void>;
};
export function liveView(
  guide: Bridge,
  online: boolean,
  status: (s: string) => void,
  reset: () => void,
) {
  let deciding = false;
  const origins = new Set<string>();
  const modal = requiredElement<HTMLDialogElement>(document, "#trust");
  const forget = requiredElement<HTMLButtonElement>(document, "#forget");
  const notice = requiredElement<HTMLElement>(document, "#safety");
  requiredElement(notice, "button").onclick = () => void guide.security();
  if (online)
    requiredElement(notice, "span").textContent =
      "Only open trusted public sites. Never sign in or enter sensitive information.";
  const clear = () => {
    origins.clear();
    void guide.stop(-1);
    forget.hidden = true;
    reset();
    status("Site access cleared.");
  };
  forget.onclick = clear;
  async function request(input: string) {
    if (!online || modal.open || deciding) return null;
    let url;
    try {
      url = new URL(input.includes("://") ? input : "https://" + input);
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.port ||
        !url.hostname.includes(".") ||
        /^[\d.]+$/.test(url.hostname) ||
        input.length > 3072
      )
        throw Error();
    } catch {
      status("Enter a public HTTPS address without credentials.");
      return null;
    }
    requiredElement(document, "#notice").hidden = true;
    const extras = dependencies(url);
    const scope = [url.origin, ...extras].join(" ");
    if (!origins.has(scope)) {
      const label = requiredElement(modal, "label");
      const allow = requiredElement(label, "input");
      allow.checked = false;
      label.hidden = !extras.length;
      requiredElement(label, "span").textContent =
        (url.hostname === "en.wikipedia.org"
          ? "Wikipedia runs without external scripts. Also load images from "
          : "Also load public resources from ") +
        extras.map((x) => new URL(x).hostname).join(", ") +
        (extras.includes("https://cdn.builder.io")
          ? " (up to 64 MiB of additional scripts and styles)"
          : "");
      requiredElement(modal, "strong").textContent = url.origin;
      modal.returnValue = "";
      const proceed = new Promise<boolean>((resolve) =>
        modal.addEventListener(
          "close",
          () => resolve(modal.returnValue === "open"),
          { once: true },
        ),
      );
      deciding = true;
      modal.showModal();
      const approved = await proceed;
      deciding = false;
      if (!approved) return null;
      try {
        await guide.trust(url.href, allow.checked);
      } catch {
        status("Private, sensitive or unsupported address blocked.");
        return null;
      }
      origins.add(scope);
      origins.add(url.origin);
      forget.hidden = false;
    }
    if (document.activeElement instanceof HTMLInputElement)
      document.activeElement.blur();
    return url.href;
  }
  async function load(
    el: HTMLElement,
    id: number,
    url: string,
    valid: () => boolean,
    link: (href: string) => void,
    ready: (title: string, address: string) => void,
  ) {
    const width = Math.min(1800, Math.max(240, el.clientWidth)),
      height = Math.min(1200, Math.max(160, el.clientHeight));
    const note = document.createElement("div");
    note.className = "blood-note";
    note.textContent = "Opening " + new URL(url).hostname + " in Blood…";
    el.replaceChildren(note);
    el.inert = false;
    const frame = await guide
      .load(id, url, width, height)
      .catch(() => ({ error: "Could not reach the browser." }));
    if (!valid()) return;
    if (!frame || !("png" in frame)) {
      note.textContent =
        frame && "error" in frame
          ? frame.error
          : "Blood could not load this page. Check the address or try another public site. Private hosts and redirects to other sites are blocked.";
      ready("", url);
      return;
    }
    const img = new Image();
    img.draggable = false;
    img.className = "live-image";
    img.tabIndex = 0;
    function show(f: Extract<Frame, { png: string }>) {
      img.src = "data:image/png;base64," + f.png;
      img.alt = f.title || new URL(url).hostname;
    }
    show(frame);
    el.replaceChildren(img);
    ready(frame.title, frame.url);
    let busy = false,
      scroll = 0;
    const pending: Gesture[] = [];
    async function run(action: Gesture) {
      if (!valid()) return;
      if (busy) {
        if (action.kind !== "refresh") {
          if (pending.length < 24) pending.push(action);
          else status("Wait for the page to catch up.");
        }
        return;
      }
      busy = true;
      const result = await guide.input(id, action).catch(() => ({
        error: "Could not reach the page. Reload to reconnect.",
      }));
      busy = false;
      if (!valid()) return;
      if (!result || "error" in result) {
        status(
          result?.error ??
            "Blood stopped responding or the session expired. Reload to reconnect.",
        );
        return;
      }
      if ("link" in result) {
        if (result.link === "blocked")
          status("Forms and sign-ins are unavailable during testing.");
        else if (result.link.startsWith("https://")) {
          pending.length = 0;
          scroll = 0;
          link(result.link);
        } else status("Only public HTTPS links can open.");
      } else show(result);
      const next = pending.shift();
      if (next) void run(next);
      else if (scroll) flush();
    }
    function flush() {
      if (!busy && scroll) {
        const delta = scroll;
        scroll = 0;
        void run({ kind: "scroll", delta });
      }
    }
    let start: { x: number; y: number } | null = null;
    const point = (e: PointerEvent) => ({
      x: Math.max(
        0,
        Math.min(width - 1, (e.offsetX * width) / img.clientWidth),
      ),
      y: Math.max(
        0,
        Math.min(height - 1, (e.offsetY * height) / img.clientHeight),
      ),
    });
    img.onpointerdown = (e) => {
      if (e.button === 0) {
        img.setPointerCapture(e.pointerId);
        start = point(e);
      }
    };
    img.onpointercancel = () => {
      start = null;
    };
    img.onpointerup = (e) => {
      if (!start) return;
      const from = start,
        to = point(e);
      start = null;
      void run(
        Math.hypot(to.x - from.x, to.y - from.y) > 5
          ? { kind: "drag", ...from, endX: to.x, endY: to.y }
          : { kind: "click", ...from },
      );
    };
    img.onwheel = (e) => {
      e.preventDefault();
      scroll += e.deltaY;
      flush();
    };
    img.onkeydown = (e) => {
      const delta = (
        {
          ArrowDown: 80,
          ArrowUp: -80,
          PageDown: height * 0.8,
          PageUp: -height * 0.8,
          " ": height * 0.8,
        } as Record<string, number>
      )[e.key];
      if (delta) {
        e.preventDefault();
        scroll += delta;
        flush();
      }
    };
    for (const ms of [450, 1600, 5000, 8700])
      setTimeout(() => {
        if (valid() && !busy) void run({ kind: "refresh" });
      }, ms);
  }
  return { request, load, clear };
}
