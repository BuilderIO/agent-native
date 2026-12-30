import {
  createNativeMessagingProvider,
  resolveResearchReplyProvider,
  type ProviderStatus,
  type ResearchReplyProvider,
} from "../integration/index.ts";
import {
  applyConfirmedTabGroups,
  canOpenSidebarFromPopup,
  captureActiveTabPageRef,
  captureActiveTabSelection,
  captureActiveTabTitleOnly,
  consumePendingDraft,
  copyTextToClipboard,
  createBrowserNativeTransport,
  createExtensionStorage,
  getExtensionApi,
  highlightQuoteOnActiveTab,
  loadCurrentWindowTabTitlesOptIn,
  openResearchSidebar,
} from "../shared/browserApi.ts";
import { MAX_NATIVE_TEXT_CHARS } from "../shared/identity.ts";
import {
  buildOrganizeTabsClipboardPrompt,
  buildOrganizeTabsNativePayload,
  buildSelectionQuestionPayload,
  buildWorkspaceSummaryPayload,
  normalizeHttpUrl,
  parseAndValidateTabOrganizationReply,
  sanitizeSingleLine,
  type WorkspaceSummaryItemInput,
} from "../shared/privacy.ts";
import { required } from "../shared/required.ts";
import {
  ResearchRepository,
  createInitialStoreState,
  exportWorkspaceMarkdown,
} from "../shared/storage.ts";
import type {
  PageAnnotation,
  ProposedTabGroup,
  ReplyAuthorRole,
  ResearchStoreState,
  TabCandidate,
  TabGroupColor,
} from "../shared/types.ts";

type ActiveTab = "ask" | "notes" | "workspaces" | "tabs";

interface BannerNotice {
  readonly tone: "ok" | "warn" | "error";
  readonly text: string;
}

const GROUP_COLORS: readonly TabGroupColor[] = [
  "blue",
  "cyan",
  "green",
  "purple",
  "orange",
  "pink",
  "yellow",
  "red",
  "grey",
];

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: Record<string, string | boolean | undefined>,
  ...children: Array<Node | string | null | undefined>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === false) continue;
      if (value === true) {
        node.setAttribute(key, "");
      } else if (key === "class") {
        node.className = value;
      } else {
        node.setAttribute(key, value);
      }
    }
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.appendChild(
      typeof child === "string" ? document.createTextNode(child) : child,
    );
  }
  return node;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function charCountClass(length: number): string {
  if (length > MAX_NATIVE_TEXT_CHARS) return "char-count over";
  if (length > MAX_NATIVE_TEXT_CHARS - 800) return "char-count warn";
  return "char-count";
}

class BrowserResearchApp {
  readonly #root: HTMLElement;
  readonly #repo: ResearchRepository;
  readonly #provider: ResearchReplyProvider;
  readonly #isPopup: boolean;

  #state: ResearchStoreState = createInitialStoreState();
  #providerStatus: ProviderStatus = {
    available: false,
    connected: false,
    label: "Offline (Clipboard)",
    detail:
      "Copy reviewed prompts for Agent-Native Desktop or connect local Claude Code.",
    capabilities: { selection: false, summary: false, organize: false },
  };

  #activeTab: ActiveTab = "ask";
  #banner: BannerNotice | null = null;
  #busy = false;

  // Ask @Claude draft state (opt-in context flags ALWAYS default to false)
  #askQuote = "";
  #askQuestion = "";
  #askPageTitle = "";
  #askPageUrl = "";
  #askIncludePageContext = false;
  #askThreadContext: { role: string; text: string }[] = [];
  #askIncludeThreadContext = false;
  #askEditedPayload: string | null = null;
  #askReplyText = "";
  #askReplySource = "";
  #askPasteReplyOpen = false;
  #askPasteReplyDraft = "";
  #askSourceAnnotationId: string | null = null;

  // Annotations state
  #annQuote = "";
  #annPrefix = "";
  #annSuffix = "";
  #annHeading = "";
  #annPageTitle = "";
  #annPageUrl = "";
  #annNote = "";
  #annFilter: "all" | "workspace" | "page" = "all";
  #annActivePageUrl = "";
  #annShowResolved = false;
  #replyDrafts = new Map<string, { role: ReplyAuthorRole; text: string }>();

  // Workspaces state
  #wsNewName = "";
  #wsNewDesc = "";
  #wsNoteTitle = "";
  #wsNoteText = "";
  #wsSelectedIds = new Set<string>();
  #wsSummaryPrompt = "";
  #wsPasteSummaryOpen = false;
  #wsPasteSummaryDraft = "";

  // Tabs state
  #tabCandidates: TabCandidate[] = [];
  #tabNextIndex = 1;
  #tabManualTitle = "";
  #tabPastePlanDraft = "";
  #tabPlan: ProposedTabGroup[] | null = null;
  #tabPlanUngrouped: string[] = [];
  #tabPlanSource = "";

  constructor(root: HTMLElement) {
    this.#root = root;
    this.#isPopup = document.documentElement.dataset.surface === "popup";
    this.#repo = new ResearchRepository(createExtensionStorage());

    const nativeProvider = createNativeMessagingProvider({
      transport: createBrowserNativeTransport(),
      readOptIn: async () => (await this.#repo.load()).nativeConnectOptIn,
      writeOptIn: async (enabled) => {
        this.#state = await this.#repo.setNativeConnectOptIn(enabled);
      },
    });
    // Allow Desktop integration to inject a custom ResearchReplyProvider; otherwise use opt-in native messaging + offline fallback.
    this.#provider = resolveResearchReplyProvider(nativeProvider);
  }

  async init(): Promise<void> {
    this.#state = await this.#repo.load();
    this.#providerStatus = await this.#provider.getStatus();

    const api = getExtensionApi();
    api?.runtime?.onMessage?.addListener((message, sender) => {
      if (
        sender.id === api.runtime?.id &&
        !sender.tab &&
        (message as { type?: string } | null)?.type === "selectionReady"
      ) {
        void this.#loadSelection();
      }
    });
    await this.#loadSelection();
    this.render();
  }

  async #loadSelection(): Promise<void> {
    const pending = await consumePendingDraft();
    if (pending) {
      if (pending.mode === "ask") {
        this.#activeTab = "ask";
        this.#resetAskDraft({
          quote: pending.quote,
          pageTitle: pending.pageTitle,
          pageUrl: pending.pageUrl,
        });
        this.#setBanner(
          "ok",
          "Selection loaded for review. Nothing was sent automatically.",
        );
      } else {
        this.#activeTab = "notes";
        this.#annQuote = pending.quote;
        this.#annPageTitle = pending.pageTitle;
        this.#annPageUrl = pending.pageUrl;
        this.#annActivePageUrl = pending.pageUrl;
        this.#setBanner("ok", "Selection loaded into annotation draft.");
      }
      this.render();
    }
  }

  #setBanner(tone: BannerNotice["tone"], text: string): void {
    this.#banner = { tone, text };
  }

  #activeWorkspace() {
    return (
      this.#state.workspaces.find(
        (w) => w.id === this.#state.activeWorkspaceId,
      ) ?? required(this.#state.workspaces[0])
    );
  }

  #resetAskDraft(next?: {
    readonly quote?: string;
    readonly question?: string;
    readonly pageTitle?: string;
    readonly pageUrl?: string;
    readonly threadContext?: readonly {
      readonly role: string;
      readonly text: string;
    }[];
    readonly sourceAnnotationId?: string | null;
  }): void {
    this.#askQuote = next?.quote ?? "";
    this.#askQuestion = next?.question ?? "";
    this.#askPageTitle = next?.pageTitle ?? "";
    this.#askPageUrl = next?.pageUrl ?? "";
    this.#askIncludePageContext = false;
    this.#askThreadContext = next?.threadContext
      ? next.threadContext.map((entry) => ({
          role: entry.role,
          text: entry.text,
        }))
      : [];
    this.#askIncludeThreadContext = false;
    this.#askEditedPayload = null;
    this.#askReplyText = "";
    this.#askReplySource = "";
    this.#askPasteReplyOpen = false;
    this.#askPasteReplyDraft = "";
    this.#askSourceAnnotationId = next?.sourceAnnotationId ?? null;
  }

  #hasAskContent(): boolean {
    if (this.#askEditedPayload !== null) {
      return this.#askEditedPayload.trim().length > 0;
    }
    return (
      this.#askQuote.trim().length > 0 || this.#askQuestion.trim().length > 0
    );
  }

  #computedAskPayload(): string {
    if (this.#askEditedPayload !== null) {
      return this.#askEditedPayload;
    }
    return buildSelectionQuestionPayload({
      question: this.#askQuestion,
      quote: this.#askQuote,
      includePageContext: this.#askIncludePageContext,
      includeThreadContext: this.#askIncludeThreadContext,
      pageTitle: this.#askPageTitle,
      pageUrl: this.#askPageUrl,
      workspaceName: this.#activeWorkspace().name,
      threadContext: this.#askThreadContext,
    });
  }

  #workspaceSelectableItems(): WorkspaceSummaryItemInput[] {
    const wsId = this.#state.activeWorkspaceId;
    const items: WorkspaceSummaryItemInput[] = [];

    for (const ann of this.#state.annotations) {
      if (ann.workspaceId !== wsId) continue;
      const replyLines = ann.replies
        .map((r) => `[${r.role}] ${r.text}`)
        .join(" | ");
      const combined = [ann.note, replyLines].filter(Boolean).join("\n");
      items.push({
        id: ann.id,
        kind: "annotation",
        title: ann.pageTitle,
        quote: ann.quote,
        text: combined || "(quoted excerpt)",
        url: ann.pageUrl,
      });
    }

    for (const item of this.#state.workspaceItems) {
      if (item.workspaceId !== wsId) continue;
      const combined = item.answer
        ? `${item.text}\nReply: ${item.answer}`
        : item.text;
      items.push({
        id: item.id,
        kind: item.kind,
        title: item.title,
        ...(item.quote ? { quote: item.quote } : {}),
        text: combined,
        ...(item.url ? { url: item.url } : {}),
      });
    }

    return items;
  }

  async #handleConnectToggle(): Promise<void> {
    if (this.#busy) return;
    if (this.#providerStatus.connected) {
      if (!this.#provider.disconnect) return;
      this.#busy = true;
      this.render();
      try {
        this.#providerStatus = await this.#provider.disconnect();
        this.#setBanner(
          "ok",
          "Disconnected local Claude Code. Offline Copy for Desktop remains available.",
        );
      } finally {
        this.#busy = false;
        this.render();
      }
      return;
    }

    if (!this.#provider.connect) return;
    this.#busy = true;
    this.render();
    try {
      const result = await this.#provider.connect();
      this.#providerStatus = await this.#provider.getStatus();
      if (result.status === "ok") {
        this.#setBanner("ok", result.value.detail);
      } else if (result.status === "declined") {
        this.#setBanner("warn", result.reason);
      } else if (result.status === "unavailable") {
        this.#setBanner("warn", result.reason);
      } else {
        this.#setBanner("error", result.message);
      }
    } finally {
      this.#busy = false;
      this.render();
    }
  }

  async #handleCaptureSelectionFor(target: "ask" | "notes"): Promise<void> {
    const result = await captureActiveTabSelection();
    if (!result.ok) {
      this.#setBanner("warn", result.error);
      this.render();
      return;
    }
    const { capture } = result;
    if (target === "ask") {
      this.#resetAskDraft({
        quote: capture.quote,
        question: this.#askSourceAnnotationId ? "" : this.#askQuestion,
        pageTitle: capture.page.title,
        pageUrl: capture.page.url,
      });
      this.#setBanner(
        capture.quote ? "ok" : "warn",
        capture.quote
          ? "Captured selected text from active tab. Review before copying or sending."
          : "No text was highlighted on the active tab. You can paste an excerpt below.",
      );
    } else {
      this.#annQuote = capture.quote;
      this.#annPrefix = capture.prefix;
      this.#annSuffix = capture.suffix;
      this.#annHeading = capture.heading;
      this.#annPageTitle = capture.page.title;
      this.#annPageUrl = capture.page.url;
      this.#annActivePageUrl = capture.page.normalizedUrl;
      this.#setBanner(
        "ok",
        capture.quote
          ? "Captured selection for annotation."
          : "Captured active page URL. Add a quote or note to save.",
      );
    }
    this.render();
  }

  async #handleCopyText(text: string, successMessage: string): Promise<void> {
    if (!text.trim()) {
      this.#setBanner("warn", "Nothing to copy yet.");
      this.render();
      return;
    }
    const copied = await copyTextToClipboard(text);
    this.#setBanner(
      copied ? "ok" : "error",
      copied
        ? successMessage
        : "Clipboard copy failed in this browser context.",
    );
    this.render();
  }

  async #handleSendAsk(): Promise<void> {
    if (this.#busy) return;
    const payload = this.#computedAskPayload();
    if (!payload.trim()) {
      this.#setBanner(
        "warn",
        "Add a question or selected text before sending.",
      );
      this.render();
      return;
    }
    if (payload.length > MAX_NATIVE_TEXT_CHARS) {
      this.#setBanner(
        "error",
        `Payload exceeds ${MAX_NATIVE_TEXT_CHARS} characters. Trim it before sending.`,
      );
      this.render();
      return;
    }

    this.#busy = true;
    this.render();
    try {
      const result = await this.#provider.requestSelectionReply({
        kind: "selection",
        text: payload,
        userConfirmedAt: new Date().toISOString(),
      });
      this.#providerStatus = await this.#provider.getStatus();
      if (result.status === "ok") {
        this.#askReplyText = result.value.text;
        this.#askReplySource = result.value.sourceLabel;
        if (this.#askSourceAnnotationId) {
          const saved = await this.#repo.addAnnotationReply(
            this.#askSourceAnnotationId,
            {
              role: "assistant",
              text: result.value.text,
              sourceLabel: result.value.sourceLabel,
            },
          );
          this.#state = saved.state;
        }
        this.#setBanner(
          "ok",
          `Reply received from ${result.value.sourceLabel}.`,
        );
      } else if (result.status === "unavailable") {
        this.#setBanner("warn", `${result.reason}`);
      } else if (result.status === "declined") {
        this.#setBanner("warn", result.reason);
      } else {
        this.#setBanner("error", result.message);
      }
    } finally {
      this.#busy = false;
      this.render();
    }
  }

  async #handleRequestSummary(
    selectedItems: readonly WorkspaceSummaryItemInput[],
    payload: string,
  ): Promise<void> {
    if (this.#busy) return;
    if (selectedItems.length === 0) {
      this.#setBanner(
        "warn",
        "Check at least one workspace item to include in the summary.",
      );
      this.render();
      return;
    }
    if (payload.length > MAX_NATIVE_TEXT_CHARS) {
      this.#setBanner(
        "error",
        `Summary payload exceeds ${MAX_NATIVE_TEXT_CHARS} characters. Uncheck items to stay under the limit.`,
      );
      this.render();
      return;
    }
    this.#busy = true;
    this.render();
    try {
      const result = await this.#provider.requestWorkspaceSummary({
        kind: "summary",
        text: payload,
        userConfirmedAt: new Date().toISOString(),
      });
      this.#providerStatus = await this.#provider.getStatus();
      if (result.status === "ok") {
        const saved = await this.#repo.addWorkspaceSummary({
          workspaceId: this.#state.activeWorkspaceId,
          prompt: this.#wsSummaryPrompt,
          text: result.value.text,
          includedItemIds: selectedItems.map((i) => i.id),
          sourceLabel: result.value.sourceLabel,
        });
        this.#state = saved.state;
        this.#setBanner(
          "ok",
          `Summary saved from ${result.value.sourceLabel}.`,
        );
      } else if (result.status === "unavailable") {
        this.#setBanner("warn", result.reason);
      } else if (result.status === "declined") {
        this.#setBanner("warn", result.reason);
      } else {
        this.#setBanner("error", result.message);
      }
    } finally {
      this.#busy = false;
      this.render();
    }
  }

  #addTabCandidate(candidate: Omit<TabCandidate, "key">): boolean {
    if (
      typeof candidate.tabId === "number" &&
      this.#tabCandidates.some((existing) => existing.tabId === candidate.tabId)
    ) {
      return false;
    }
    const key = `t${this.#tabNextIndex}`;
    this.#tabNextIndex += 1;
    this.#tabCandidates = [...this.#tabCandidates, { ...candidate, key }];
    return true;
  }

  async #handleRequestTabOrg(): Promise<void> {
    if (this.#busy) return;
    const chosen = this.#tabCandidates
      .filter((t) => t.selected)
      .map((t) => ({ key: t.key, title: t.title }));
    const built = buildOrganizeTabsNativePayload(chosen);
    if (!built.ok) {
      this.#setBanner("warn", built.error);
      this.render();
      return;
    }
    this.#busy = true;
    this.render();
    try {
      const result = await this.#provider.requestTabOrganization({
        kind: "organize",
        tabs: chosen,
        userConfirmedAt: new Date().toISOString(),
      });
      this.#providerStatus = await this.#provider.getStatus();
      if (result.status === "ok") {
        this.#tabPlan = result.value.plan.groups.map((g) => ({ ...g }));
        this.#tabPlanUngrouped = [...result.value.plan.ungroupedKeys];
        this.#tabPlanSource = result.value.sourceLabel;
        this.#setBanner(
          "ok",
          `Validated ${this.#tabPlan.length} proposed group(s) from ${result.value.sourceLabel}. Review and confirm before applying.`,
        );
      } else if (result.status === "unavailable") {
        this.#setBanner("warn", result.reason);
      } else if (result.status === "declined") {
        this.#setBanner("warn", result.reason);
      } else {
        this.#setBanner("error", result.message);
      }
    } finally {
      this.#busy = false;
      this.render();
    }
  }

  render(): void {
    this.#root.replaceChildren();

    this.#root.appendChild(this.#renderTopbar());
    this.#root.appendChild(this.#renderTabs());
    if (this.#banner) {
      this.#root.appendChild(this.#renderBanner(this.#banner));
    }

    const main = el("main", { class: "main-scroll" });
    if (this.#activeTab === "ask") {
      main.appendChild(this.#renderAskTab());
    } else if (this.#activeTab === "notes") {
      main.appendChild(this.#renderNotesTab());
    } else if (this.#activeTab === "workspaces") {
      main.appendChild(this.#renderWorkspacesTab());
    } else {
      main.appendChild(this.#renderTabOrganizerTab());
    }
    this.#root.appendChild(main);
  }

  #renderTopbar(): HTMLElement {
    const header = el("header", { class: "topbar" });

    const topRow = el("div", { class: "topbar-row" });
    const brand = el(
      "div",
      { class: "brand" },
      el("span", { class: "brand-mark" }, "R"),
      el("span", { class: "brand-title" }, "Browser Research"),
    );
    topRow.appendChild(brand);

    const rightControls = el("div", { class: "row" });
    const wsSelect = el("select", {
      "aria-label": "Active workspace",
      style: "width:auto;max-width:140px;padding:3px 6px;font-size:11.5px;",
    });
    for (const ws of this.#state.workspaces) {
      const opt = el(
        "option",
        { value: ws.id, selected: ws.id === this.#state.activeWorkspaceId },
        ws.name,
      );
      wsSelect.appendChild(opt);
    }
    wsSelect.addEventListener("change", () => {
      void this.#repo.setActiveWorkspace(wsSelect.value).then((next) => {
        this.#state = next;
        this.#wsSelectedIds.clear();
        this.render();
      });
    });
    rightControls.appendChild(wsSelect);

    if (this.#isPopup && canOpenSidebarFromPopup()) {
      const openBtn = el(
        "button",
        { class: "btn btn-xs", type: "button" },
        "Sidebar",
      );
      openBtn.addEventListener("click", () => {
        void openResearchSidebar().then((opened) => {
          if (opened) {
            window.close();
          } else {
            this.#setBanner(
              "warn",
              "Open the browser sidebar manually (Alt+Shift+R).",
            );
            this.render();
          }
        });
      });
      rightControls.appendChild(openBtn);
    }

    topRow.appendChild(rightControls);
    header.appendChild(topRow);

    // Connection / opt-in nativeMessaging strip
    const conn = el("div", { class: "connection-strip" });
    const statusPill = el(
      "div",
      { class: "status-pill", title: this.#providerStatus.detail },
      el("span", {
        class: this.#providerStatus.connected
          ? "status-dot connected"
          : "status-dot",
      }),
      el("span", {}, this.#providerStatus.label),
    );
    conn.appendChild(statusPill);

    const connActions = el("div", { class: "row" });
    if (this.#provider.connect) {
      if (!this.#providerStatus.connected) {
        const connectBtn = el(
          "button",
          { class: "btn btn-xs", type: "button", disabled: this.#busy },
          this.#busy ? "Connecting..." : "Connect local Claude Code",
        );
        connectBtn.addEventListener("click", () => {
          void this.#handleConnectToggle();
        });
        connActions.appendChild(connectBtn);
      } else {
        const checkBtn = el(
          "button",
          { class: "btn btn-xs", type: "button", disabled: this.#busy },
          "Check",
        );
        checkBtn.addEventListener("click", () => {
          void this.#handleConnectToggleCheck();
        });
        const disconnectBtn = el(
          "button",
          { class: "btn btn-xs", type: "button", disabled: this.#busy },
          "Disconnect",
        );
        disconnectBtn.addEventListener("click", () => {
          void this.#handleConnectToggle();
        });
        connActions.appendChild(checkBtn);
        connActions.appendChild(disconnectBtn);
      }
    }
    conn.appendChild(connActions);
    header.appendChild(conn);

    header.appendChild(
      el(
        "div",
        { class: "privacy-note" },
        "Explicit actions only · No background page capture · Local storage only on save",
      ),
    );

    return header;
  }

  async #handleConnectToggleCheck(): Promise<void> {
    if (this.#busy || !this.#provider.connect) return;
    this.#busy = true;
    this.render();
    try {
      const result = await this.#provider.connect();
      this.#providerStatus = await this.#provider.getStatus();
      if (result.status === "ok") {
        this.#setBanner("ok", result.value.detail);
      } else if (
        result.status === "unavailable" ||
        result.status === "declined"
      ) {
        this.#setBanner("warn", result.reason);
      } else {
        this.#setBanner("error", result.message);
      }
    } finally {
      this.#busy = false;
      this.render();
    }
  }

  #renderTabs(): HTMLElement {
    const nav = el("nav", { class: "tabbar", role: "tablist" });
    const items: { id: ActiveTab; label: string; count?: number }[] = [
      { id: "ask", label: "Ask" },
      { id: "notes", label: "Notes", count: this.#state.annotations.length },
      {
        id: "workspaces",
        label: "Workspaces",
        count: this.#state.workspaces.length,
      },
      {
        id: "tabs",
        label: "Tabs",
        count: this.#tabCandidates.filter((t) => t.selected).length,
      },
    ];
    for (const item of items) {
      const btn = el(
        "button",
        {
          class: this.#activeTab === item.id ? "tab-btn active" : "tab-btn",
          type: "button",
          role: "tab",
          "aria-selected": String(this.#activeTab === item.id),
        },
        item.label,
        item.count !== undefined && item.count > 0
          ? el("span", { class: "badge" }, String(item.count))
          : null,
      );
      btn.addEventListener("click", () => {
        this.#activeTab = item.id;
        this.render();
      });
      nav.appendChild(btn);
    }
    return nav;
  }

  #renderBanner(notice: BannerNotice): HTMLElement {
    const closeBtn = el(
      "button",
      { class: "btn btn-xs", type: "button", "aria-label": "Dismiss" },
      "×",
    );
    closeBtn.addEventListener("click", () => {
      this.#banner = null;
      this.render();
    });
    return el(
      "div",
      { class: `banner ${notice.tone}`, role: "status" },
      el("span", {}, notice.text),
      closeBtn,
    );
  }

  #renderAskTab(): HTMLElement {
    const container = el("div", { class: "stack" });
    const payload = this.#computedAskPayload();
    const hasContent = this.#hasAskContent() && payload.trim().length > 0;
    const canSend =
      this.#providerStatus.connected &&
      this.#providerStatus.capabilities.selection &&
      hasContent &&
      payload.length <= MAX_NATIVE_TEXT_CHARS &&
      !this.#busy;

    const card = el("section", { class: "card" });
    const header = el(
      "div",
      { class: "card-header" },
      el("h2", { class: "card-title" }, "Ask @Claude about selection"),
    );
    const headerActions = el("div", { class: "row" });
    const captureBtn = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Capture selection",
    );
    captureBtn.addEventListener("click", () => {
      void this.#handleCaptureSelectionFor("ask");
    });
    const clearBtn = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Clear",
    );
    clearBtn.addEventListener("click", () => {
      this.#resetAskDraft();
      this.render();
    });
    headerActions.append(captureBtn, clearBtn);
    header.appendChild(headerActions);
    card.appendChild(header);

    // Selected quote input
    card.appendChild(
      el("label", { class: "field-label", for: "ask-quote" }, "Selected text"),
    );
    const quoteArea = el("textarea", {
      id: "ask-quote",
      placeholder:
        "Highlight text on the active tab and click Capture selection, or paste an excerpt...",
    });
    quoteArea.value = this.#askQuote;
    quoteArea.addEventListener("input", () => {
      this.#askQuote = quoteArea.value;
      this.#askEditedPayload = null;
      this.#refreshAskReviewInPlace();
    });
    card.appendChild(quoteArea);

    // Question input
    card.appendChild(
      el("label", { class: "field-label", for: "ask-question" }, "Question"),
    );
    const questionInput = el("input", {
      id: "ask-question",
      type: "text",
      placeholder: "@Claude What are the assumptions or gaps in this claim?",
    });
    questionInput.value = this.#askQuestion;
    questionInput.addEventListener("input", () => {
      this.#askQuestion = questionInput.value;
      this.#askEditedPayload = null;
      this.#refreshAskReviewInPlace();
    });
    card.appendChild(questionInput);

    if (this.#askPageUrl || this.#askPageTitle) {
      const ctxRow = el("label", { class: "check-row" });
      const ctxBox = el("input", { type: "checkbox" });
      ctxBox.checked = this.#askIncludePageContext;
      ctxBox.addEventListener("change", () => {
        this.#askIncludePageContext = ctxBox.checked;
        this.#askEditedPayload = null;
        this.render();
      });
      ctxRow.append(
        ctxBox,
        el(
          "span",
          { class: "muted" },
          `Include page title & URL (${this.#askPageTitle || this.#askPageUrl})`,
        ),
      );
      card.appendChild(ctxRow);
    }

    if (this.#askThreadContext.length > 0) {
      const threadRow = el("label", { class: "check-row" });
      const threadBox = el("input", { type: "checkbox" });
      threadBox.checked = this.#askIncludeThreadContext;
      threadBox.addEventListener("change", () => {
        this.#askIncludeThreadContext = threadBox.checked;
        this.#askEditedPayload = null;
        this.render();
      });
      threadRow.append(
        threadBox,
        el(
          "span",
          { class: "muted" },
          `Include ${this.#askThreadContext.length} prior local thread repl${this.#askThreadContext.length === 1 ? "y" : "ies"}`,
        ),
      );
      card.appendChild(threadRow);
    }

    // Exact reviewed payload box
    const reviewLabel = el(
      "div",
      { class: "field-label" },
      el("span", {}, "Exact payload to copy or send"),
      el(
        "span",
        { id: "ask-char-count", class: charCountClass(payload.length) },
        `${payload.length} / ${MAX_NATIVE_TEXT_CHARS}`,
      ),
    );
    card.appendChild(reviewLabel);

    const payloadArea = el("textarea", {
      id: "ask-payload-preview",
      class: "mono-preview",
      style: "min-height:92px;",
      "aria-label": "Exact reviewed payload",
    });
    payloadArea.value = payload;
    payloadArea.addEventListener("input", () => {
      this.#askEditedPayload = payloadArea.value;
      const hasTyped = payloadArea.value.trim().length > 0;
      const countEl = document.getElementById("ask-char-count");
      if (countEl) {
        countEl.textContent = `${payloadArea.value.length} / ${MAX_NATIVE_TEXT_CHARS}`;
        countEl.className = charCountClass(payloadArea.value.length);
      }
      const copyBtnEl = document.getElementById(
        "ask-copy-btn",
      ) as HTMLButtonElement | null;
      if (copyBtnEl) {
        copyBtnEl.disabled = !hasTyped;
      }
      const sendBtnEl = document.getElementById(
        "ask-send-btn",
      ) as HTMLButtonElement | null;
      if (sendBtnEl) {
        sendBtnEl.disabled = !(
          this.#providerStatus.connected &&
          this.#providerStatus.capabilities.selection &&
          hasTyped &&
          payloadArea.value.length <= MAX_NATIVE_TEXT_CHARS &&
          !this.#busy
        );
      }
    });
    card.appendChild(payloadArea);

    card.appendChild(
      el(
        "div",
        { class: "disclosure" },
        "Claude Code sees only the exact reviewed text above (max 8,000 chars). Nothing is sent automatically.",
      ),
    );

    const actions = el("div", { class: "row" });
    const copyBtn = el(
      "button",
      {
        id: "ask-copy-btn",
        class: "btn",
        type: "button",
        disabled: !hasContent,
      },
      "Copy for Desktop",
    );
    copyBtn.addEventListener("click", () => {
      void this.#handleCopyText(
        this.#computedAskPayload(),
        "Copied @Claude question to clipboard. Paste into Agent-Native Desktop.",
      );
    });

    const sendBtn = el(
      "button",
      {
        id: "ask-send-btn",
        class: "btn btn-primary",
        type: "button",
        disabled: !canSend,
        title: this.#providerStatus.connected
          ? "Send reviewed text to local Claude Code"
          : "Connect local Claude Code above, or use Copy for Desktop",
      },
      this.#busy ? "Sending..." : "Send to Claude Code",
    );
    sendBtn.addEventListener("click", () => {
      void this.#handleSendAsk();
    });

    const pasteToggle = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Paste Desktop reply",
    );
    pasteToggle.addEventListener("click", () => {
      this.#askPasteReplyOpen = !this.#askPasteReplyOpen;
      this.render();
    });

    actions.append(copyBtn, sendBtn, pasteToggle);
    card.appendChild(actions);

    if (this.#askPasteReplyOpen) {
      const pasteBox = el("div", { class: "stack" });
      const pasteArea = el("textarea", {
        placeholder:
          "Paste Claude's reply from Agent-Native Desktop to save it locally...",
      });
      pasteArea.value = this.#askPasteReplyDraft;
      pasteArea.addEventListener("input", () => {
        this.#askPasteReplyDraft = pasteArea.value;
      });
      const savePastedBtn = el(
        "button",
        { class: "btn btn-xs", type: "button" },
        "Attach reply",
      );
      savePastedBtn.addEventListener("click", () => {
        const text = this.#askPasteReplyDraft.trim();
        if (!text) return;
        this.#askReplyText = text;
        this.#askReplySource = "Pasted from Desktop";
        this.#askPasteReplyDraft = "";
        this.#askPasteReplyOpen = false;
        if (this.#askSourceAnnotationId) {
          void this.#repo
            .addAnnotationReply(this.#askSourceAnnotationId, {
              role: "assistant",
              text,
              sourceLabel: "Pasted from Desktop",
            })
            .then(({ state }) => {
              this.#state = state;
              this.#setBanner(
                "ok",
                "Attached pasted Desktop reply to annotation thread.",
              );
              this.render();
            });
        } else {
          this.#setBanner("ok", "Attached pasted Desktop reply.");
          this.render();
        }
      });
      pasteBox.append(pasteArea, el("div", { class: "row" }, savePastedBtn));
      card.appendChild(pasteBox);
    }

    container.appendChild(card);

    if (this.#askReplyText) {
      const replyCard = el("section", { class: "card" });
      replyCard.appendChild(
        el(
          "div",
          { class: "card-header" },
          el(
            "h3",
            { class: "card-title" },
            `Reply (${this.#askReplySource || "Local"})`,
          ),
          el(
            "div",
            { class: "row" },
            (() => {
              const btn = el(
                "button",
                { class: "btn btn-xs", type: "button" },
                "Save to workspace",
              );
              btn.addEventListener("click", () => {
                void this.#repo
                  .addWorkspaceItem({
                    workspaceId: this.#state.activeWorkspaceId,
                    kind: "qa",
                    title: sanitizeSingleLine(
                      this.#askQuestion || this.#askPageTitle || "Claude Q&A",
                      120,
                    ),
                    quote: this.#askQuote,
                    url: this.#askIncludePageContext
                      ? this.#askPageUrl
                      : undefined,
                    text: this.#askQuestion || this.#computedAskPayload(),
                    answer: this.#askReplyText,
                  })
                  .then(({ state }) => {
                    this.#state = state;
                    this.#setBanner(
                      "ok",
                      `Saved Q&A to workspace "${this.#activeWorkspace().name}".`,
                    );
                    this.render();
                  });
              });
              return btn;
            })(),
            (() => {
              const btn = el(
                "button",
                { class: "btn btn-xs", type: "button" },
                "Copy",
              );
              btn.addEventListener("click", () => {
                void this.#handleCopyText(
                  this.#askReplyText,
                  "Copied reply to clipboard.",
                );
              });
              return btn;
            })(),
          ),
        ),
      );
      replyCard.appendChild(
        el("div", { class: "reply-output" }, this.#askReplyText),
      );
      container.appendChild(replyCard);
    }

    return container;
  }

  #refreshAskReviewInPlace(): void {
    const payload = this.#computedAskPayload();
    const hasContent = this.#hasAskContent() && payload.trim().length > 0;
    const area = document.getElementById(
      "ask-payload-preview",
    ) as HTMLTextAreaElement | null;
    if (area) area.value = payload;
    const countEl = document.getElementById("ask-char-count");
    if (countEl) {
      countEl.textContent = `${payload.length} / ${MAX_NATIVE_TEXT_CHARS}`;
      countEl.className = charCountClass(payload.length);
    }
    const copyBtnEl = document.getElementById(
      "ask-copy-btn",
    ) as HTMLButtonElement | null;
    if (copyBtnEl) {
      copyBtnEl.disabled = !hasContent;
    }
    const sendBtnEl = document.getElementById(
      "ask-send-btn",
    ) as HTMLButtonElement | null;
    if (sendBtnEl) {
      sendBtnEl.disabled = !(
        this.#providerStatus.connected &&
        this.#providerStatus.capabilities.selection &&
        hasContent &&
        payload.length <= MAX_NATIVE_TEXT_CHARS &&
        !this.#busy
      );
    }
  }

  #renderNotesTab(): HTMLElement {
    const container = el("div", { class: "stack" });

    // Create annotation card
    const createCard = el("section", { class: "card" });
    const header = el(
      "div",
      { class: "card-header" },
      el("h2", { class: "card-title" }, "New page annotation"),
    );
    const capActions = el("div", { class: "row" });
    const capSel = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Capture selection",
    );
    capSel.addEventListener("click", () => {
      void this.#handleCaptureSelectionFor("notes");
    });
    const capPage = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Active page",
    );
    capPage.addEventListener("click", () => {
      void captureActiveTabPageRef().then((res) => {
        if (!res.ok) {
          this.#setBanner("warn", res.error);
        } else {
          this.#annPageTitle = res.page.title;
          this.#annPageUrl = res.page.url;
          this.#annActivePageUrl = res.page.normalizedUrl;
          this.#setBanner("ok", `Loaded active page "${res.page.title}".`);
        }
        this.render();
      });
    });
    capActions.append(capSel, capPage);
    header.appendChild(capActions);
    createCard.appendChild(header);

    const urlInput = el("input", {
      type: "text",
      placeholder: "Page URL (https://...)",
      "aria-label": "Page URL",
    });
    urlInput.value = this.#annPageUrl;
    urlInput.addEventListener("input", () => {
      this.#annPageUrl = urlInput.value;
    });

    const quoteInput = el("textarea", {
      placeholder: "Quoted passage (optional for page-level notes)...",
      style: "min-height:46px;",
    });
    quoteInput.value = this.#annQuote;
    quoteInput.addEventListener("input", () => {
      this.#annQuote = quoteInput.value;
    });

    const noteInput = el("textarea", {
      placeholder: "Your note or question about this passage...",
      style: "min-height:52px;",
    });
    noteInput.value = this.#annNote;
    noteInput.addEventListener("input", () => {
      this.#annNote = noteInput.value;
    });

    const saveBtn = el(
      "button",
      { class: "btn btn-primary btn-xs", type: "button" },
      "Save annotation",
    );
    saveBtn.addEventListener("click", () => {
      void this.#repo
        .addAnnotation({
          pageUrl: this.#annPageUrl,
          pageTitle: this.#annPageTitle || this.#annPageUrl,
          quote: this.#annQuote,
          prefix: this.#annPrefix,
          suffix: this.#annSuffix,
          heading: this.#annHeading,
          note: this.#annNote,
          workspaceId: this.#state.activeWorkspaceId,
        })
        .then(({ state }) => {
          this.#state = state;
          this.#annQuote = "";
          this.#annNote = "";
          this.#annPrefix = "";
          this.#annSuffix = "";
          this.#annHeading = "";
          this.#setBanner("ok", "Annotation saved locally.");
          this.render();
        })
        .catch((err: unknown) => {
          this.#setBanner(
            "warn",
            err instanceof Error ? err.message : "Could not save annotation.",
          );
          this.render();
        });
    });

    createCard.append(
      urlInput,
      quoteInput,
      noteInput,
      el(
        "div",
        { class: "row-between" },
        el(
          "span",
          { class: "muted" },
          `Workspace: ${this.#activeWorkspace().name}`,
        ),
        saveBtn,
      ),
    );
    container.appendChild(createCard);

    // Filter strip
    const filterBar = el("div", { class: "row-between" });
    const filterBtns = el("div", { class: "row" });
    const filters: { id: "all" | "workspace" | "page"; label: string }[] = [
      { id: "all", label: "All" },
      { id: "workspace", label: "Workspace" },
      { id: "page", label: "Active page" },
    ];
    for (const f of filters) {
      const btn = el(
        "button",
        {
          class:
            this.#annFilter === f.id ? "btn btn-xs btn-primary" : "btn btn-xs",
          type: "button",
        },
        f.label,
      );
      btn.addEventListener("click", () => {
        if (f.id === "page" && !this.#annActivePageUrl) {
          void captureActiveTabPageRef().then((res) => {
            if (res.ok) {
              this.#annActivePageUrl = res.page.normalizedUrl;
            }
            this.#annFilter = f.id;
            this.render();
          });
          return;
        }
        this.#annFilter = f.id;
        this.render();
      });
      filterBtns.appendChild(btn);
    }

    const resolvedToggle = el("label", { class: "check-row" });
    const resolvedBox = el("input", { type: "checkbox" });
    resolvedBox.checked = this.#annShowResolved;
    resolvedBox.addEventListener("change", () => {
      this.#annShowResolved = resolvedBox.checked;
      this.render();
    });
    resolvedToggle.append(
      resolvedBox,
      el("span", { class: "muted" }, "Show resolved"),
    );
    filterBar.append(filterBtns, resolvedToggle);
    container.appendChild(filterBar);

    const visible = this.#state.annotations.filter((ann) => {
      if (!this.#annShowResolved && ann.resolved) return false;
      if (
        this.#annFilter === "workspace" &&
        ann.workspaceId !== this.#state.activeWorkspaceId
      ) {
        return false;
      }
      if (
        this.#annFilter === "page" &&
        this.#annActivePageUrl &&
        ann.normalizedUrl !== this.#annActivePageUrl
      ) {
        return false;
      }
      return true;
    });

    if (visible.length === 0) {
      container.appendChild(
        el(
          "div",
          { class: "empty-state" },
          "No saved annotations match this filter yet. Highlight text on any page and click Capture selection.",
        ),
      );
      return container;
    }

    for (const ann of visible) {
      container.appendChild(this.#renderAnnotationCard(ann));
    }

    return container;
  }

  #renderAnnotationCard(ann: PageAnnotation): HTMLElement {
    const card = el("article", {
      class: ann.resolved ? "card resolved-card" : "card",
    });
    const safeHref = normalizeHttpUrl(ann.pageUrl);
    const titleNode = safeHref
      ? el(
          "a",
          {
            class: "link-btn",
            href: safeHref,
            target: "_blank",
            rel: "noopener noreferrer",
          },
          ann.pageTitle,
        )
      : el("span", { class: "card-title" }, ann.pageTitle);

    card.appendChild(
      el(
        "div",
        { class: "card-header" },
        titleNode,
        el("span", { class: "muted" }, formatTime(ann.createdAt)),
      ),
    );

    if (ann.heading) {
      card.appendChild(
        el("div", { class: "muted" }, `Section: ${ann.heading}`),
      );
    }
    if (ann.quote) {
      card.appendChild(el("blockquote", { class: "quote-box" }, ann.quote));
    }
    if (ann.note) {
      card.appendChild(el("div", {}, ann.note));
    }

    const actions = el("div", { class: "row" });
    if (ann.quote) {
      const hlBtn = el(
        "button",
        { class: "btn btn-xs", type: "button" },
        "Highlight",
      );
      hlBtn.addEventListener("click", () => {
        void highlightQuoteOnActiveTab(ann.quote, ann.id).then((res) => {
          if (!res.ok) {
            this.#setBanner("warn", res.error);
          } else {
            this.#setBanner(
              res.matched ? "ok" : "warn",
              res.matched
                ? "Highlighted quote on the active page."
                : "Quote was not found verbatim on the active page.",
            );
          }
          this.render();
        });
      });
      actions.appendChild(hlBtn);
    }

    const askBtn = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Ask @Claude",
    );
    askBtn.addEventListener("click", () => {
      this.#resetAskDraft({
        quote: ann.quote,
        question: ann.note,
        pageTitle: ann.pageTitle,
        pageUrl: ann.pageUrl,
        threadContext: ann.replies.map((r) => ({ role: r.role, text: r.text })),
        sourceAnnotationId: ann.id,
      });
      this.#activeTab = "ask";
      this.#setBanner(
        "ok",
        "Loaded annotation into Ask tab. Page URL and prior replies stay off unless checked.",
      );
      this.render();
    });

    const resolveBtn = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      ann.resolved ? "Reopen" : "Resolve",
    );
    resolveBtn.addEventListener("click", () => {
      void this.#repo.toggleAnnotationResolved(ann.id).then((state) => {
        this.#state = state;
        this.render();
      });
    });

    const deleteBtn = el(
      "button",
      { class: "btn btn-xs btn-danger", type: "button" },
      "Delete",
    );
    deleteBtn.addEventListener("click", () => {
      void this.#repo.deleteAnnotation(ann.id).then((state) => {
        this.#state = state;
        this.#wsSelectedIds.delete(ann.id);
        this.render();
      });
    });

    actions.append(askBtn, resolveBtn, deleteBtn);
    card.appendChild(actions);

    // Threaded local replies
    if (ann.replies.length > 0) {
      const list = el("div", { class: "reply-list" });
      for (const reply of ann.replies) {
        const delRep = el(
          "button",
          { class: "btn btn-xs", type: "button", "aria-label": "Delete reply" },
          "×",
        );
        delRep.addEventListener("click", () => {
          void this.#repo
            .deleteAnnotationReply(ann.id, reply.id)
            .then((state) => {
              this.#state = state;
              this.render();
            });
        });
        const label =
          reply.role === "assistant"
            ? reply.sourceLabel || "Claude"
            : reply.role === "user"
              ? "You"
              : "Note";
        list.appendChild(
          el(
            "div",
            { class: "reply-item" },
            el(
              "div",
              { class: "row-between" },
              el(
                "span",
                {
                  class:
                    reply.role === "assistant"
                      ? "role-pill assistant"
                      : "role-pill",
                },
                label,
              ),
              el(
                "div",
                { class: "row" },
                el("span", { class: "muted" }, formatTime(reply.createdAt)),
                delRep,
              ),
            ),
            el(
              "div",
              { style: "white-space:pre-wrap;word-break:break-word;" },
              reply.text,
            ),
          ),
        );
      }
      card.appendChild(list);
    }

    const draft = this.#replyDrafts.get(ann.id) ?? {
      role: "note" as ReplyAuthorRole,
      text: "",
    };
    const replyRow = el("div", { class: "stack" });
    const replyInput = el("input", {
      type: "text",
      placeholder: "Add a local reply or paste a Desktop reply...",
    });
    replyInput.value = draft.text;
    replyInput.addEventListener("input", () => {
      this.#replyDrafts.set(ann.id, {
        role: draft.role,
        text: replyInput.value,
      });
    });

    const roleSelect = el("select", {
      style: "width:auto;font-size:11px;padding:3px 6px;",
    });
    roleSelect.append(
      el(
        "option",
        { value: "note", selected: draft.role === "note" },
        "Local note",
      ),
      el(
        "option",
        { value: "user", selected: draft.role === "user" },
        "Question",
      ),
      el(
        "option",
        { value: "assistant", selected: draft.role === "assistant" },
        "Pasted Claude reply",
      ),
    );
    roleSelect.addEventListener("change", () => {
      this.#replyDrafts.set(ann.id, {
        role: roleSelect.value as ReplyAuthorRole,
        text: replyInput.value,
      });
    });

    const addRepBtn = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Add reply",
    );
    addRepBtn.addEventListener("click", () => {
      const current = this.#replyDrafts.get(ann.id) ?? draft;
      if (!current.text.trim()) return;
      void this.#repo
        .addAnnotationReply(ann.id, {
          role: current.role,
          text: current.text,
          ...(current.role === "assistant"
            ? { sourceLabel: "Pasted from Desktop" }
            : {}),
        })
        .then(({ state }) => {
          this.#state = state;
          this.#replyDrafts.delete(ann.id);
          this.render();
        });
    });

    replyRow.append(
      replyInput,
      el("div", { class: "row-between" }, roleSelect, addRepBtn),
    );
    card.appendChild(replyRow);

    return card;
  }

  #renderWorkspacesTab(): HTMLElement {
    const container = el("div", { class: "stack" });
    const activeWs = this.#activeWorkspace();

    // Workspace management card
    const manageCard = el("section", { class: "card" });
    const wsHeader = el(
      "div",
      { class: "card-header" },
      el("h2", { class: "card-title" }, activeWs.name),
      el(
        "div",
        { class: "row" },
        (() => {
          const btn = el(
            "button",
            { class: "btn btn-xs", type: "button" },
            "Copy Markdown",
          );
          btn.addEventListener("click", () => {
            const wsItems = this.#state.workspaceItems.filter(
              (i) => i.workspaceId === activeWs.id,
            );
            const wsAnns = this.#state.annotations.filter(
              (a) => a.workspaceId === activeWs.id,
            );
            const wsSums = this.#state.workspaceSummaries.filter(
              (s) => s.workspaceId === activeWs.id,
            );
            const md = exportWorkspaceMarkdown(
              activeWs,
              wsItems,
              wsAnns,
              wsSums,
            );
            void this.#handleCopyText(
              md,
              `Copied workspace "${activeWs.name}" as Markdown.`,
            );
          });
          return btn;
        })(),
        this.#state.workspaces.length > 1
          ? (() => {
              const delBtn = el(
                "button",
                { class: "btn btn-xs btn-danger", type: "button" },
                "Delete",
              );
              delBtn.addEventListener("click", () => {
                void this.#repo.deleteWorkspace(activeWs.id).then((state) => {
                  this.#state = state;
                  this.#wsSelectedIds.clear();
                  this.#setBanner(
                    "ok",
                    `Deleted workspace "${activeWs.name}".`,
                  );
                  this.render();
                });
              });
              return delBtn;
            })()
          : null,
      ),
    );
    manageCard.appendChild(wsHeader);

    // Quick create workspace
    const newWsName = el("input", {
      type: "text",
      placeholder: "New workspace name...",
    });
    newWsName.value = this.#wsNewName;
    newWsName.addEventListener("input", () => {
      this.#wsNewName = newWsName.value;
    });
    const newWsBtn = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Create",
    );
    newWsBtn.addEventListener("click", () => {
      if (!this.#wsNewName.trim()) return;
      void this.#repo
        .createWorkspace(this.#wsNewName, this.#wsNewDesc)
        .then(({ state, workspace }) => {
          this.#state = state;
          this.#wsNewName = "";
          this.#wsNewDesc = "";
          this.#wsSelectedIds.clear();
          this.#setBanner("ok", `Created workspace "${workspace.name}".`);
          this.render();
        });
    });
    manageCard.appendChild(
      el(
        "div",
        { class: "row" },
        el("div", { style: "flex:1;" }, newWsName),
        newWsBtn,
      ),
    );

    // Explicit save page / note controls
    const noteTitle = el("input", {
      type: "text",
      placeholder: "Note title...",
    });
    noteTitle.value = this.#wsNoteTitle;
    noteTitle.addEventListener("input", () => {
      this.#wsNoteTitle = noteTitle.value;
    });
    const noteText = el("textarea", {
      placeholder: "Write a research note for this workspace...",
      style: "min-height:48px;",
    });
    noteText.value = this.#wsNoteText;
    noteText.addEventListener("input", () => {
      this.#wsNoteText = noteText.value;
    });

    const savePageBtn = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Save active page",
    );
    savePageBtn.addEventListener("click", () => {
      void captureActiveTabPageRef().then((res) => {
        if (!res.ok) {
          this.#setBanner("warn", res.error);
          this.render();
          return;
        }
        void this.#repo
          .addWorkspaceItem({
            workspaceId: activeWs.id,
            kind: "page",
            title: res.page.title,
            url: res.page.url,
            text: `Explicitly saved reference: ${res.page.title}`,
          })
          .then(({ state }) => {
            this.#state = state;
            this.#setBanner(
              "ok",
              `Saved page "${res.page.title}" to workspace.`,
            );
            this.render();
          });
      });
    });

    const saveNoteBtn = el(
      "button",
      { class: "btn btn-xs btn-primary", type: "button" },
      "Add note",
    );
    saveNoteBtn.addEventListener("click", () => {
      if (!this.#wsNoteTitle.trim() && !this.#wsNoteText.trim()) return;
      void this.#repo
        .addWorkspaceItem({
          workspaceId: activeWs.id,
          kind: "note",
          title: this.#wsNoteTitle || "Research note",
          text: this.#wsNoteText,
        })
        .then(({ state }) => {
          this.#state = state;
          this.#wsNoteTitle = "";
          this.#wsNoteText = "";
          this.#setBanner("ok", "Saved note to workspace.");
          this.render();
        });
    });

    manageCard.append(
      noteTitle,
      noteText,
      el("div", { class: "row" }, savePageBtn, saveNoteBtn),
    );
    container.appendChild(manageCard);

    // Explicit opt-in items list + summary request
    const allItems = this.#workspaceSelectableItems();
    const selectedItems = allItems.filter((item) =>
      this.#wsSelectedIds.has(item.id),
    );
    const summaryPayload =
      selectedItems.length > 0
        ? buildWorkspaceSummaryPayload({
            workspaceName: activeWs.name,
            focusPrompt: this.#wsSummaryPrompt,
            items: selectedItems,
          })
        : "";

    const summaryCard = el("section", { class: "card" });
    summaryCard.appendChild(
      el(
        "div",
        { class: "card-header" },
        el(
          "h3",
          { class: "card-title" },
          `Opt-in workspace items (${selectedItems.length}/${allItems.length} checked)`,
        ),
        el(
          "div",
          { class: "row" },
          (() => {
            const allBtn = el(
              "button",
              {
                class: "btn btn-xs",
                type: "button",
                disabled: allItems.length === 0,
              },
              "Check all",
            );
            allBtn.addEventListener("click", () => {
              allItems.forEach((i) => this.#wsSelectedIds.add(i.id));
              this.render();
            });
            return allBtn;
          })(),
          (() => {
            const noneBtn = el(
              "button",
              {
                class: "btn btn-xs",
                type: "button",
                disabled: selectedItems.length === 0,
              },
              "Clear",
            );
            noneBtn.addEventListener("click", () => {
              this.#wsSelectedIds.clear();
              this.render();
            });
            return noneBtn;
          })(),
        ),
      ),
    );

    if (allItems.length === 0) {
      summaryCard.appendChild(
        el(
          "div",
          { class: "empty-state" },
          "Save a page, note, Q&A, or annotation into this workspace first.",
        ),
      );
    } else {
      for (const item of allItems) {
        const row = el("div", { class: "tab-item-row" });
        const label = el("label", {
          class: "check-row",
          style: "flex:1;min-width:0;",
        });
        const box = el("input", { type: "checkbox" });
        box.checked = this.#wsSelectedIds.has(item.id);
        box.addEventListener("change", () => {
          if (box.checked) this.#wsSelectedIds.add(item.id);
          else this.#wsSelectedIds.delete(item.id);
          this.render();
        });
        label.append(
          box,
          el(
            "div",
            { style: "min-width:0;" },
            el(
              "div",
              { style: "font-weight:500;" },
              `[${item.kind}] ${item.title}`,
            ),
            el(
              "div",
              { class: "muted" },
              sanitizeSingleLine(item.quote || item.text, 100),
            ),
          ),
        );
        row.appendChild(label);

        if (item.kind !== "annotation") {
          const del = el(
            "button",
            {
              class: "btn btn-xs",
              type: "button",
              "aria-label": "Remove item",
            },
            "×",
          );
          del.addEventListener("click", () => {
            void this.#repo.deleteWorkspaceItem(item.id).then((state) => {
              this.#state = state;
              this.#wsSelectedIds.delete(item.id);
              this.render();
            });
          });
          row.appendChild(del);
        }
        summaryCard.appendChild(row);
      }
    }

    const focusInput = el("input", {
      type: "text",
      placeholder: "Summary focus (optional, e.g. Compare key trade-offs)",
    });
    focusInput.value = this.#wsSummaryPrompt;
    focusInput.addEventListener("input", () => {
      this.#wsSummaryPrompt = focusInput.value;
      const updatedPayload =
        selectedItems.length > 0
          ? buildWorkspaceSummaryPayload({
              workspaceName: activeWs.name,
              focusPrompt: this.#wsSummaryPrompt,
              items: selectedItems,
            })
          : "";
      const previewEl = document.getElementById("ws-summary-preview");
      if (previewEl) {
        previewEl.textContent =
          updatedPayload ||
          "Check one or more workspace items above to assemble an opt-in summary request.";
      }
      const countEl = document.getElementById("ws-summary-chars");
      if (countEl) {
        countEl.textContent = `${updatedPayload.length} / ${MAX_NATIVE_TEXT_CHARS}`;
        countEl.className = charCountClass(updatedPayload.length);
      }
      const sendEl = document.getElementById(
        "ws-summary-send-btn",
      ) as HTMLButtonElement | null;
      if (sendEl) {
        sendEl.disabled = !(
          this.#providerStatus.connected &&
          this.#providerStatus.capabilities.summary &&
          selectedItems.length > 0 &&
          updatedPayload.length <= MAX_NATIVE_TEXT_CHARS &&
          !this.#busy
        );
      }
    });
    summaryCard.appendChild(focusInput);

    summaryCard.appendChild(
      el(
        "div",
        { class: "field-label" },
        el("span", {}, "Reviewed summary payload"),
        el(
          "span",
          {
            id: "ws-summary-chars",
            class: charCountClass(summaryPayload.length),
          },
          `${summaryPayload.length} / ${MAX_NATIVE_TEXT_CHARS}`,
        ),
      ),
    );
    summaryCard.appendChild(
      el(
        "pre",
        { id: "ws-summary-preview", class: "mono-preview" },
        summaryPayload ||
          "Check one or more workspace items above to assemble an opt-in summary request.",
      ),
    );
    summaryCard.appendChild(
      el(
        "div",
        { class: "disclosure" },
        "Claude Code sees only the explicitly checked items shown above (max 8,000 chars).",
      ),
    );

    const canSendSummary =
      this.#providerStatus.connected &&
      this.#providerStatus.capabilities.summary &&
      selectedItems.length > 0 &&
      summaryPayload.length <= MAX_NATIVE_TEXT_CHARS &&
      !this.#busy;

    const copySumBtn = el(
      "button",
      { class: "btn", type: "button", disabled: !summaryPayload },
      "Copy summary request",
    );
    copySumBtn.addEventListener("click", () => {
      const currentPayload =
        selectedItems.length > 0
          ? buildWorkspaceSummaryPayload({
              workspaceName: activeWs.name,
              focusPrompt: this.#wsSummaryPrompt,
              items: selectedItems,
            })
          : "";
      void this.#handleCopyText(
        currentPayload,
        "Copied opt-in summary request to clipboard. Paste into Agent-Native Desktop.",
      );
    });

    const sendSumBtn = el(
      "button",
      {
        id: "ws-summary-send-btn",
        class: "btn btn-primary",
        type: "button",
        disabled: !canSendSummary,
      },
      this.#busy ? "Summarizing..." : "Request summary",
    );
    sendSumBtn.addEventListener("click", () => {
      const currentPayload =
        selectedItems.length > 0
          ? buildWorkspaceSummaryPayload({
              workspaceName: activeWs.name,
              focusPrompt: this.#wsSummaryPrompt,
              items: selectedItems,
            })
          : "";
      void this.#handleRequestSummary(selectedItems, currentPayload);
    });

    const pasteSumToggle = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Paste Desktop summary",
    );
    pasteSumToggle.addEventListener("click", () => {
      this.#wsPasteSummaryOpen = !this.#wsPasteSummaryOpen;
      this.render();
    });

    summaryCard.appendChild(
      el("div", { class: "row" }, copySumBtn, sendSumBtn, pasteSumToggle),
    );

    if (this.#wsPasteSummaryOpen) {
      const area = el("textarea", {
        placeholder: "Paste summary returned from Agent-Native Desktop...",
      });
      area.value = this.#wsPasteSummaryDraft;
      area.addEventListener("input", () => {
        this.#wsPasteSummaryDraft = area.value;
      });
      const savePasted = el(
        "button",
        { class: "btn btn-xs btn-primary", type: "button" },
        "Save summary",
      );
      savePasted.addEventListener("click", () => {
        if (!this.#wsPasteSummaryDraft.trim()) return;
        void this.#repo
          .addWorkspaceSummary({
            workspaceId: activeWs.id,
            prompt: this.#wsSummaryPrompt,
            text: this.#wsPasteSummaryDraft,
            includedItemIds: selectedItems.map((i) => i.id),
            sourceLabel: "Pasted from Desktop",
          })
          .then(({ state }) => {
            this.#state = state;
            this.#wsPasteSummaryDraft = "";
            this.#wsPasteSummaryOpen = false;
            this.#setBanner("ok", "Saved Desktop summary to workspace.");
            this.render();
          });
      });
      summaryCard.append(area, el("div", { class: "row" }, savePasted));
    }

    container.appendChild(summaryCard);

    // Saved summaries list
    const summaries = this.#state.workspaceSummaries.filter(
      (s) => s.workspaceId === activeWs.id,
    );
    if (summaries.length > 0) {
      for (const summary of summaries) {
        const card = el("section", { class: "card" });
        const del = el(
          "button",
          { class: "btn btn-xs btn-danger", type: "button" },
          "Delete",
        );
        del.addEventListener("click", () => {
          void this.#repo.deleteWorkspaceSummary(summary.id).then((state) => {
            this.#state = state;
            this.render();
          });
        });
        const copy = el(
          "button",
          { class: "btn btn-xs", type: "button" },
          "Copy",
        );
        copy.addEventListener("click", () => {
          void this.#handleCopyText(
            summary.text,
            "Copied summary to clipboard.",
          );
        });
        card.append(
          el(
            "div",
            { class: "card-header" },
            el(
              "h3",
              { class: "card-title" },
              `Summary (${summary.sourceLabel})`,
            ),
            el("div", { class: "row" }, copy, del),
          ),
          el(
            "div",
            { class: "muted" },
            `${formatTime(summary.createdAt)} · ${summary.includedItemIds.length} opted-in item(s)`,
          ),
          el("div", { class: "reply-output" }, summary.text),
        );
        container.appendChild(card);
      }
    }

    return container;
  }

  #renderTabOrganizerTab(): HTMLElement {
    const container = el("div", { class: "stack" });

    const pickerCard = el("section", { class: "card" });
    pickerCard.appendChild(
      el(
        "div",
        { class: "card-header" },
        el("h2", { class: "card-title" }, "Choose tab titles to organize"),
        el("span", { class: "muted" }, "Titles only · No URLs"),
      ),
    );

    const pickerActions = el("div", { class: "row" });
    const addActiveBtn = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Add active tab",
    );
    addActiveBtn.addEventListener("click", () => {
      void captureActiveTabTitleOnly().then((res) => {
        if (!res.ok) {
          this.#setBanner("warn", res.error);
        } else {
          const added = this.#addTabCandidate({
            title: res.title,
            tabId: res.tabId,
            windowId: res.windowId,
            selected: true,
            source: "activeTab",
          });
          this.#setBanner(
            added ? "ok" : "warn",
            added
              ? `Added active tab title "${res.title}".`
              : "Active tab is already in the list.",
          );
        }
        this.render();
      });
    });

    const loadWindowBtn = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Load window tabs (opt-in)",
    );
    loadWindowBtn.addEventListener("click", () => {
      void loadCurrentWindowTabTitlesOptIn().then((res) => {
        if (!res.ok) {
          this.#setBanner("warn", res.error);
        } else {
          let addedCount = 0;
          for (const t of res.tabs) {
            if (
              this.#addTabCandidate({
                title: t.title,
                tabId: t.tabId,
                windowId: t.windowId,
                selected: false, // Explicitly unchecked until user chooses!
                source: "windowOptIn",
              })
            ) {
              addedCount += 1;
            }
          }
          this.#setBanner(
            "ok",
            `Loaded ${addedCount} tab title(s) unchecked. Check only the titles you want organized.`,
          );
        }
        this.render();
      });
    });

    const clearTabsBtn = el(
      "button",
      {
        class: "btn btn-xs",
        type: "button",
        disabled: this.#tabCandidates.length === 0,
      },
      "Clear",
    );
    clearTabsBtn.addEventListener("click", () => {
      this.#tabCandidates = [];
      this.#tabNextIndex = 1;
      this.#tabPlan = null;
      this.#tabPlanUngrouped = [];
      this.render();
    });

    pickerActions.append(addActiveBtn, loadWindowBtn, clearTabsBtn);
    pickerCard.appendChild(pickerActions);

    // Manual tab title input
    const manualInput = el("input", {
      type: "text",
      placeholder: "Or enter a tab title manually...",
    });
    manualInput.value = this.#tabManualTitle;
    manualInput.addEventListener("input", () => {
      this.#tabManualTitle = manualInput.value;
    });
    const addManualBtn = el(
      "button",
      { class: "btn btn-xs", type: "button" },
      "Add",
    );
    addManualBtn.addEventListener("click", () => {
      const title = sanitizeSingleLine(this.#tabManualTitle, 240);
      if (!title) return;
      this.#addTabCandidate({ title, selected: true, source: "manual" });
      this.#tabManualTitle = "";
      this.render();
    });
    pickerCard.appendChild(
      el(
        "div",
        { class: "row" },
        el("div", { style: "flex:1;" }, manualInput),
        addManualBtn,
      ),
    );

    if (this.#tabCandidates.length === 0) {
      pickerCard.appendChild(
        el(
          "div",
          { class: "empty-state" },
          "No tabs chosen yet. Add the active tab, opt in to load current window tab titles, or add titles manually.",
        ),
      );
    } else {
      for (const candidate of this.#tabCandidates) {
        const row = el("div", { class: "tab-item-row" });
        const label = el("label", {
          class: "check-row",
          style: "flex:1;min-width:0;",
        });
        const box = el("input", { type: "checkbox" });
        box.checked = candidate.selected;
        box.addEventListener("change", () => {
          this.#tabCandidates = this.#tabCandidates.map((t) =>
            t.key === candidate.key ? { ...t, selected: box.checked } : t,
          );
          this.#tabPlan = null;
          this.render();
        });
        label.append(
          box,
          el("span", { class: "key-chip" }, candidate.key),
          el(
            "span",
            { style: "overflow:hidden;text-overflow:ellipsis;" },
            candidate.title,
          ),
        );
        const rm = el(
          "button",
          { class: "btn btn-xs", type: "button", "aria-label": "Remove tab" },
          "×",
        );
        rm.addEventListener("click", () => {
          this.#tabCandidates = this.#tabCandidates.filter(
            (t) => t.key !== candidate.key,
          );
          this.#tabPlan = null;
          this.render();
        });
        row.append(label, rm);
        pickerCard.appendChild(row);
      }
    }
    container.appendChild(pickerCard);

    // Payload preview + request / paste JSON plan card
    const chosen = this.#tabCandidates
      .filter((t) => t.selected)
      .map((t) => ({ key: t.key, title: t.title }));
    const builtNative =
      chosen.length >= 2 ? buildOrganizeTabsNativePayload(chosen) : null;
    const jsonPreview = builtNative?.ok ? builtNative.text : "";

    const reqCard = el("section", { class: "card" });
    reqCard.appendChild(
      el(
        "div",
        { class: "field-label" },
        el("span", {}, `Exact organize JSON (${chosen.length} chosen)`),
        el(
          "span",
          { class: charCountClass(jsonPreview.length) },
          `${jsonPreview.length} / ${MAX_NATIVE_TEXT_CHARS}`,
        ),
      ),
    );
    reqCard.appendChild(
      el(
        "pre",
        { class: "mono-preview" },
        jsonPreview ||
          "Check at least 2 tab titles above to generate the strict [{key,title}] payload.",
      ),
    );
    reqCard.appendChild(
      el(
        "div",
        { class: "disclosure" },
        "Claude Code sees ONLY the checked [{key,title}] JSON above (no URLs or page content). Groups are never applied until you confirm below.",
      ),
    );

    const canSendOrg =
      this.#providerStatus.connected &&
      this.#providerStatus.capabilities.organize &&
      Boolean(builtNative?.ok) &&
      !this.#busy;

    const copyOrgBtn = el(
      "button",
      { class: "btn", type: "button", disabled: chosen.length < 2 },
      "Copy prompt for Desktop",
    );
    copyOrgBtn.addEventListener("click", () => {
      const built = buildOrganizeTabsClipboardPrompt(chosen);
      if (!built.ok) {
        this.#setBanner("warn", built.error);
        this.render();
        return;
      }
      void this.#handleCopyText(
        built.prompt,
        "Copied tab titles prompt to clipboard. Paste Claude's JSON array reply below to validate.",
      );
    });

    const suggestBtn = el(
      "button",
      { class: "btn btn-primary", type: "button", disabled: !canSendOrg },
      this.#busy ? "Organizing..." : "Suggest groups",
    );
    suggestBtn.addEventListener("click", () => {
      void this.#handleRequestTabOrg();
    });

    reqCard.appendChild(el("div", { class: "row" }, copyOrgBtn, suggestBtn));

    // Offline JSON plan paste + strict subset-allowlist validator
    reqCard.appendChild(
      el(
        "label",
        { class: "field-label", for: "tab-plan-paste" },
        "Or paste strict JSON reply from Desktop",
      ),
    );
    const pastePlan = el("textarea", {
      id: "tab-plan-paste",
      class: "mono-preview",
      style: "min-height:60px;",
      placeholder: '[{"name":"Docs","keys":["t1","t2"]}]',
    });
    pastePlan.value = this.#tabPastePlanDraft;
    pastePlan.addEventListener("input", () => {
      this.#tabPastePlanDraft = pastePlan.value;
    });

    const validateBtn = el(
      "button",
      { class: "btn btn-xs", type: "button", disabled: chosen.length < 2 },
      "Validate & preview plan",
    );
    validateBtn.addEventListener("click", () => {
      const validated = parseAndValidateTabOrganizationReply(
        this.#tabPastePlanDraft,
        chosen.map((c) => c.key),
      );
      if (!validated.ok) {
        this.#setBanner("error", validated.error);
        this.render();
        return;
      }
      this.#tabPlan = validated.plan.groups.map((g) => ({ ...g }));
      this.#tabPlanUngrouped = [...validated.plan.ungroupedKeys];
      this.#tabPlanSource = "Pasted JSON (validated)";
      this.#setBanner(
        "ok",
        `Validated ${this.#tabPlan.length} group(s) against chosen tab allowlist. Confirm below to apply.`,
      );
      this.render();
    });

    reqCard.append(pastePlan, el("div", { class: "row" }, validateBtn));
    container.appendChild(reqCard);

    // Confirmation preview card
    if (this.#tabPlan && this.#tabPlan.length > 0) {
      const byKey = new Map(this.#tabCandidates.map((c) => [c.key, c]));
      const confirmCard = el("section", { class: "card" });
      confirmCard.appendChild(
        el(
          "div",
          { class: "card-header" },
          el(
            "h3",
            { class: "card-title" },
            `Review & confirm groups (${this.#tabPlanSource})`,
          ),
          el("span", { class: "muted" }, "Not applied yet"),
        ),
      );

      for (const group of this.#tabPlan) {
        const gBox = el("div", { class: "reply-item" });
        const top = el("div", { class: "row" });
        const enabledCheck = el("input", { type: "checkbox" });
        enabledCheck.checked = group.enabled;
        enabledCheck.addEventListener("change", () => {
          this.#tabPlan = required(this.#tabPlan).map((g) =>
            g.id === group.id ? { ...g, enabled: enabledCheck.checked } : g,
          );
          this.render();
        });
        const nameInput = el("input", { type: "text", style: "flex:1;" });
        nameInput.value = group.name;
        nameInput.addEventListener("input", () => {
          this.#tabPlan = required(this.#tabPlan).map((g) =>
            g.id === group.id ? { ...g, name: nameInput.value } : g,
          );
        });
        const colorSelect = el("select", {
          style: "width:auto;font-size:11px;padding:3px 6px;",
        });
        for (const color of GROUP_COLORS) {
          colorSelect.appendChild(
            el(
              "option",
              { value: color, selected: color === group.color },
              color,
            ),
          );
        }
        colorSelect.addEventListener("change", () => {
          this.#tabPlan = required(this.#tabPlan).map((g) =>
            g.id === group.id
              ? { ...g, color: colorSelect.value as TabGroupColor }
              : g,
          );
        });
        top.append(enabledCheck, nameInput, colorSelect);
        gBox.appendChild(top);

        for (const key of group.keys) {
          const tab = byKey.get(key);
          gBox.appendChild(
            el(
              "div",
              { class: "muted" },
              `${key}: ${tab ? tab.title : key}${tab?.tabId === undefined ? " (manual only)" : ""}`,
            ),
          );
        }
        confirmCard.appendChild(gBox);
      }

      if (this.#tabPlanUngrouped.length > 0) {
        confirmCard.appendChild(
          el(
            "div",
            { class: "muted" },
            `Ungrouped: ${this.#tabPlanUngrouped.map((k) => byKey.get(k)?.title ?? k).join(", ")}`,
          ),
        );
      }

      const applyBtn = el(
        "button",
        { class: "btn btn-primary", type: "button" },
        "Confirm & Apply Groups",
      );
      applyBtn.addEventListener("click", () => {
        void applyConfirmedTabGroups(required(this.#tabPlan), byKey).then(
          (res) => {
            if (!res.ok) {
              this.#setBanner("warn", res.error);
            } else {
              const extra =
                res.skippedManualCount > 0
                  ? ` (${res.skippedManualCount} manual-only entry skipped)`
                  : "";
              this.#setBanner(
                "ok",
                `Applied ${res.appliedCount} tab group(s)${extra}.`,
              );
            }
            this.render();
          },
        );
      });

      const copyPlanBtn = el(
        "button",
        { class: "btn btn-xs", type: "button" },
        "Copy checklist",
      );
      copyPlanBtn.addEventListener("click", () => {
        const lines = required(this.#tabPlan)
          .filter((g) => g.enabled)
          .map(
            (g) =>
              `## ${g.name}\n` +
              g.keys.map((k) => `- ${byKey.get(k)?.title ?? k}`).join("\n"),
          );
        void this.#handleCopyText(
          lines.join("\n\n"),
          "Copied grouping checklist to clipboard.",
        );
      });

      const discardBtn = el(
        "button",
        { class: "btn btn-xs", type: "button" },
        "Discard",
      );
      discardBtn.addEventListener("click", () => {
        this.#tabPlan = null;
        this.#tabPlanUngrouped = [];
        this.render();
      });

      confirmCard.appendChild(
        el("div", { class: "row" }, applyBtn, copyPlanBtn, discardBtn),
      );
      container.appendChild(confirmCard);
    }

    return container;
  }
}

const mount = document.getElementById("app");
if (mount) {
  const app = new BrowserResearchApp(mount);
  void app.init();
}
