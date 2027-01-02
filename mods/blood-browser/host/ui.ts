import { editor } from "./article";
import { requiredElement } from "./dom";
import { liveView, type Bridge } from "./liveView";
import { links as pages } from "./pages";
type Entry = {
  url: string;
  title: string;
  importId?: string;
  folder?: string[];
  visitedAt?: number;
};
type Visit = { url: string; expanded: boolean; scroll: number };
type Tab = { id: string; stack: Visit[]; at: number };
type Frame = {
  png: string;
  width: number;
  height: number;
  text: string;
  title: string;
  buttons: { label: string; id: string; box: DOMRect }[];
};
type Guide = Bridge &
  Parameters<typeof editor>[0] & {
    init(): Promise<{
      layouts: string[];
      variant: string;
      online: boolean;
      managed: boolean;
    }>;
    render(
      pane: number,
      url: string,
      width: number,
      expanded: boolean,
      click: string | null,
    ): Promise<Frame | { error: string } | null>;
    listen(
      action: (type: string, value: string) => void,
      request: (op: string, target: string) => unknown,
    ): void;
  };
const guide = (window as Window & typeof globalThis & { guide: Guide }).guide;
const { layouts, variant, online, managed } = await guide.init();
const root = requiredElement<HTMLElement>(document, "#layout");
const notice = requiredElement<HTMLElement>(document, "#notice");
const reader = requiredElement<HTMLDialogElement>(document, "#reader");
let noticeId = 0;
function status(message: string) {
  notice.hidden = false;
  notice.textContent = message;
  clearTimeout(noticeId);
  noticeId = window.setTimeout(() => (notice.hidden = true), 4200);
}
function read<T>(name: string, initial: T): T {
  const stored = localStorage.getItem(name);
  if (!stored) return initial;
  try {
    return JSON.parse(stored);
  } catch {
    status("Could not read saved data.");
    return initial;
  }
}
const home = pages[0].url;
const visit = (url: string): Visit => ({ url, expanded: false, scroll: 0 });
const makeTab = (url: string): Tab => ({
  id: crypto.randomUUID(),
  stack: [visit(url)],
  at: 0,
});

const page = (url: string) => pages.find((p) => p.url === url);
const titles = new Map<string, string>();
function entry(url: string) {
  return page(url) ?? { url, title: titles.get(url) || new URL(url).hostname };
}
function safeTab(t: Tab) {
  const stack = t.stack.filter((v) => page(v.url));
  return {
    ...t,
    stack: stack.length ? stack : [visit(home)],
    at: Math.max(
      0,
      t.stack.slice(0, t.at + 1).filter((v) => page(v.url)).length - 1,
    ),
  };
}
const web = liveView(guide, online, status, () => {
  titles.clear();
  for (const t of [...tabs, ...closed]) Object.assign(t, safeTab(t));
  changed();
});
async function openWeb(input: string, t: Tab) {
  if (!online) return unsupported();
  const at = current(t);
  const url = await web.request(input);
  if (!url || active() !== t || current(t) !== at) return;
  go(url);
}

const current = (t: Tab) => t.stack[t.at];
const initial = makeTab(home);
const state = read("session.v1", {
  tabs: [initial],
  activeId: initial.id,
  closed: [] as Tab[],
});
const { tabs, closed } = state;
function active() {
  const tab = tabs.find((t) => t.id === state.activeId);
  if (!tab) throw new Error("Missing active tab");
  return tab;
}
const library = read("library.v1", {
  bookmarks: [] as Entry[],
  history: [] as Entry[],
});
const listeners = new Set<(s: ReturnType<typeof snapshot>) => void>();
const panes = [0, 1].map(() => {
  const el = document.createElement("section");
  el.className = "blood-page";
  return { el, id: "", key: "", seq: 0, busy: false, text: "" };
});
let secondary: string | null = null;
let revision = crypto.randomUUID();
function snapshot() {
  return {
    tabs: tabs.map((t) => ({
      ...entry(current(t).url),
      id: t.id,
      canGoBack: t.at > 0,
      canGoForward: t.at < t.stack.length - 1,
      loading: panes.some((p) => p.busy && p.id === t.id),
    })),
    activeId: state.activeId,
    ...structuredClone(library),
    pages: structuredClone(pages),
  };
}
const emit = () => {
  for (const fn of listeners) fn(snapshot());
};
function saveSession() {
  try {
    localStorage.setItem(
      "session.v1",
      JSON.stringify({
        ...state,
        tabs: tabs.map(safeTab),
        closed: closed.map(safeTab),
      }),
    );
  } catch {
    status("Could not save tabs. Close some tabs and try again.");
  }
}
function setEntries(key: keyof typeof library, entries: Entry[]) {
  const value = JSON.stringify({ ...library, [key]: entries });
  if (
    entries.length > 10000 ||
    new TextEncoder().encode(value).length > 2 * 1024 * 1024
  )
    throw Error("Library is full");
  localStorage.setItem("library.v1", value);
  library[key] = structuredClone(entries);
  emit();
}
function remember(url: string) {
  const visited = page(url);
  if (!visited) return;
  const history = [
    { ...visited, visitedAt: Date.now() },
    ...library.history,
  ].slice(0, 10000);
  try {
    setEntries("history", history);
  } catch {
    status("History is full.");
  }
}
function changed() {
  revision = crypto.randomUUID();
  reader.close();
  saveSession();
  void draw(0);
  void draw(1);
  emit();
}
function unsupported() {
  status(
    "Offline edition. Open Field Guide, Garden, Studio or Notes from the Offline menu.",
  );
}
function navigate(url: string) {
  if (!page(url)) {
    void openWeb(url, active());
    return;
  }
  go(url);
}
function go(url: string) {
  const t = active();
  t.stack.splice(t.at + 1, Infinity, visit(url));
  if (t.stack.length > 100) t.stack.shift();
  t.at = t.stack.length - 1;
  changed();
  remember(url);
}
function step(delta: number) {
  const t = active();
  if (t.stack[t.at + delta]) {
    t.at += delta;
    changed();
  }
}
const host = {
  online,
  viewport: panes[0].el,
  splitViewport: panes[1].el,
  getState: snapshot,
  subscribe(fn: (state: ReturnType<typeof snapshot>) => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  newTab(url = home) {
    if (!page(url)) {
      if (!online) {
        unsupported();
        return state.activeId;
      }
      const t = makeTab(home);
      tabs.push(t);
      state.activeId = t.id;
      changed();
      void openWeb(url, t);
      return t.id;
    }
    const t = makeTab(url);
    tabs.push(t);
    state.activeId = t.id;
    changed();
    remember(url);
    return t.id;
  },
  activate(id: string) {
    if (id !== state.activeId && tabs.some((t) => t.id === id)) {
      state.activeId = id;
      changed();
    }
  },
  close(id: string) {
    const i = tabs.findIndex((t) => t.id === id);
    if (i < 0) return;
    closed.unshift(...tabs.splice(i, 1));
    closed.length = Math.min(20, closed.length);
    if (!tabs.length) tabs.push(makeTab(home));
    if (state.activeId === id)
      state.activeId = tabs[Math.min(i, tabs.length - 1)].id;
    changed();
  },
  reopen() {
    const t = closed.shift();
    if (t) {
      tabs.push(t);
      state.activeId = t.id;
      changed();
    }
  },
  move(id: string, index: number) {
    const i = tabs.findIndex((t) => t.id === id);
    if (i >= 0) {
      tabs.splice(Math.max(0, index), 0, ...tabs.splice(i, 1));
      saveSession();
      emit();
    }
  },
  navigate,
  back: () => step(-1),
  forward: () => step(1),
  reload() {
    current(active()).expanded = false;
    panes[0].key = "";
    changed();
  },
  split(id: string | null) {
    if (id !== secondary) {
      secondary = id;
      void draw(1);
    }
  },
  setHistory: (entries: Entry[]) => setEntries("history", entries),
  setBookmarks: (entries: Entry[]) => setEntries("bookmarks", entries),
  toggleBookmark(url: string, title: string) {
    if (!page(url)) return;
    const list = library.bookmarks;
    try {
      setEntries(
        "bookmarks",
        list.some((x) => x.url === url)
          ? list.filter((x) => x.url !== url)
          : [...list, { url, title }],
      );
    } catch {
      status("Bookmarks are full.");
    }
  },
};
export type Host = typeof host;
async function draw(index: number, click: string | null = null) {
  const pane = panes[index],
    el = pane.el;
  const t = index ? tabs.find((t) => t.id === secondary) : active();
  if (!t || !el.isConnected) {
    if (online) void guide.stop(index);
    pane.seq++;
    pane.key = "";
    pane.text = "";
    pane.busy = false;
    el.replaceChildren();
    return;
  }
  const v = current(t),
    width = Math.max(320, Math.min(1800, el.clientWidth));
  const key = [
    t.id,
    t.at,
    v.url,
    width,
    v.expanded,
    ...(page(v.url) ? [] : [el.clientHeight]),
  ].join(":");
  if (!click && key === pane.key) return;
  const seq = ++pane.seq;
  if (
    pane.id !== t.id ||
    !pane.key.startsWith([t.id, t.at, v.url].join(":") + ":")
  ) {
    el.replaceChildren();
    el.scrollTop = 0;
  }
  pane.busy = true;
  pane.id = t.id;
  pane.text = "";
  pane.key = key;
  el.inert = true;
  if (!index) {
    revision = crypto.randomUUID();
    reader.close();
  }

  if (online && !page(v.url)) {
    const valid = () => pane.seq === seq && el.isConnected;
    await web.load(
      el,
      index,
      v.url,
      valid,
      (href) => {
        if (index) host.activate(t.id);
        navigate(href);
      },
      (title, finalUrl) => {
        if (!valid()) return;
        pane.busy = false;
        if (title) titles.set(v.url, title.slice(0, 120));
        if (finalUrl !== v.url) {
          v.url = finalUrl;
          pane.key = [
            t.id,
            t.at,
            v.url,
            width,
            v.expanded,
            el.clientHeight,
          ].join(":");
          if (title) titles.set(finalUrl, title);
        }
        emit();
      },
    );
    return;
  }
  if (online) void guide.stop(index);
  const frame = await guide
    .render(index, v.url, width, v.expanded, click)
    .catch(() => ({ error: "Could not reach the page renderer." }));
  if (pane.seq !== seq) return;
  pane.busy = false;
  el.inert = false;
  if (!frame || "error" in frame) {
    const note = document.createElement("div");
    note.className = "blood-note";
    note.textContent = (frame?.error ?? "Rendering canceled.") + " ";
    const retry = document.createElement("button");
    retry.textContent = "Try again";
    retry.onclick = () => {
      pane.key = "";
      void draw(index);
    };
    note.append(retry);
    el.replaceChildren(note);
    emit();
    return;
  }
  if (click && page(frame.title)) {
    pane.key = "";
    navigate(frame.title);
    return;
  }
  v.expanded = frame.buttons.some(
    (b) => b.id === "read" && b.label === "Show less",
  );
  pane.key = [t.id, t.at, v.url, width, v.expanded].join(":");
  pane.text = frame.text;
  const paper = document.createElement("div");
  paper.className = "blood-paper";
  paper.style.width = width + "px";
  const img = new Image(frame.width, frame.height);
  img.alt = frame.text;
  img.draggable = false;
  img.src = "data:image/png;base64," + frame.png;
  paper.append(img);
  for (const { box, id, label } of frame.buttons) {
    const hit = document.createElement("button");
    hit.className = "blood-hit";
    hit.setAttribute("aria-label", label);
    hit.dataset.action = id;
    Object.assign(hit.style, {
      left: (100 * box.x) / frame.width + "%",
      top: (100 * box.y) / frame.height + "%",
      width: (100 * box.width) / frame.width + "%",
      height: (100 * box.height) / frame.height + "%",
    });
    hit.onclick = () => {
      if (pane.seq !== seq) return;
      if (index) host.activate(t.id);
      void draw(0, id);
    };
    paper.append(hit);
  }
  el.replaceChildren(paper);
  el.scrollTop = v.scroll;
  if (click === "read") {
    paper
      .querySelector<HTMLElement>("[data-action=read]")
      ?.focus({ preventScroll: true });
    if (v.expanded) el.scrollTop = el.scrollHeight;
  }
  saveSession();
  emit();
}
panes.forEach(({ el }, i) => {
  new ResizeObserver(() => void draw(i)).observe(el);
  el.onscroll = () => {
    const p = panes[i],
      t = tabs.find((t) => t.id === p.id);
    if (t && !p.busy) current(t).scroll = el.scrollTop;
  };
});
window.addEventListener("pagehide", saveSession);
let cleanup: (() => void) | undefined;
let style: HTMLLinkElement | undefined;
let mode = "";
let switchCount = 0;
async function layout(id: string) {
  const serial = ++switchCount;
  if (!layouts.includes(id) || id === mode) return;
  const modulePath = "./" + id + ".js";
  const mod = await import(modulePath);
  if (serial !== switchCount) return;
  cleanup?.();
  root.replaceChildren();
  secondary = null;
  mode = id;
  style?.remove();
  style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = id + ".css";
  document.head.append(style);
  cleanup = mod.mount(root, host);
  localStorage.setItem("layout", id);
  changed();
}
const article = editor(guide);
window.addEventListener(
  "keydown",
  (e) => {
    if (
      e.metaKey &&
      !e.altKey &&
      !e.ctrlKey &&
      !document.querySelector("dialog[open]")
    ) {
      if (e.code === "KeyL" && !e.shiftKey) {
        e.preventDefault();
        window.dispatchEvent(new Event("blood-focus-location"));
      }
      if (e.code === "KeyE" && e.shiftKey) {
        e.preventDefault();
        article.open();
      }
    }
  },
  { capture: true },
);
guide.listen(
  (type, value) => {
    if (type === "status") {
      status(value);
      return;
    }
    if (document.querySelector("dialog[open]")) return;
    if (type === "article") article.open();
    if (type === "location")
      window.dispatchEvent(new Event("blood-focus-location"));
    if (type === "go") navigate(value);
    if (type === "layout") void layout(value);

    if (type === "text" && panes[0].text) {
      requiredElement(reader, "article").textContent = panes[0].text;
      reader.showModal();
    }
  },
  async (op, target) => {
    if (
      !page(current(active()).url) ||
      document.querySelector("dialog[open]") ||
      !panes[0].text ||
      panes[0].busy
    )
      return { error: "Page unavailable" };
    if (op === "inspect")
      return {
        url: current(active()).url,
        text: panes[0].text,
        target: revision,
      };
    if (target !== revision) return { error: "Target changed" };
    if (op === "next" || op === "read") await draw(0, op);
    else if (op === "back" || op === "forward") {
      const tab = active();
      if (!page(tab.stack[tab.at + (op === "back" ? -1 : 1)]?.url))
        return { error: "Page unavailable" };
      host[op]();
    } else navigate("blood://" + op);
    return { url: current(active()).url };
  },
);
const selected = managed ? variant : localStorage.getItem("layout") || variant;
await layout(layouts.includes(selected) ? selected : "default");
