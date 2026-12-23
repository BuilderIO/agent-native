// Functions that run inside the window. They only read what is on screen.

/** Every visible element with its place, colors, font and own text, so two versions can be compared exactly. */
export function describe() {
  const rows = [];
  const visit = (el) => {
    const css = getComputedStyle(el);
    if (css.display === "none") return;
    const r = el.getBoundingClientRect();
    if (
      r.width > 0 &&
      r.height > 0 &&
      r.right > 0 &&
      r.bottom > 0 &&
      r.x < innerWidth &&
      r.y < innerHeight &&
      css.visibility === "visible" &&
      !el.closest(".cursors-layer")
    ) {
      const text = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.data.trim())
        .join(" ")
        .trim();
      const name = [...el.classList]
        .filter((c) => !/\d{2,}|^list_id_|^monaco-hover/.test(c))
        .sort()
        .join(".");
      rows.push(
        [
          el.tagName.toLowerCase() + (name && "." + name),
          [r.x, r.y, r.width, r.height].map(Math.round).join(","),
          css.color,
          css.backgroundColor,
          css.borderTopWidth + css.borderTopColor + css.borderRadius,
          css.fontFamily + css.fontSize + css.fontWeight + css.lineHeight,
          css.opacity,
          text,
        ].join(" | "),
      );
    }
    for (const child of el.shadowRoot?.children ?? []) visit(child);
    for (const child of el.children) visit(child);
  };
  visit(document.body);
  return rows;
}

/** What the look adds and changes, as plain facts. */
export function facts() {
  const root = document.querySelector(".monaco-workbench");
  const seen = (selector) =>
    [...document.querySelectorAll(selector)].some((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.height > 0 &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      );
    });
  const css = (selector, name) => {
    const el = document.querySelector(selector);
    return el ? getComputedStyle(el)[name] : null;
  };
  const width = (selector) => {
    const el = document.querySelector(selector);
    return el ? Math.round(el.getBoundingClientRect().width) : null;
  };
  const text = (selector) =>
    [...document.querySelectorAll(selector)].map((el) => el.innerText).join(" ");
  const composer = text(".new-chat-widget-container");
  return {
    look: root.classList.contains("skin"),
    leftovers: document.querySelectorAll(
      ".skin,.frame-left,.frame-right,.frame-views,.editor-chat-tabs,.editor-chat-history,.markdown-switch,.skin-glyph,.floats-over-columns,.titlebar-button-areas,[style*='--skin-']",
    ).length,
    signIn: /\bSign In\b/.test(text(".part.titlebar")),
    commandCenter: seen(".part.titlebar .command-center"),
    markdownSwitch: seen(".markdown-switch button"),
    pathRow: css(".breadcrumbs-below-tabs, .breadcrumbs-control", "height"),
    code: css(".part.editor .view-lines", "fontFamily"),
    codeBackground: css(
      ".part.editor .monaco-editor .monaco-editor-background, .part.editor .monaco-editor",
      "backgroundColor",
    ),
    composer: ["padding", "borderRadius", "backgroundColor"]
      .map((name) =>
        css(".part.auxiliarybar .interactive-input-part .chat-input-container", name),
      )
      .join(),
    sidebar: width(".part.sidebar"),
    // The whole column. VS Code's own look leaves a gap around the pane inside it.
    chat: width(".split-view-view:has(> .part.auxiliarybar)"),
    accountBelow: seen(".part.sidebar .sessions-account-titlebar-widget"),
    accountAbove: seen(".part.titlebar .sessions-account-titlebar-widget"),
    accountBusy: seen(
      ".sessions-account-titlebar-widget .codicon-modifier-spin",
    ),
    searchChats: seen(
      ".part.titlebar [aria-label^='Search Chats'], .part.sidebar [aria-label^='Search Chats']",
    ),
    planOrBuild: composer.includes("Plan or build anything"),
    pitchYourIdea: composer.includes("Pitch your idea"),
    thisComputer: /\bThis Computer\b/.test(composer),
  };
}

/** What must be true before and after a picture: which window this is, the made-up project, and nothing unexpected. */
export function notices() {
  const shown = (selector) =>
    [...document.querySelectorAll(selector)].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && el.checkVisibility();
    });
  const agents = !!document.querySelector(
    ".monaco-workbench.agent-sessions-workbench",
  );
  const text = (selector) =>
    shown(selector)
      .map((el) => el.innerText)
      .join(" ");
  return {
    window: agents ? "agents" : "editor",
    fixture: agents
      ? shown(".new-chat-widget-container").length === 1
      : /tide-clock/i.test(document.title + text(".part.sidebar .pane-header")) &&
        text(".explorer-folders-view").includes("README.md"),
    count: shown(
      ".monaco-dialog-box, .notification-toast, .notifications-center, .quick-input-widget, .part.banner",
    ).length,
  };
}

/** Where the window title's text and the title bar's buttons really are, and whether a click would reach Sign In. */
export function titleBar(expected) {
  const bar = document.querySelector(".part.titlebar");
  const box = (r) => [r.left, r.top, r.right, r.bottom];
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.checkVisibility();
  };
  const title = bar.querySelector(".window-title");
  const words = [];
  if (title && visible(title)) {
    const clip = title.getBoundingClientRect();
    const walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      for (const r of range.getClientRects()) {
        // A long title is cut off at its own box. Only the part that can be seen counts.
        const seen = [
          Math.max(r.left, clip.left),
          Math.max(r.top, clip.top),
          Math.min(r.right, clip.right),
          Math.min(r.bottom, clip.bottom),
        ];
        if (seen[2] > seen[0] && seen[3] > seen[1]) words.push(seen);
      }
    }
  }
  const buttons = [
    ...bar.querySelectorAll(".frame-button, .action-item, .window-controls-container"),
  ].filter((el) => !title?.contains(el) && visible(el));
  const touches = (a, b) =>
    a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const signIn = buttons.find((el) => /^Sign In$/.test(el.innerText.trim()));
  const r = signIn?.getBoundingClientRect();
  const reached = (x, y) => signIn.contains(document.elementFromPoint(x, y));
  return {
    words: words.length,
    expected: title?.textContent.trim() === expected,
    cutOff: !!title && title.scrollWidth > title.clientWidth + 1,
    title: words.length
      ? [
          Math.round(Math.min(...words.map((w) => w[0]))),
          Math.round(Math.max(...words.map((w) => w[2]))),
        ]
      : [],
    signIn: r ? [Math.round(r.left), Math.round(r.right)] : [],
    titleClear: !buttons.some((el) =>
      words.some((w) => touches(w, box(el.getBoundingClientRect()))),
    ),
    buttonsClear: buttons.every((a) =>
      buttons.every(
        (b) =>
          a.contains(b) ||
          b.contains(a) ||
          !touches(
            box(a.getBoundingClientRect()).map((v, i) => v + (i < 2 ? 1 : -1)),
            box(b.getBoundingClientRect()),
          ),
      ),
    ),
    signInReached:
      !!r &&
      reached((r.left + r.right) / 2, (r.top + r.bottom) / 2) &&
      reached(r.left + 4, (r.top + r.bottom) / 2) &&
      reached(r.right - 4, (r.top + r.bottom) / 2) &&
      getComputedStyle(signIn.closest(".center-adjacent-toolbar-container") ?? signIn).getPropertyValue("app-region") === "no-drag",
  };
}

/**
 * What the page marks for dragging the window. Where marks overlap, the Mac app takes the last one in page order,
 * whatever is painted on top. `strip` is a free point of the bar at the top, between `from` and `to`. `buttons` are the
 * places of the visible buttons up there, and `clear` says that a click on each belongs to the button.
 * It reads the marks and moves nothing.
 */
export function dragMarks({ from, to, height }) {
  const marks = [...document.querySelectorAll("*")]
    .flatMap((el) => {
      const r = el.getBoundingClientRect();
      return ["", "::before"].map((part) => {
        const css = getComputedStyle(el, part || undefined);
        const px = (name) => parseFloat(css[name]) || 0;
        return {
          mark: (!part || css.content !== "none") && css.getPropertyValue("app-region"),
          r: part
            ? new DOMRect(r.x + px("left"), r.y + px("top"), px("width"), px("height"))
            : r,
          seen: r.width && r.height && css.visibility === "visible",
        };
      });
    })
    .filter(({ mark, r, seen }) => seen && r.width && r.height && /^(no-)?drag$/.test(mark));
  const drags = (x, y) =>
    marks.findLast(
      ({ r }) => x >= r.left && x < r.right && y >= r.top && y < r.bottom,
    )?.mark === "drag";
  const y = Math.round(height / 2);
  const free = [];
  for (let x = from; x < to; x += 2)
    if ([-10, 0, 10].every((d) => drags(x + d, y))) free.push(x);
  const buttons = [
    ...document.querySelectorAll(
      ".part.titlebar :is(.frame-button, .action-item:not(.separator) > .action-label), .chat-composite-bar-toolbar-floating .action-label",
    ),
  ]
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.height > 0 &&
        r.bottom <= height + 4 &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
        !el.closest(".disabled") &&
        el.contains(
          document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2),
        )
      );
    })
    .map((el) => {
      const r = el.getBoundingClientRect();
      return [Math.round((r.left + r.right) / 2), Math.round((r.top + r.bottom) / 2)];
    });
  return {
    strip: free.length ? [free[free.length >> 1], y] : undefined,
    buttons,
    clear: buttons.every(([a, b]) => !drags(a, b)),
  };
}

/**
 * Gets ready for one real click on the button at this point. False when no button is there. Every press is noted with
 * whether its way led through that button, and the page's own code never hears of it. Only when `act` is the selector of
 * the one button that may do its work, and this is that button, presses on it get through. Presses elsewhere never do.
 */
export function armPress({ point, act }) {
  globalThis.__press?.end();
  const button = document
    .elementFromPoint(...point)
    ?.closest(".frame-button, .action-label");
  if (!button || button.closest(".disabled")) return false;
  if (act && !button.matches(act)) return false;
  const types = ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick"];
  const events = [];
  const note = (e) => {
    const inside = e.composedPath().includes(button);
    events.push({ type: e.type, inside });
    if (act && inside) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  for (const type of types) addEventListener(type, note, true);
  globalThis.__press = {
    events,
    end() {
      for (const type of types) removeEventListener(type, note, true);
    },
  };
  return true;
}
export const pressEvents = () => globalThis.__press.events;
export const disarmPress = () => globalThis.__press?.end();

/** Remembers whether any part of the look ever appeared, from the first moment of a page. */
export function watchForLook() {
  const look = () => {
    if (
      document.querySelector(
        ".monaco-workbench.skin,.frame-left,.frame-views,.editor-chat-tabs",
      )
    )
      globalThis.__lookSeen = true;
  };
  new MutationObserver(look).observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["class"],
  });
}
