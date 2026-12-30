// @effect-diagnostics globalTimers:off globalDate:off -- These functions run in the browser page, outside any Effect runtime.
import type { LocalWebMod } from "./types.ts";

// Both mods read Plannotator's own page and API. They run only when the page is the pinned 0.29.29
// bundle, so a different release shows no extra controls instead of a broken one.
export const plannotatorBundle = "/assets/index-DIFo67Wm.js";

export interface DraftAnnotation {
  readonly id: string;
  readonly blockId?: string;
  readonly startOffset?: number;
  readonly endOffset?: number;
  readonly type?: string;
}

// Two marks on the same words conflict when one deletes text the other still comments on, or when
// two deletions cut overlapping words. Comments may overlap each other freely.
export function annotationConflicts(
  annotations: readonly DraftAnnotation[],
): string[][] {
  const spans = annotations.filter(
    (a): a is Required<DraftAnnotation> =>
      typeof a.startOffset === "number" &&
      typeof a.endOffset === "number" &&
      typeof a.blockId === "string" &&
      Number.isInteger(a.startOffset) &&
      Number.isInteger(a.endOffset) &&
      a.startOffset < a.endOffset &&
      (a.type === "DELETION" || a.type === "COMMENT"),
  );
  const order = (id: string) =>
    Number(/^block-(\d+)$/.exec(id)?.[1] ?? Number.MAX_SAFE_INTEGER);
  const pairs: { ids: string[]; block: number; start: number }[] = [];
  for (let i = 0; i < spans.length; i++)
    for (let j = i + 1; j < spans.length; j++) {
      const a = spans[i];
      const b = spans[j];
      if (!a || !b) continue;
      if (
        a.blockId !== b.blockId ||
        (a.type !== "DELETION" && b.type !== "DELETION")
      )
        continue;
      if (a.startOffset >= b.endOffset || b.startOffset >= a.endOffset)
        continue;
      pairs.push({
        ids: [a.id, b.id],
        block: order(a.blockId),
        start: Math.min(a.startOffset, b.startOffset),
      });
    }
  return pairs
    .sort((x, y) => x.block - y.block || x.start - y.start)
    .map((pair) => pair.ids);
}

export interface MarkdownLink {
  readonly target: string;
  readonly start: number;
  readonly end: number;
}

// Source offsets of every link target outside code. Inline links and reference definitions both
// count, and the offsets index the Markdown the editor shows.
export function markdownLinks(source: string): MarkdownLink[] {
  const links: MarkdownLink[] = [];
  let fence = "";
  let offset = 0;
  for (const line of source.split("\n")) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker?.[1]?.startsWith(fence) && !marker[2]?.trim()) fence = "";
    } else if (
      marker?.[1] &&
      !(marker[1][0] === "`" && marker[2]?.includes("`"))
    ) {
      fence = marker[1];
    } else {
      const plain = line.replace(/(`+)[^`]*?\1/g, (code) =>
        " ".repeat(code.length),
      );
      const inline =
        /!?\[[^\]\n]*\]\(\s*<?([^()\s>]+(?:\([^()\s]*\)[^()\s>]*)*)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
      for (let hit = inline.exec(plain); hit; hit = inline.exec(plain)) {
        const target = hit[1];
        if (!target) continue;
        const from =
          offset + plain.indexOf(target, hit.index + hit[0].indexOf("](") + 2);
        links.push({ target, start: from, end: from + target.length });
      }
      const reference = /^ {0,3}\[[^\]\n]+\]:\s*<?(\S+?)>?(?:\s|$)/.exec(plain);
      if (reference?.[1]) {
        const from =
          offset + plain.indexOf(reference[1], reference[0].indexOf("]:") + 2);
        links.push({
          target: reference[1],
          start: from,
          end: from + reference[1].length,
        });
      }
    }
    offset += line.length + 1;
  }
  return links;
}

// GitHub-style heading ids, which is what an author means by `#some-heading`.
export function headingSlugs(source: string): Set<string> {
  const slugs = new Set<string>();
  const seen = new Map<string, number>();
  let fence = "";
  for (const line of source.split("\n")) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker?.[1]?.startsWith(fence) && !marker[2]?.trim()) fence = "";
      continue;
    }
    if (marker?.[1] && !(marker[1][0] === "`" && marker[2]?.includes("`"))) {
      fence = marker[1];
      continue;
    }
    const heading = /^ {0,3}#{1,6}\s+(.*?)(?:\s+#+)?\s*$/.exec(line);
    if (!heading?.[1]) continue;
    const base = heading[1]
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[`*_~]/g, "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .replace(/\s/g, "-");
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    slugs.add(count ? base + "-" + count : base);
  }
  return slugs;
}

export interface DeadLink extends MarkdownLink {
  readonly kind: "anchor" | "file";
}

// Local targets only: a `#heading` that no heading produces, and a relative file path. The page
// asks Plannotator whether each file exists, so this returns the paths still to check.
export function localLinks(source: string): {
  dead: DeadLink[];
  files: { path: string; link: MarkdownLink }[];
} {
  const slugs = headingSlugs(source);
  const dead: DeadLink[] = [];
  const files: { path: string; link: MarkdownLink }[] = [];
  for (const link of markdownLinks(source)) {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(link.target)) continue;
    if (link.target.startsWith("#")) {
      let id = link.target.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        id = link.target.slice(1);
      }
      if (id && !slugs.has(id.toLowerCase()))
        dead.push({ ...link, kind: "anchor" });
    } else {
      const path = link.target.replace(/[?#].*$/, "");
      if (path && !path.startsWith("/")) files.push({ path, link });
    }
  }
  return { dead, files };
}

interface PageCore {
  readonly asset: string;
  readonly conflicts: typeof annotationConflicts;
  readonly local: typeof localLinks;
}

// The gateway serves these functions in Plannotator's page, outside Electron's module scope, so
// each carries everything it needs. They return a function that removes every handler.
function installOverlaps(doc: Document, win: Window, core: PageCore) {
  if (!doc.querySelector('script[src="' + core.asset + '"]')) return () => {};
  const mark = "data-anw-overlap";
  let pairs: string[][] = [];
  let at = -1;
  let button: HTMLButtonElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let gone = false;
  const disposed = () => gone;

  async function read() {
    try {
      const reply = await win.fetch("/api/draft");
      if (!reply.ok || reply.status === 204) return [];
      const draft = await reply.json();
      return core.conflicts(
        Array.isArray(draft?.annotations) ? draft.annotations : [],
      );
    } catch {
      return pairs;
    }
  }

  function clear() {
    for (const node of Array.from(doc.querySelectorAll("[" + mark + "]")))
      node.removeAttribute(mark);
  }

  function paint() {
    if (disposed()) return;
    const heading = doc.querySelector("aside[data-annotation-panel] h2");
    const header =
      heading?.closest(".justify-between") ??
      heading?.parentElement?.parentElement;
    if (!pairs.length || !header) {
      button?.remove();
      button = undefined;
      // Closing the annotations panel hides the control, not the remaining conflicts.
      if (!pairs.length) at = -1;
      return;
    }
    if (!button?.isConnected) {
      button = doc.createElement("button");
      button.type = "button";
      button.setAttribute("data-anw-overlap-check", "");
      button.addEventListener("click", () => void jump());
      header.append(button);
    }
    const label = "Check overlaps · " + pairs.length;
    if (button.textContent !== label) button.textContent = label;
    button.title = "Jump between edits to the same words";
  }

  async function refresh() {
    pairs = await read();
    paint();
  }

  async function jump() {
    pairs = await read();
    paint();
    if (!pairs.length || disposed()) return;
    at = (at + 1) % pairs.length;
    clear();
    const pair = pairs[at];
    if (!pair) return;
    // Live edits share highlight ids on a single mark. Restored annotations
    // nest marks instead. Underline the shared words without boxing each fragment.
    let first: HTMLElement | undefined;
    let shared: HTMLElement | undefined;
    for (const node of doc.querySelectorAll<HTMLElement>(
      "mark[data-highlight-id], mark[data-bind-id]",
    )) {
      const ids = [
        node.dataset.highlightId,
        ...(node.dataset.highlightIdExtra?.split(";") ?? []),
      ];
      for (
        let markNode: HTMLElement | null = node;
        markNode;
        markNode =
          markNode.parentElement?.closest<HTMLElement>("mark[data-bind-id]") ??
          null
      ) {
        if (markNode.dataset.bindId) ids.push(markNode.dataset.bindId);
      }
      if (!pair.some((id) => ids.includes(id))) continue;
      first ??= node;
      if (pair.every((id) => ids.includes(id))) {
        node.setAttribute(mark, "");
        shared ??= node;
      }
    }
    for (const card of doc.querySelectorAll<HTMLElement>(
      "[data-annotation-id]",
    )) {
      if (card.dataset.annotationId && pair.includes(card.dataset.annotationId))
        card.setAttribute(mark, "");
    }
    (shared ?? first)?.scrollIntoView({
      block: "center",
      behavior: win.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape") clear();
  }

  function later() {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => void refresh(), 900);
  }

  const observer = new MutationObserver((records) => {
    if (
      records.some(
        (record) =>
          !button ||
          !(
            record.target === button ||
            button.contains(record.target) ||
            [...record.addedNodes, ...record.removedNodes].includes(button)
          ),
      )
    )
      later();
  });
  observer.observe(doc.body, { childList: true, subtree: true });
  doc.addEventListener("keydown", onKey, true);
  later();
  return () => {
    gone = true;
    if (timer !== undefined) clearTimeout(timer);
    observer.disconnect();
    doc.removeEventListener("keydown", onKey, true);
    clear();
    button?.remove();
  };
}

function installAnchors(doc: Document, win: Window, core: PageCore) {
  if (!doc.querySelector('script[src="' + core.asset + '"]')) return () => {};
  let dead: DeadLink[] = [];
  // Set while a jump is on screen. Opened is true when the jump had to switch to the editor, so
  // Escape can put the reading view back.
  let marked = false;
  let opened = false;
  let at = -1;
  let button: HTMLButtonElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let gone = false;
  const disposed = () => gone;

  interface EditorView {
    state: { doc: { toString(): string } };
    dispatch(spec: unknown): void;
    focus(): void;
  }
  function editor() {
    const content = doc.querySelector(".cm-content") as
      | (Element & { cmTile?: { root?: { view?: EditorView } } })
      | null;
    return content?.cmTile?.root?.view;
  }

  async function source() {
    const view = editor();
    if (view) return view.state.doc.toString();
    try {
      const reply = await win.fetch("/api/plan");
      const plan = reply.ok ? await reply.json() : undefined;
      return typeof plan?.plan === "string" ? (plan.plan as string) : "";
      // coercion-ok: Without an editor or readable plan there are no links to check.
    } catch {
      return "";
    }
  }

  async function read() {
    const { dead: anchors, files } = core.local(await source());
    const found = [...anchors];
    if (files.length) {
      try {
        const reply = await win.fetch("/api/doc/exists", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paths: [...new Set(files.map((file) => file.path))],
          }),
        });
        const results = reply.ok ? (await reply.json())?.results : undefined;
        for (const file of files)
          if (results?.[file.path]?.status === "missing")
            found.push({ ...file.link, kind: "file" });
        // coercion-ok: Retain anchor results without treating an offline file as missing.
      } catch {}
    }
    return found.sort((a, b) => a.start - b.start);
  }

  function paint() {
    if (disposed()) return;
    const row = doc.querySelector("[data-sticky-actions]");
    if (!dead.length || !row) {
      button?.remove();
      button = undefined;
      // Edit temporarily unmounts the toolbar. Escape returns to the next link.
      if (!dead.length) at = -1;
      return;
    }
    if (!button?.isConnected) {
      button = doc.createElement("button");
      button.type = "button";
      button.className = row.querySelector("button")?.className ?? "";
      button.setAttribute("data-anw-anchor-check", "");
      button.addEventListener("click", () => void jump());
      row.append(button);
    }
    const label = "Check anchors · " + dead.length;
    if (button.textContent !== label) button.textContent = label;
    button.title = "Jump to a link that goes nowhere";
  }

  async function refresh() {
    dead = await read();
    paint();
  }

  async function jump() {
    dead = await read();
    paint();
    if (!dead.length || disposed()) return;
    if (!editor()) {
      Array.from(doc.querySelectorAll("button"))
        .find((node) => node.textContent.trim() === "Edit")
        ?.click();
      for (let wait = 0; wait < 20 && !editor(); wait++)
        await new Promise((resolve) => setTimeout(resolve, 100));
      opened = !!editor();
    }
    const view = editor();
    if (!view) return;
    dead = await read();
    paint();
    if (!dead.length) return;
    at = (at + 1) % dead.length;
    const link = dead[at];
    if (!link || disposed()) return;
    view.dispatch({
      selection: { anchor: link.start, head: link.end },
      scrollIntoView: true,
    });
    view.focus();
    marked = true;
  }

  // The view switch has its own Done button, beside Wide and Focus. The header's Done sends the
  // review, so it is never the one clicked.
  function leave() {
    if (!marked) return;
    marked = false;
    if (!opened) return;
    opened = false;
    const modes = Array.from(doc.querySelectorAll("button")).find(
      (node) => node.textContent.trim() === "Wide",
    )?.parentElement;
    Array.from(modes?.querySelectorAll("button") ?? [])
      .find((node) => node.textContent.trim() === "Done")
      ?.click();
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === "Escape") leave();
  }

  function later() {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => void refresh(), 1200);
  }

  const observer = new MutationObserver((records) => {
    if (
      records.some(
        (record) =>
          !button ||
          !(
            record.target === button ||
            button.contains(record.target) ||
            [...record.addedNodes, ...record.removedNodes].includes(button)
          ),
      )
    )
      later();
  });
  observer.observe(doc.body, { childList: true, subtree: true });
  doc.addEventListener("keydown", onKey, true);
  doc.addEventListener("input", later, true);
  later();
  return () => {
    gone = true;
    if (timer !== undefined) clearTimeout(timer);
    observer.disconnect();
    doc.removeEventListener("keydown", onKey, true);
    doc.removeEventListener("input", later, true);
    marked = false;
    button?.remove();
  };
}

const style = String.raw`
[data-anw-overlap-check] {
  margin-inline-start: auto;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  line-height: 18px;
  color: var(--muted-foreground);
  background: transparent;
  cursor: pointer;
}
[data-anw-overlap-check]:hover, [data-anw-overlap-check]:focus-visible {
  color: var(--foreground);
  background: var(--muted);
}
[data-anw-overlap-check]:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 1px;
}
mark[data-anw-overlap] {
  box-shadow: 0 2px var(--primary);
}
[data-annotation-id][data-anw-overlap] {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
}
`;

// The helpers are plain declarations, so one wrapper lets each installer call them by name.
const helpers = [annotationConflicts, markdownLinks, headingSlugs, localLinks]
  .map((fn) => fn.toString())
  .join("\n");

function script(
  install: (doc: Document, win: Window, core: PageCore) => () => void,
) {
  const core = `{asset:${JSON.stringify(plannotatorBundle)},conflicts:annotationConflicts,local:localLinks}`;
  return `(function(){${helpers}\nreturn (${install})(document,window,${core});})();`;
}

export const plannotatorMods: readonly LocalWebMod[] = [
  {
    id: "check-overlaps",
    name: "Check overlaps",
    description:
      "Jump between edits that touch the same words before you send feedback.",
    style,
    script: script(installOverlaps),
  },
  {
    id: "check-anchors",
    name: "Check anchors",
    description:
      "Jump from a link that goes nowhere to its place in the Markdown.",
    script: script(installAnchors),
  },
];

// Install each pinned observer once per document. Adding a sibling must leave the
// current selection, editor, annotation draft and existing observers alone.
export function updatePlannotatorMods(enabled: readonly LocalWebMod[]) {
  const selected = plannotatorMods.filter((mod) => enabled.includes(mod));
  return `(() => {
    if (!document.querySelector('script[src="${plannotatorBundle}"]')) return [];
    const mounted = window.__anReviewMods ??= new Map();
    const selected = ${JSON.stringify(selected.map((mod) => mod.id))};
    for (const [id, dispose] of mounted) {
      if (selected.includes(id)) continue;
      dispose();
      mounted.delete(id);
    }
    ${selected
      .map(
        (mod) => `if (!mounted.has("${mod.id}")) {
      const dispose = ${mod.script}
      if (typeof dispose === "function") mounted.set("${mod.id}", dispose);
    }`,
      )
      .join("\n")}
    let style = document.getElementById("an-review-mod-style");
    if (mounted.has("check-overlaps") && !style) {
      style = document.createElement("style");
      style.id = "an-review-mod-style";
      style.textContent = ${JSON.stringify(style)};
      document.head.append(style);
    } else if (!mounted.has("check-overlaps")) style?.remove();
    return [...mounted.keys()];
  })()`;
}

// Run in the guest's isolated world. Only the pinned app's own controls persist the preference.
async function setTextSize(doc: Document, bundle: string, value: number) {
  const trigger = doc.querySelector<HTMLButtonElement>(
    'header[data-app-header] button[aria-label="Options"][aria-expanded="false"]',
  );
  const dialogSelector =
    '[role="dialog"][aria-labelledby="plannotator-settings-title"]';
  const existing = doc.querySelector<HTMLElement>(dialogSelector);
  if (
    !trigger ||
    !doc.querySelector(`script[src="${bundle}"]`) ||
    !doc.querySelector("[data-doc-text-root]") ||
    doc.querySelector(
      '[role="dialog"]:not([aria-labelledby="plannotator-settings-title"]),[data-pn-dismissable-popover]',
    ) ||
    doc.activeElement?.matches("input,textarea,[contenteditable=true]") ||
    doc.getSelection()?.isCollapsed === false
  )
    return false;
  const interaction = { interrupted: false };
  const stop = () => {
    interaction.interrupted = true;
  };
  const deadline = Date.now() + 1500;
  const ready = () =>
    !interaction.interrupted &&
    !doc.hidden &&
    trigger.isConnected &&
    Date.now() < deadline;
  const click = async (button?: HTMLButtonElement | null) => {
    if (!button || button.disabled || !ready()) return false;
    button.click();
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
    return ready();
  };
  const named = (
    parent: Element | null | undefined,
    selector: string,
    name: string,
  ) =>
    Array.from(
      parent?.querySelectorAll<HTMLButtonElement>(selector) ?? [],
    ).find((b) => b.textContent.trim() === name && b.checkVisibility());
  let dialog = existing;
  doc.addEventListener("pointerdown", stop, true);
  doc.addEventListener("keydown", stop, true);
  try {
    if (!dialog) {
      if (!(await click(trigger))) return false;
      const menu = trigger.parentElement?.querySelector(
        "[data-pn-dismissable-popover]",
      );
      if (!(await click(named(menu, "button", "Settings")))) return false;
      dialog = doc.querySelector(dialogSelector);
      if (!dialog || !(await click(named(dialog, "nav button", "Display"))))
        return false;
    }
    const group = dialog.querySelector(
      '[data-document-text-size-setting] [role="group"][aria-labelledby="document-text-size-label"]',
    );
    const button = named(group, "button[aria-pressed]", String(value));
    if (
      !button ||
      (button.getAttribute("aria-pressed") !== "true" && !(await click(button)))
    )
      return false;
    const root = doc.documentElement;
    const scale = root.style.getPropertyValue("--doc-text-scale");
    return (
      ready() &&
      button.isConnected &&
      button.getAttribute("aria-pressed") === "true" &&
      (value === 15
        ? !root.hasAttribute("data-doc-text-size") && !scale
        : root.dataset.docTextSize === String(value) &&
          Number(scale) === value / 15)
    );
  } finally {
    doc.removeEventListener("pointerdown", stop, true);
    doc.removeEventListener("keydown", stop, true);
    if (!interaction.interrupted && !existing) {
      if (dialog?.isConnected)
        dialog
          .querySelector<HTMLButtonElement>(
            'button[aria-label="Close settings"]',
          )
          ?.click();
      else if (trigger.getAttribute("aria-expanded") === "true")
        trigger.click();
    }
  }
}

export function plannotatorTextSizeScript(value: number) {
  return `(${setTextSize})(document,${JSON.stringify(plannotatorBundle)},${JSON.stringify(value)})`;
}
