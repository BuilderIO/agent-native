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
  const shown = (selector) =>
    [...document.querySelectorAll(selector)].filter((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.height > 0 &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      );
    });
  const seen = (selector) => shown(selector).length > 0;
  const runMenu = (side) =>
    seen(`.part.titlebar .titlebar-${side} .action-item:has(.codicon-play) .dropdown-action-container .action-label`);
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
    codeLine: css(".part.editor .view-lines", "lineHeight"),
    // How many code editors are on screen, and whether the first one in the page, which is measured here, is one of them.
    codeEditors: shown(".part.editor .view-lines").length,
    codeFirstShown:
      shown(".part.editor .view-lines")[0] === document.querySelector(".part.editor .view-lines"),
    codeSize: css(".part.editor .view-lines", "fontSize"),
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
    chatStatus: seen('.part.statusbar [id="chat.statusBarEntry"]'),
    // Where VS Code's Run button with its task menu is in the Agents window. "both" would be one too many.
    run: ["both", "right", "center", "none"][runMenu("right") ? (runMenu("center") ? 0 : 1) : runMenu("center") ? 2 : 3],
    panelButton: seen(".part.titlebar :is(.codicon-layout-panel, .codicon-layout-panel-off)"),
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

/** The text of an empty chat, without its icon and title, which the look hides. Stays on the runner. */
export function emptyChat() {
  return [
    ...document.querySelectorAll(
      ".part.auxiliarybar .chat-welcome-view > :is(.chat-welcome-view-message, .chat-welcome-view-disclaimer)",
    ),
  ]
    .filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
    .map((el) => el.innerText.trim())
    .join("\n");
}

/** Which of VS Code's own buttons are visible under the last answer. */
export function answerButtons() {
  const footer = [
    ...document.querySelectorAll(".part.auxiliarybar .interactive-response .chat-footer-toolbar"),
  ].at(-1);
  const has = (icon) =>
    [...(footer?.querySelectorAll(".action-label.codicon-" + icon) ?? [])].some((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.height > 0 &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      );
    });
  return { helpful: has("thumbsup"), unhelpful: has("thumbsdown"), retry: has("refresh") };
}

/** Every visible chip in the chat's input, exactly as a person sees it: its words, whether it is quiet, and its buttons. */
export function chips() {
  const seen = (el) => {
    const r = el.getBoundingClientRect();
    return (
      r.width > 0 &&
      r.height > 0 &&
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    );
  };
  return [
    ...document.querySelectorAll(".part.auxiliarybar .chat-attached-context-attachment"),
  ]
    .filter(seen)
    .map((el) => ({
      text: el.innerText.trim(),
      label: el.ariaLabel,
      byItself: el.classList.contains("implicit"),
      suggested: el.classList.contains("disabled"),
      buttons: [...el.querySelectorAll(".monaco-button")]
        .filter(seen)
        .map((button) => [
          button.ariaLabel,
          [...(button.querySelector(".codicon") ?? button).classList].filter((c) => /^codicon-/.test(c)).join(),
        ]),
    }));
}

/**
 * Shows two changed files the way VS Code's own reviewEdits does: a finished answer with text edits in the open chat.
 * No agent runs and nothing is sent. VS Code shows the thumbs only when an extension brings a chat agent, as Copilot
 * does. That extension is off here, so this sets the same condition. Works only in this development build, which can load its own modules.
 */
export async function addAnswer({ question, answer, changes }) {
  const load = (path) =>
    import(new URL(`vs/${path}.js`, globalThis._VSCODE_FILE_ROOT).href);
  const [
    { getWorkbenchContribution },
    { IChatWidgetService },
    { IChatService },
    { ChatRequestParser },
    { URI },
    { MarkdownString },
    { IContextKeyService },
  ] = await Promise.all(
    [
      "workbench/common/contributions",
      "workbench/contrib/chat/browser/chat",
      "workbench/contrib/chat/common/chatService/chatService",
      "workbench/contrib/chat/common/requestParser/chatRequestParser",
      "base/common/uri",
      "base/common/htmlContent",
      "platform/contextkey/common/contextkey",
    ].map(load),
  );
  const services = getWorkbenchContribution("workbench.contrib.agentHostContribution")._instantiationService;
  const [widgets, chats, keys] = services.invokeFunction((accessor) =>
    [IChatWidgetService, IChatService, IContextKeyService].map((id) => accessor.get(id)),
  );
  keys.createKey("chatPanelExtensionParticipantRegistered", true).set(true);
  const session = widgets.getWidgetsByLocations("panel")[0].viewModel.sessionResource;
  const model = chats.getSession(session);
  const parsed = services.createInstance(ChatRequestParser).parseChatRequest(session, question);
  const { response } = model.addRequest(parsed, { variables: [] }, 0, {
    kind: undefined,
    telemetryModeId: "agent",
    modeInstructions: undefined,
    isBuiltin: true,
  });
  response.updateContent({ kind: "markdownContent", content: new MarkdownString(answer) });
  for (const { path, edits } of changes) {
    const uri = URI.file(path);
    response.updateContent({ kind: "textEdit", uri, edits: [], done: false });
    response.updateContent({ kind: "textEdit", uri, edits, done: false });
    response.updateContent({ kind: "textEdit", uri, edits: [], done: true });
  }
  response.complete();
  return session.scheme;
}

/**
 * Sets that same condition again and returns what it was. VS Code forgets it whenever default settings change, and works it
 * out from its real extensions.
 */
export async function setAgentPresent() {
  const load = (path) =>
    import(new URL(`vs/${path}.js`, globalThis._VSCODE_FILE_ROOT).href);
  const [{ getWorkbenchContribution }, { IContextKeyService }] = await Promise.all(
    ["workbench/common/contributions", "platform/contextkey/common/contextkey"].map(load),
  );
  const services = getWorkbenchContribution("workbench.contrib.agentHostContribution")._instantiationService;
  const keys = services.invokeFunction((accessor) => accessor.get(IContextKeyService));
  const name = "chatPanelExtensionParticipantRegistered";
  const before = keys.getContextKeyValue(name) === true;
  keys.createKey(name, true).set(true);
  return before;
}

/** The settings that the open code file really uses, and whether its minimap is on screen. Fixed names, numbers and yes or no. */
export async function openFile() {
  const load = (path) =>
    import(new URL(`vs/${path}.js`, globalThis._VSCODE_FILE_ROOT).href);
  const [{ getWorkbenchContribution }, { ICodeEditorService }] = await Promise.all(
    ["workbench/common/contributions", "editor/browser/services/codeEditorService"].map(load),
  );
  const services = getWorkbenchContribution("workbench.contrib.agentHostContribution")._instantiationService;
  const editors = services
    .invokeFunction((accessor) => accessor.get(ICodeEditorService))
    .listCodeEditors()
    .filter((one) => one.getDomNode()?.closest(".part.editor") && one.getModel()?.uri.path.endsWith("/tide.ts"));
  if (editors.length !== 1) return { editors: editors.length };
  const used = editors[0].getRawOptions();
  const font = used.fontFamily ?? "";
  const map = editors[0].getDomNode().querySelector(".minimap")?.getBoundingClientRect();
  return {
    editors: 1,
    font: /^Menlo, monospace/.test(font) ? "look" : /^Menlo, Monaco/.test(font) ? "standard" : "other",
    wraps: used.wordWrap === "on",
    minimap: used.minimap?.enabled === true,
    minimapShown: !!map && map.width > 0 && map.height > 0,
    stickyScroll: used.stickyScroll?.enabled === true,
  };
}

/** The bar that asks whether to keep a change. Is it whole, inside its editor, and can each of its buttons be reached? */
export function reviewBar() {
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  const bars = [...document.querySelectorAll(".chat-editor-overlay-widget")].filter(shown);
  const bar = bars[0];
  if (!bar) return { bars: 0 };
  const box = (el) => el.getBoundingClientRect();
  const within = (a, b) =>
    a.left >= b.left - 1 && a.top >= b.top - 1 && a.right <= b.right + 1 && a.bottom <= b.bottom + 1;
  const apart = (a, b) =>
    a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1;
  const items = [...bar.querySelectorAll(".action-item:not(:has(> .separator))")].filter(shown);
  const words = items.map((el) => el.innerText.trim());
  const has = (word) => words.some((text) => word.test(text));
  const icons = (name) => bar.querySelectorAll(`.action-label.codicon-${name}`).length;
  const whole = (el) => el.scrollWidth <= el.clientWidth + 1 || getComputedStyle(el).overflowX === "visible";
  return {
    bars: bars.length,
    items: items.length,
    rows: items
      .map((el) => box(el).top)
      .sort((a, b) => a - b)
      .filter((top, i, all) => !i || top - all[i - 1] > 8).length,
    width: Math.round(box(bar).width),
    editor: Math.round(box(bar.closest(".editor-group-container")).width),
    insideEditor: within(box(bar), box(bar.closest(".editor-group-container"))),
    itemsInside: items.every((el) => within(box(el), box(bar))),
    itemsApart: items.every((a, i) => items.slice(i + 1).every((b) => apart(box(a), box(b)))),
    wordsWhole: items.every((el) => [...el.querySelectorAll(".action-label")].every(whole)),
    reached: items.every((el) => {
      const r = box(el);
      return el.contains(document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2));
    }),
    // A separator at either end, or two in a row, would look like something is missing.
    separators: (() => {
      const row = [...bar.querySelectorAll(".action-item")]
        .filter(shown)
        .map((el) => !!el.querySelector(":scope > .separator"));
      return !row[0] && !row.at(-1) && !row.some((s, i) => s && row[i + 1]);
    })(),
    keep: has(/^Keep(?! all)/i),
    undo: has(/^Undo(?! all)/i),
    keepAll: has(/^Keep all/i),
    toggleDiff: icons("diff-single") + icons("go-to-file") === 1,
    undoAll: /undo all/i.test(bar.innerText),
    fileArrows: icons("chevron-left") + icons("chevron-right"),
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
 * visible buttons up there that can be used, and `clear` says that a click on each belongs to the button. Each has its
 * number from the left, among all visible ones, and the fixed name of its icon in the code. `disabled` counts the buttons
 * that can't be used right now, and `covered` lists those that something else lies over.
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
  const icon = (el) => {
    const own = /--skin-icon-([a-z]{2,20})\b/.exec(
      el.querySelector(".skin-glyph")?.getAttribute("style") ?? "",
    )?.[1];
    return own ?? [...el.classList].find((c) => /^codicon-[a-z-]{2,40}$/.test(c)) ?? "text";
  };
  const shown = [
    ...document.querySelectorAll(
      ".part.titlebar :is(.frame-button, .action-item:not(.separator) > .action-label, .monaco-dropdown-with-default .action-label), .chat-composite-bar-toolbar-floating .action-label",
    ),
  ]
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter(
      ({ el, r }) =>
        r.width > 0 &&
        r.height > 0 &&
        r.bottom <= height + 4 &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
    )
    .sort((a, b) => a.r.left - b.r.left)
    .map(({ el, r }, i) => {
      const middle = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
      return {
        point: middle.map(Math.round),
        number: i + 1,
        name: icon(el),
        off: !!el.closest(".disabled, :disabled"),
        free: el.contains(document.elementFromPoint(...middle)),
      };
    });
  const usable = shown.filter((b) => !b.off);
  const buttons = usable
    .filter((b) => b.free)
    .map(({ point, number, name }) => ({ point, number, name }));
  return {
    strip: free.length ? [free[free.length >> 1], y] : undefined,
    buttons,
    disabled: shown.length - usable.length,
    covered: usable.filter((b) => !b.free).map(({ number, name }) => ({ number, name })),
    clear: buttons.every(({ point: [a, b] }) => !drags(a, b)),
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
  if (!button || button.closest(".disabled, :disabled")) return false;
  if (act && !button.matches(act)) return false;
  const types = ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick"];
  const events = [];
  const note = (e) => {
    const inside = e.composedPath().includes(button);
    events.push({ type: e.type, inside });
    if (act && inside) return;
    e.stopImmediatePropagation();
    // Without its pointerdown, the browser would leave out mousedown and mouseup too.
    if (!e.type.startsWith("pointer")) e.preventDefault();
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
