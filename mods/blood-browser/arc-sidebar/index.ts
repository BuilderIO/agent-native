import { button, dialogs, el, mark, type Choice } from "./controls";
import { icon, type Icon } from "./icons";
import {
  key,
  readLibrary,
  reconcile,
  visible,
  type Entry,
  type Host,
  type Kind,
  type Library,
  type Page,
} from "./model";

const tints = ["Iris", "Lagoon", "Apricot", "Rose", "Slate"];
const symbols: Icon[] = ["home", "briefcase", "planet", "leaf", "star"];
const symbol = (n: number) => symbols[n % symbols.length];
const point = (e: MouseEvent) => new DOMRect(e.clientX, e.clientY);
const anchor = (e: MouseEvent) =>
  (e.currentTarget as HTMLElement).getBoundingClientRect();
const choice = (
  title: string,
  glyph: Icon,
  run: () => void,
  hint = "",
): Choice => ({ title, glyph, run, hint });

export function mount(root: HTMLElement, host: Host) {
  const frame = el("div", "a-frame");
  const bar = el("aside", "a-rail");
  bar.setAttribute("aria-label", "Sidebar");
  const canvas = el("div", "a-canvas");
  const side = el("div", "a-secondary");
  const reveal = button(
    "Show Sidebar",
    "layout-sidebar",
    () => {
      if (compact()) frame.classList.add("a-peek");
      else toggle(false);
    },
    "a-reveal",
  );
  const notice = el("div", "a-notice");
  notice.setAttribute("role", "status");
  const { search, dialog, menu, rename } = dialogs(frame, host.online);
  canvas.append(host.viewport);
  frame.append(bar, canvas, reveal, notice);
  root.append(frame);
  let state = host.getState();
  let book: Library;
  let saving = true;
  try {
    book = readLibrary(state.pages);
  } catch {
    saving = false;
    notice.textContent =
      "Sidebar data could not be read. Changes are temporary.";
    book = {
      spaces: [{ name: "Personal", tint: 0 }],
      items: [],
      current: 0,
      hidden: false,
      width: 246,
      appearance: "system",
    };
  }
  let splitId: string | null = null;
  let pending = 0;
  let dragged: Entry | undefined;
  let lastSaved = "";
  const events = new AbortController();
  const { signal } = events;
  function active() {
    const tab = state.tabs.find((t) => t.id === state.activeId);
    if (!tab) throw new Error("Missing active tab");
    return tab;
  }
  function selected() {
    const item = book.items.find((e) => e.id === state.activeId);
    if (!item) throw new Error("Missing active sidebar item");
    return item;
  }
  const tab = (item: Entry) => state.tabs.find((t) => t.id === item.id);
  const url = (item: Entry) => tab(item)?.url ?? item.url;
  const local = (address: string) =>
    address.startsWith("blood://") &&
    state.pages.some((page) => page.url === address);
  // A local pin can temporarily show a remote page, then return to its original URL.
  const temporaryNames = new WeakMap<Entry, string>();
  const title = (item: Entry) =>
    temporaryNames.get(item) ||
    item.name ||
    tab(item)?.title ||
    state.pages.find((p) => p.url === item.url)?.title ||
    item.url;
  const group = (kind: Kind) => visible(book, kind);
  const ordered = () => [
    ...group("favorite"),
    ...group("pin"),
    ...group("today"),
  ];
  const here = () => book.spaces[book.current];
  function save() {
    if (!saving) return;
    const value = JSON.stringify({
      ...book,
      items: book.items.filter((item) => local(item.url)),
    });
    if (value === lastSaved) return;
    try {
      localStorage.setItem(key, value);
      lastSaved = value;
    } catch {
      notice.textContent = "Could not save sidebar changes on this device.";
    }
  }
  function update() {
    const previous = state.activeId;
    state = host.getState();
    reconcile(book, state);
    if (splitId && !state.tabs.some((t) => t.id === splitId)) split(null);
    if (splitId === state.activeId) {
      if (previous !== splitId && state.tabs.some((t) => t.id === previous)) {
        canvas.classList.toggle("a-swap");
        split(previous);
      } else split(null);
    }
    render();
    save();
  }
  // A single command can change both the host's active tab and the Space it belongs to.
  function batch(run: () => void) {
    pending++;
    try {
      run();
    } finally {
      if (--pending === 0) update();
    }
  }
  function split(id: string | null) {
    if (splitId === id) return;
    splitId = id;
    if (id) {
      side.replaceChildren(
        host.splitViewport,
        button(
          "Close Split View",
          "x",
          () => {
            split(null);
            render();
          },
          "a-end",
        ),
      );
      canvas.append(side);
    } else {
      side.remove();
      canvas.classList.remove("a-swap");
    }
    host.split(id);
  }
  function activate(item: Entry) {
    batch(() => {
      if (item.id) host.activate(item.id);
      else item.id = host.newTab(item.url);
    });
  }
  function switchSpace(index: number) {
    if (!book.spaces[index] || index === book.current) return;
    batch(() => {
      split(null);
      book.current = index;
      const local = book.items.filter(
        (e) => e.space === index && e.id && e.kind !== "favorite",
      );
      const target = local.find((e) => e.id === here().last) ?? local.at(0);
      if (target?.id) host.activate(target.id);
      else host.newTab();
    });
  }
  function newSpace() {
    rename("New Space", "", (name) => {
      book.spaces.push({ name, tint: book.spaces.length % tints.length });
      switchSpace(book.spaces.length - 1);
    });
  }
  function removeSpace() {
    const old = book.current;
    if (book.spaces.length === 1) return;
    book.spaces.splice(old, 1);
    for (const item of book.items) {
      if (item.space === old) item.space = 0;
      else if (item.space > old) item.space--;
    }
    book.current = 0;
    update();
  }
  function move(item: Entry, kind: Kind, space = book.current, before?: Entry) {
    if (item === before) return;
    book.items.splice(book.items.indexOf(item), 1);
    if (item.kind === "today") item.url = url(item);
    item.kind = kind;
    item.space = space;
    if (item.id || kind !== "today")
      book.items.splice(
        before ? book.items.indexOf(before) : book.items.length,
        0,
        item,
      );
    if (
      item.id === state.activeId &&
      kind !== "favorite" &&
      space !== book.current
    )
      split(null);
    if (item.id && before?.id) {
      const from = state.tabs.findIndex((t) => t.id === item.id);
      const to = state.tabs.findIndex((t) => t.id === before.id);
      host.move(item.id, from < to ? to - 1 : to);
    }
    update();
  }
  function pin(item: Entry) {
    move(item, item.kind === "pin" ? "today" : "pin");
  }
  function close(item: Entry) {
    const id = item.id;
    if (!id) {
      move(item, "today");
      return;
    }
    batch(() => {
      const next = ordered().find(
        (other) => other.id && other !== item && other.kind !== "favorite",
      );
      if (item.id === state.activeId) {
        if (next?.id) host.activate(next.id);
        else if (state.tabs.length > 1) host.newTab();
      }
      host.close(id);
    });
  }
  function clear() {
    const today = group("today");
    batch(() => {
      if (today.includes(selected())) {
        const next = group("pin").find((e) => e.id);
        if (next?.id) host.activate(next.id);
        else host.newTab();
      }
      for (const item of today) if (item.id) host.close(item.id);
    });
  }
  function compact() {
    return !!splitId && innerWidth <= 890;
  }
  function toggle(hidden = !book.hidden) {
    book.hidden = hidden;
    frame.classList.toggle("a-peek", compact() && !hidden);
    update();
  }
  function addSplit(item?: Entry) {
    if (item && item.id !== state.activeId) {
      batch(() => {
        const primary = state.activeId;
        if (!item.id) {
          item.id = host.newTab(item.url);
          host.activate(primary);
        }
        split(item.id);
      });
      return;
    }
    search("Add Split View", "", (query) =>
      [
        ...ordered()
          .filter((i) => i.id && i.id !== state.activeId)
          .map((i) => ({
            title: title(i),
            url: url(i),
            hint: "Open Tab",
            run: () => addSplit(i),
          })),
        ...state.pages.map((page) => ({
          ...page,
          hint: "New Tab",
          run: () =>
            batch(() => {
              const primary = state.activeId;
              const id = host.newTab(page.url);
              host.activate(primary);
              split(id);
            }),
        })),
      ].filter((c) => matches(c, query)),
    );
  }
  function matches(c: Choice, query: string) {
    return (c.title + " " + (c.url ?? ""))
      .toLowerCase()
      .includes(query.toLowerCase());
  }
  const localPages = (items: Page[]) => items.filter((p) => local(p.url));
  function history() {
    search("Search History", "", (query) =>
      localPages(state.history)
        .map((page) => ({
          ...page,
          hint: "History",
          run: () => host.newTab(page.url),
        }))
        .filter((c) => matches(c, query)),
    );
  }
  function appearance() {
    menu(
      "Appearance",
      (["system", "light", "dark"] as const).map((mode) =>
        choice(
          mode[0].toUpperCase() + mode.slice(1),
          book.appearance === mode
            ? "check"
            : mode === "light"
              ? "sun"
              : mode === "dark"
                ? "moon"
                : "device-desktop",
          () => {
            book.appearance = mode;
            update();
          },
        ),
      ),
      bar.getBoundingClientRect(),
    );
  }
  function actions() {
    return [
      choice("New Tab", "plus", () => command(), "⌘T"),
      choice("New Space", "square-rounded-plus", newSpace),
      choice("Write article", "edit", () =>
        window.dispatchEvent(new Event("blood-article")),
      ),
      choice(
        "Restore Last Closed Tab",
        "arrow-back-up",
        () => host.reopen(),
        "⇧⌘T",
      ),
      choice(
        splitId ? "Close Split View" : "Add Split View",
        "layout-columns",
        () => {
          if (splitId) {
            split(null);
            render();
          } else addSplit();
        },
        splitId ? "⌃⇧−" : "⌃⇧+",
      ),
      choice("History", "archive", history, "⌘Y"),
      choice("Appearance", "sun", appearance),
    ];
  }
  function command(location = false) {
    search(
      host.online
        ? "Enter a trusted HTTPS address or search tabs and commands"
        : location
          ? "Open Location"
          : "Search tabs, pages, or commands",
      location ? active().url : "",
      (query) => {
        const pages: Choice[] = state.pages.map((p) => ({
          ...p,
          hint: location ? "Go to Page" : "New Tab",
          run: () => (location ? host.navigate(p.url) : host.newTab(p.url)),
        }));
        const tabs: Choice[] = book.items
          .filter((item) => item.id && item.id !== state.activeId)
          .map((item) => ({
            title: title(item),
            url: url(item),
            hint:
              "Switch to " +
              (item.kind === "favorite"
                ? "Favorite"
                : item.space === book.current
                  ? "Tab"
                  : book.spaces[item.space].name),
            run: () => activate(item),
          }));
        const commands = [
          ...actions().slice(1),
          choice(
            selected().kind === "pin" ? "Unpin Tab" : "Pin Tab",
            "pin",
            () => pin(selected()),
            "⌘D",
          ),
          choice(
            book.hidden ? "Show Sidebar" : "Hide Sidebar",
            "layout-sidebar",
            () => toggle(),
            "⌘S",
          ),
          ...book.spaces.map((space, i) =>
            choice(
              "Switch to " + space.name,
              symbol(space.tint),
              () => switchSpace(i),
              "⌃" + (i + 1),
            ),
          ),
        ];
        const results = [...pages, ...tabs, ...commands].filter((c) =>
          matches(c, query),
        );
        if (
          host.online &&
          /^(?:https:\/\/|[^\s/:?#@]+\.[^\s/:?#@]+)/i.test(query)
        ) {
          results.unshift(
            choice(
              query,
              "planet",
              () => (location ? host.navigate(query) : host.newTab(query)),
              location ? "Open Address" : "New Tab",
            ),
          );
        }
        return results;
      },
    );
  }
  function spaceMenu(rect: DOMRect) {
    menu(
      here().name,
      [
        choice("Rename Space", "edit", () =>
          rename("Rename Space", here().name, (name) => {
            here().name = name;
            update();
          }),
        ),
        choice("Change Theme", "palette", () =>
          menu(
            "Change Theme",
            tints.map((name, i) =>
              choice(name, i === here().tint ? "check" : symbol(i), () => {
                here().tint = i;
                update();
              }),
            ),
            rect,
          ),
        ),
        choice("New Space", "plus", newSpace),
        ...(book.spaces.length > 1
          ? [
              choice(
                "Merge into " + book.spaces[book.current === 0 ? 1 : 0].name,
                "stack",
                removeSpace,
              ),
            ]
          : []),
        choice("Appearance", "sun", appearance),
      ],
      rect,
    );
  }
  function tabMenu(item: Entry, rect: DOMRect) {
    const favorite = item.kind === "favorite";
    const choices = [
      choice(
        item.kind === "pin" ? "Unpin Tab" : "Pin Tab",
        "pin",
        () => pin(item),
        "⌘D",
      ),
      choice(
        favorite ? "Remove from Favorites" : "Add to Favorites",
        favorite ? "star-off" : "star",
        () => move(item, favorite ? "today" : "favorite"),
      ),
      choice("Rename Tab", "edit", () =>
        rename("Rename Tab", title(item), (name) => {
          if (local(item.url) && local(url(item))) {
            temporaryNames.delete(item);
            item.name = name;
          } else temporaryNames.set(item, name);
          update();
        }),
      ),
      choice("Duplicate", "copy", () => host.newTab(url(item))),
      choice(
        "Open in Split View",
        "layout-columns",
        () => addSplit(item),
        "⌃⇧+",
      ),
      ...book.spaces.flatMap((space, i) =>
        i === book.current
          ? []
          : [
              choice("Move to " + space.name, symbol(space.tint), () =>
                move(item, favorite ? "pin" : item.kind, i),
              ),
            ],
      ),
    ];
    if (item.id && url(item) !== item.url)
      choices.push(
        choice("Reset to Pinned URL", "arrow-back-up", () => {
          activate(item);
          host.navigate(item.url);
        }),
      );
    if (item.id)
      choices.push(
        choice(
          item.kind === "today" ? "Archive Tab" : "Close Tab",
          "x",
          () => close(item),
          "⌘W",
        ),
      );
    menu(title(item), choices, rect);
  }
  function drop(
    node: HTMLElement,
    kind: Kind,
    space = book.current,
    before?: Entry,
  ) {
    node.ondragover = (e) => {
      if (!dragged) return;
      e.preventDefault();
      e.stopPropagation();
      node.classList.add("a-over");
    };
    node.ondragleave = () => node.classList.remove("a-over");
    node.ondrop = (e) => {
      if (!dragged) return;
      e.stopPropagation();
      e.preventDefault();
      move(dragged, kind, space, before);
      dragged = undefined;
    };
  }
  function row(item: Entry) {
    const favorite = item.kind === "favorite";
    const line = el("div", favorite ? "a-tile" : "a-row");
    line.dataset.kind = item.kind;
    line.dataset.item = item.id ?? item.url;
    line.classList.toggle("a-active", state.activeId === item.id);
    line.classList.toggle("a-split", item.id === splitId);
    line.draggable = true;
    line.ondragstart = (e) => {
      dragged = item;
      e.dataTransfer?.setData("text/plain", url(item));
    };
    line.ondragend = () => {
      dragged = undefined;
    };
    drop(line, item.kind, book.current, item);
    const select = button(
      title(item),
      undefined,
      (e) => {
        if (e.altKey) addSplit(item);
        else {
          activate(item);
          frame.classList.remove("a-peek");
        }
      },
      "a-select",
    );
    select.setAttribute("aria-pressed", String(state.activeId === item.id));
    select.append(mark(url(item)));
    if (!favorite) select.append(el("span", "a-label", title(item)));
    select.onauxclick = (e) => {
      if (e.button === 1 && item.id) close(item);
    };
    line.oncontextmenu = (e) => {
      e.preventDefault();
      tabMenu(item, e.clientX ? point(e) : line.getBoundingClientRect());
    };
    line.append(select);
    if (!favorite) {
      const more = button(
        "Options for " + title(item),
        "dots",
        (e) => tabMenu(item, anchor(e)),
        "a-hover",
      );
      const end = button(
        (item.id ? "Close " : "Unpin ") + title(item),
        item.id ? "x" : "pinned-off",
        () => close(item),
        "a-hover",
      );
      line.append(more, end);
    }
    return line;
  }
  function render() {
    const previous = bar.querySelector(".a-flow")?.scrollTop ?? 0;
    const focused =
      bar.contains(document.activeElement) &&
      document.activeElement?.matches(":focus-visible")
        ? document.activeElement
        : null;
    const owner = focused?.closest<HTMLElement>("[data-item]")?.dataset.item;
    frame.dataset.tint = String(here().tint);
    frame.style.colorScheme =
      book.appearance === "system" ? "light dark" : book.appearance;
    frame.style.setProperty("--rail", book.width + "px");
    frame.classList.toggle("a-hidden", book.hidden);
    const tools = el("div", "a-tools");
    const back = button("Back", "arrow-left", () => host.back());
    const forward = button("Forward", "arrow-right", () => host.forward());
    back.disabled = !active().canGoBack;
    forward.disabled = !active().canGoForward;
    const reload = button("Reload", "reload", () => host.reload());
    reload.classList.toggle("a-loading", active().loading);
    tools.append(
      button("Hide Sidebar", "layout-sidebar", () => toggle(true)),
      back,
      forward,
      reload,
    );
    const location = button(
      "Open Location",
      undefined,
      () => command(true),
      "a-location",
    );
    location.append(el("span", "a-label", active().url));
    const address = el("div", "a-address");
    address.append(
      location,
      button(
        splitId ? "Close Split View" : "Add Split View",
        "layout-columns",
        () => {
          if (splitId) {
            split(null);
            render();
          } else addSplit();
        },
      ),
    );
    const flow = el("div", "a-flow");
    const favorites = el("div", "a-favorites");
    const tiles = group("favorite");
    favorites.style.setProperty(
      "--cols",
      String(Math.min(4, tiles.length || 1)),
    );
    favorites.append(...tiles.map(row));
    drop(favorites, "favorite");
    const space = button(
      "Space Options",
      symbol(here().tint),
      (e) => spaceMenu(anchor(e)),
      "a-space",
    );
    space.append(el("span", "a-label", here().name), icon("dots"));
    space.oncontextmenu = (e) => {
      e.preventDefault();
      spaceMenu(point(e));
    };
    drop(space, "pin");
    const pins = el("div", "a-pins");
    pins.append(...group("pin").map(row));
    drop(pins, "pin");
    const divide = el("div", "a-divide");
    const clearButton = button("Clear Unpinned Tabs", undefined, clear);
    clearButton.textContent = "Clear";
    if (group("today").length > 1) divide.append(clearButton);
    const add = button("New Tab", "plus", () => command(), "a-add");
    add.append(el("span", "", "New Tab"), el("kbd", "", "⌘T"));
    const today = el("div", "a-today");
    today.append(add, ...group("today").map(row));
    drop(today, "today");
    flow.append(favorites, space, pins, divide, today);
    const foot = el("div", "a-foot");
    const spaces = el("div", "a-spaces");
    for (const [i, s] of book.spaces.entries()) {
      const node = button(s.name, symbol(s.tint), () => switchSpace(i));
      node.setAttribute("aria-pressed", String(i === book.current));
      drop(node, "pin", i);
      spaces.append(node);
    }
    foot.append(
      button("Library", "books", (e) =>
        menu(
          "Library",
          [
            choice("History", "archive", history, "⌘Y"),
            choice(
              "Restore Last Closed Tab",
              "arrow-back-up",
              () => host.reopen(),
              "⇧⌘T",
            ),
            ...book.spaces.map((s, i) =>
              choice(s.name, symbol(s.tint), () => switchSpace(i)),
            ),
          ],
          anchor(e),
        ),
      ),
      spaces,
      button("Create", "plus", (e) => menu("Create", actions(), anchor(e))),
    );
    const resize = el("div", "a-resize");
    resize.onpointerdown = (e) => resize.setPointerCapture(e.pointerId);
    resize.onpointermove = (e) => {
      if (!resize.hasPointerCapture(e.pointerId)) return;
      book.width = Math.max(200, Math.min(420, e.clientX));
      frame.style.setProperty("--rail", book.width + "px");
    };
    resize.onlostpointercapture = save;
    bar.replaceChildren(tools, address, flow, foot, resize);
    flow.scrollTop = previous;
    if (!dragged)
      flow.querySelector(".a-active")?.scrollIntoView({ block: "nearest" });
    if (focused)
      Array.from(bar.querySelectorAll("button"))
        .find(
          (b) =>
            b.getAttribute("aria-label") ===
              focused.getAttribute("aria-label") &&
            b.closest<HTMLElement>("[data-item]")?.dataset.item === owner,
        )
        ?.focus({ preventScroll: true });
  }
  function cycle(step: number) {
    const all = ordered().filter((e) => e.id);
    const next = all.at(
      (all.indexOf(selected()) + step + all.length) % all.length,
    );
    if (next) activate(next);
  }
  function keydown(event: KeyboardEvent) {
    if (
      event.isComposing ||
      event.defaultPrevented ||
      document.querySelector("#article[open],#reader[open],#trust[open]")
    )
      return;
    const k = event.key.toLowerCase();
    const cmd = event.metaKey || event.ctrlKey;
    const shift = event.shiftKey;
    const alt = event.altKey;
    const ctrl = event.ctrlKey && !event.metaKey;
    let action: (() => void) | undefined;
    if (cmd && !alt && k === "t")
      action = shift ? () => host.reopen() : () => command();
    else if (cmd && !alt && !shift && (k === "l" || k === "k"))
      action = () => command(k === "l");
    else if (dialog.open) {
      if (cmd && k === "w") action = () => dialog.close();
      else return;
    } else if (k === "Escape") action = () => frame.classList.remove("a-peek");
    else if (ctrl && shift && ["Equal", "NumpadAdd"].includes(event.code))
      action = () => addSplit();
    else if (ctrl && shift && ["Minus", "NumpadSubtract"].includes(event.code))
      action = () => {
        split(null);
        render();
      };
    else if (ctrl && k === "tab") action = () => cycle(shift ? -1 : 1);
    else if (cmd && alt && ["arrowleft", "arrowright"].includes(k))
      action = () =>
        switchSpace(
          (book.current + (k === "arrowright" ? 1 : -1) + book.spaces.length) %
            book.spaces.length,
        );
    else if (cmd && alt && ["arrowup", "arrowdown"].includes(k))
      action = () => cycle(k === "arrowdown" ? 1 : -1);
    else if (cmd && shift && k === "k") action = clear;
    else if (cmd && !alt && !shift) {
      if (/^[1-9]$/.test(k))
        action = () => {
          const index = Number(k) - 1;
          if (ctrl) switchSpace(index);
          else if (ordered()[index]) activate(ordered()[index]);
        };
      else
        action = (
          {
            d: () => pin(selected()),
            s: () =>
              toggle(
                compact() ? frame.classList.contains("a-peek") : !book.hidden,
              ),
            w: () => close(selected()),
            r: () => host.reload(),
            "[": () => host.back(),
            "]": () => host.forward(),
            y: history,
            arrowleft: () => host.back(),
            arrowright: () => host.forward(),
          } as Record<string, () => void>
        )[k];
    }
    if (action) {
      event.preventDefault();
      if (dialog.open) dialog.close();
      action();
    }
  }
  window.addEventListener("keydown", keydown, { signal });
  window.addEventListener(
    "blood-focus-location",
    () => {
      if (!document.querySelector("#article[open],#reader[open],#trust[open]"))
        command(true);
    },
    { signal },
  );
  frame.onpointermove = (e) => {
    if ((book.hidden || compact()) && e.clientX <= 5)
      frame.classList.add("a-peek");
  };
  bar.onpointerleave = () => {
    if (!dialog.open) frame.classList.remove("a-peek");
  };
  let swipe = 0,
    previousWheel = 0;
  bar.onwheel = (e) => {
    if (
      Math.abs(e.deltaX) <= Math.abs(e.deltaY) ||
      (e.target instanceof Element && e.target.closest(".a-spaces"))
    )
      return;
    e.preventDefault();
    if (e.timeStamp - previousWheel > 220) swipe = 0;
    previousWheel = e.timeStamp;
    swipe += e.deltaX;
    if (Math.abs(swipe) > 70) {
      switchSpace(book.current + Math.sign(swipe));
      swipe = NaN;
    }
  };
  canvas.ondragover = (e) => {
    if (!dragged || dragged.id === state.activeId) return;
    e.preventDefault();
    canvas.classList.add("a-over");
  };
  canvas.ondragleave = () => canvas.classList.remove("a-over");
  canvas.ondrop = (e) => {
    e.preventDefault();
    canvas.classList.remove("a-over");
    if (dragged && dragged.id !== state.activeId) addSplit(dragged);
    dragged = undefined;
  };
  const unsubscribe = host.subscribe(() => {
    if (!pending) update();
  });
  update();
  return () => {
    events.abort();
    unsubscribe();
    if (splitId) host.split(null);
    dialog.close();
    frame.remove();
  };
}
