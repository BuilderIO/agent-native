// Functions that run inside the window. They read what is on screen, and the last ones ask the app itself.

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

/** The widths of the columns at the sides, with the gap that VS Code leaves around the pane inside one. */
export function columns() {
  const width = (part) => {
    const el = document.querySelector(`.split-view-view:has(> .part.${part})`);
    return el ? Math.round(el.getBoundingClientRect().width) : null;
  };
  return { sidebar: width("sidebar"), chat: width("auxiliarybar") };
}

/** Where an answer is that didn't show up, and what else is on screen: only counts, for fixed kinds of elements. */
export function answerOnPage(words) {
  const all = (selector) => [...document.querySelectorAll(selector)];
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  const count = (list) => ({ there: list.length, visible: list.filter(visible).length });
  const has = (el) => el.textContent.replace(/\s+/g, " ").includes(words);
  const kinds = {
    dialog: ".monaco-dialog-box",
    toast: ".notification-toast",
    banner: ".part.banner",
    picker: ".quick-input-widget",
    notice: ".chat-notification-widget",
    inputNotice: ".chat-input-notification-widget",
    question: ".chat-question-carousel",
    confirmation: "[class*='chat-confirmation-widget']",
    error: "[class*='chat-error-']",
  };
  return {
    questions: count(all(".interactive-request")),
    responses: count(all(".interactive-response")),
    loading: count(all(".interactive-response.chat-response-loading")),
    answer: count(all(".interactive-response").filter(has)),
    answerInUsualPlace: count(all(".interactive-response .rendered-markdown").filter(has)),
    answerAnywhere: has(document.body),
    onScreen: Object.fromEntries(Object.entries(kinds).map(([kind, selector]) => [kind, count(all(selector)).visible]).filter(([, n]) => n)),
  };
}

/** What must be true before and after a picture: which window this is, the made-up project, and nothing unexpected. */
export function notices(prompt) {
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
      ? shown(".new-chat-widget-container").length === 1 || text(".interactive-request").includes(prompt)
      : /tide-clock/i.test(document.title + text(".part.sidebar .pane-header")) &&
        text(".explorer-folders-view").includes("README.md"),
    count: shown(
      ".monaco-dialog-box, .notification-toast, .notifications-center, .quick-input-widget, .part.banner",
    ).length,
  };
}

/** Remembers whether any part of the look ever appeared, from the first moment of a page. */
export function watchForLook() {
  globalThis.__lookWatched = !document.querySelector(".monaco-workbench");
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

/**
 * The colors of some texts and of what is behind them, as the app's styles say. `wanted` has a list of places for each and the
 * words to look for. Only colors, sizes and places come back.
 */
export function texts(wanted) {
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (css) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = "#000";
    canvas.fillStyle = css;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = ([r, g, b, a], under) => [r, g, b].map((value, i) => value * a + under[i] * (1 - a));
  const up = (el) => el.assignedSlot ?? el.parentElement ?? el.getRootNode().host;
  /** The ground is everything behind the text down to the first color that nothing shows through. */
  const colors = (el) => {
    const layers = [];
    let opacity = 1;
    let picture = false;
    for (let one = el; one; one = up(one)) {
      const css = getComputedStyle(one);
      const color = rgba(css.backgroundColor);
      opacity *= Number(css.opacity);
      if (css.backgroundImage !== "none") picture = true;
      if (color[3] > 0) layers.push(color);
      if (color[3] === 1) break;
    }
    // With a picture behind it, only the screen says what the ground is.
    if (picture || layers.at(-1)?.[3] !== 1) {
      const [r, g, b, a] = rgba(getComputedStyle(el).color);
      return { ink: [r, g, b, a * opacity] };
    }
    const ground = layers.reduceRight((under, layer) => over(layer, under), [0, 0, 0]);
    const [r, g, b, a] = rgba(getComputedStyle(el).color);
    return { text: over([r, g, b, a * opacity], ground), ground };
  };
  const plain = (text) => text.replace(/\s+/g, " ").trim();
  return Object.fromEntries(
    Object.entries(wanted).map(([name, { places, words }]) => {
      const found = { colors: [], box: undefined };
      for (const el of document.querySelectorAll(places)) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        if (!plain(el.innerText).includes(words)) continue;
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const node = walk.currentNode;
          // Only the words themselves. A long word or a time beside them has colors of its own.
          if (!plain(node.data) || !words.includes(plain(node.data))) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const line = range.getClientRects()[0];
          if (!line?.width || line.bottom < 0 || line.top > innerHeight) continue;
          found.colors.push(colors(node.parentElement));
          found.box ??= { x: line.x, y: line.y, width: line.width, height: line.height };
        }
      }
      return [name, found];
    }),
  );
}

const services = `(async () => {
  const load = (path) => import(new URL("vs/" + path + ".js", globalThis._VSCODE_FILE_ROOT).href);
  const { getWorkbenchContribution } = await load("workbench/common/contributions");
  const host = getWorkbenchContribution("workbench.contrib.agentHostContribution");
  const get = async (path, name) => {
    const id = (await load(path))[name];
    return host._instantiationService.invokeFunction((accessor) => accessor.get(id));
  };
  return { load, host, get };
})()`;
/** Code for the window: `body` can use `load`, `host` and `get`. Works only in this development build. */
const inApp = (body) => `${services}.then(async ({ load, host, get }) => { ${body} })`;

/**
 * VS Code needs some agent as its default, which Copilot is for most people. That extension is off here, so this stands in and
 * counts. No message may ever reach it.
 */
export const addDefaultAgent = inApp(`
  const agents = await get("workbench/contrib/chat/common/participants/chatAgents", "IChatAgentService");
  const { ExtensionIdentifier } = await load("platform/extensions/common/extensions");
  const id = "offline.harbor";
  globalThis.__reachedDefault = 0;
  agents.registerAgent(id, {
    id, name: "harbor", fullName: "Harbor", description: "Offline default", extensionId: new ExtensionIdentifier("example.harbor"),
    extensionPublisherId: "example", extensionDisplayName: "Harbor", isDefault: true, isCore: false, metadata: {},
    slashCommands: [], locations: ["panel"], modes: ["agent", "ask", "edit"], disambiguation: [],
  });
  agents.registerAgentImplementation(id, { invoke: async () => { globalThis.__reachedDefault++; return {}; } });
`);
/** Which of the two agents VS Code has registered in this window. */
export const registered = inApp(`
  const agents = await get("workbench/contrib/chat/common/participants/chatAgents", "IChatAgentService");
  return Object.fromEntries(["codex", "claude"].map((name) => [name, !!agents.getAgent("agent-host-" + name) && host._agentRegistrations.has(name)]));
`);
export const openChat = inApp(`
  const commands = await get("platform/commands/common/commands", "ICommandService");
  commands.executeCommand("workbench.action.chat.open");
`);

export const closeChat = inApp(`
  const commands = await get("platform/commands/common/commands", "ICommandService");
  await commands.executeCommand("workbench.action.closeAuxiliaryBar");
`);
/** The permission picker of the open chat: whether its row and its words are really there to be seen, by size and place. */
export function level({ row, chip }) {
  const shown = (el) => {
    const r = el?.getBoundingClientRect();
    return !!r && r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  const bars = [...document.querySelectorAll(row)];
  const bar = bars.find(shown) ?? bars[0];
  const button = bar?.querySelector(chip);
  const label = button?.querySelector(".agent-host-chat-input-picker-label,.chat-input-picker-label,.sessions-chat-dropdown-label");
  const r = label?.getBoundingClientRect();
  const top = r && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return {
    words: label?.textContent.trim() ?? "",
    row: shown(bar),
    label: shown(label) && !!top && (button.contains(top) || top.contains(button)),
    height: Math.round(bar?.getBoundingClientRect().height ?? 0),
    width: Math.round(r?.width ?? 0),
  };
}

/** Whether the open chat is a local one and its content is there. */
export const localChatReady = inApp(`
  const widgets = await get("workbench/contrib/chat/browser/chat", "IChatWidgetService");
  const chats = await get("workbench/contrib/chat/common/chatService/chatService", "IChatService");
  const session = widgets.getWidgetsByLocations("panel")[0]?.viewModel?.sessionResource;
  return session?.scheme === "vscode-chat-session" && !!chats.getSession(session);
`);
/** Whether Claude's stand-in is in use: only that has this model. */
export const claudeReady = inApp(`
  const models = await get("workbench/contrib/chat/common/languageModels", "ILanguageModelsService");
  return models.getLanguageModelIds().some((id) => models.lookupLanguageModel(id)?.name === "Cove");
`);
/** How many models Codex and Claude offer in this window. */
export const agentModels = inApp(`
  const models = await get("workbench/contrib/chat/common/languageModels", "ILanguageModelsService");
  const types = ["agent-host-codex", "agent-host-claude"];
  return models.getLanguageModelIds().filter((id) => types.includes(models.lookupLanguageModel(id)?.targetChatSessionType)).length;
`);
/**
 * Whether the open chat has changed files, as VS Code sees it. `simulated` true makes this one chat say so, false takes that back,
 * and without it nothing is touched. Only the answer to that question changes, no file and no part of the look.
 */
export const chatEdits = (simulated) => inApp(`
  const widgets = await get("workbench/contrib/chat/browser/chat", "IChatWidgetService");
  const chats = await get("workbench/contrib/chat/common/chatService/chatService", "IChatService");
  const { AgentHostSnapshotController } = await load("workbench/contrib/chat/browser/agentSessions/agentHost/agentHostSnapshotController");
  const model = chats.getSession(widgets.getWidgetsByLocations("panel")[0].viewModel.sessionResource);
  const session = model.editingSession;
  if (${simulated === true}) session.hasEditsInRequest = () => true;
  if (${simulated === false}) delete session.hasEditsInRequest;
  const requests = model.getRequests();
  return {
    agentHost: session instanceof AgentHostSnapshotController,
    requests: requests.length,
    edits: requests.some((one) => session.hasEditsInRequest(one.id)),
  };
`);

/** Makes the chat pane one step wider or narrower, with VS Code's own commands. */
export const resizeChat = (how) => inApp(`
  const commands = await get("platform/commands/common/commands", "ICommandService");
  await commands.executeCommand("workbench.action.focusAuxiliaryBar");
  await commands.executeCommand("workbench.action.${how}ViewSize");
`);

/** Every setting that the Settings page shows right now, by its name in the settings file. */
export function settingKeys() {
  return [...document.querySelectorAll(".settings-editor-tree [data-key]")]
    .filter((el) => el.getBoundingClientRect().height > 0)
    .map((el) => ({ key: el.dataset.key, label: el.querySelector(".setting-item-label")?.textContent.trim() ?? "" }));
}
/** VS Code's buttons for the branch and the place of work under a chat, and whether one has a small arrow of its own or ours. */
export function placeButtons() {
  return [...document.querySelectorAll("[data-session-config-property]")]
    .filter((el) => el.getBoundingClientRect().width > 0 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
    .map((el) => {
      const label = el.querySelector(".action-label");
      const after = label && getComputedStyle(label, "::after").content;
      const name = el.dataset.sessionConfigProperty;
      return {
        name: ["branch", "isolation"].includes(name) ? name : "other",
        ourArrow: !!after && !["none", "normal"].includes(after),
        ownArrow: !!label?.querySelector(".codicon-chevron-down"),
      };
    });
}
