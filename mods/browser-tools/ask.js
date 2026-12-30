(function initAskBrowserTool(globalScope) {
  "use strict";

  const TOTAL_CHAR_BUDGET = 24000;
  const MIN_TAB_CHAR_BUDGET = 1500;
  const MAX_TAB_CHAR_BUDGET = 8000;
  const PENDING_KEY = "askPending";

  function parseHttpUrl(rawUrl) {
    if (typeof rawUrl !== "string" || !rawUrl) return null;
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return null;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
      return null;
    if (!parsed.hostname) return null;
    // WebExtension optional host match patterns must omit port numbers.
    const originPattern = `${parsed.protocol}//${parsed.hostname}/*`;
    return {
      href: parsed.href,
      protocol: parsed.protocol,
      hostname: parsed.hostname,
      host: parsed.host,
      originPattern,
    };
  }

  function toError(err, fallbackMessage) {
    if (err instanceof Error) return err;
    if (typeof err === "string" && err.trim()) return new Error(err.trim());
    if (err && typeof err.message === "string" && err.message.trim()) {
      return new Error(err.message.trim());
    }
    return new Error(fallbackMessage);
  }

  function clearElement(el) {
    if (typeof el.replaceChildren === "function") {
      el.replaceChildren();
      return;
    }
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function createEl(doc, tag, options) {
    const el = doc.createElement(tag);
    if (!options) return el;
    if (options.className) el.className = options.className;
    if (options.text !== undefined) el.textContent = options.text;
    if (options.type) el.type = options.type;
    if (options.placeholder) el.placeholder = options.placeholder;
    if (options.disabled !== undefined) el.disabled = Boolean(options.disabled);
    if (options.checked !== undefined) el.checked = Boolean(options.checked);
    if (options.attrs) {
      for (const [key, value] of Object.entries(options.attrs)) {
        el.setAttribute(key, value);
      }
    }
    return el;
  }

  function extractTabContent(maxChars, expectedUrl) {
    if (
      typeof expectedUrl === "string" &&
      expectedUrl &&
      typeof window !== "undefined" &&
      window.location &&
      window.location.href !== expectedUrl
    ) {
      return { title: "", text: "", truncated: false, navigated: true };
    }
    const SKIP_TAGS = new Set([
      "SCRIPT",
      "STYLE",
      "NOSCRIPT",
      "TEMPLATE",
      "SVG",
      "CANVAS",
      "IFRAME",
      "OBJECT",
      "EMBED",
      "HEAD",
      "META",
      "LINK",
      "INPUT",
      "TEXTAREA",
      "SELECT",
      "OPTION",
      "OPTGROUP",
      "DATALIST",
      "BUTTON",
    ]);
    const BOILERPLATE_TAGS = new Set(["NAV", "FOOTER", "HEADER", "ASIDE"]);
    const PRIVATE_ROLES = new Set(["textbox", "searchbox", "combobox"]);
    const CONTAINER_TAGS = new Set([
      "HTML",
      "BODY",
      "MAIN",
      "ARTICLE",
      "SECTION",
    ]);
    const PRIVATE_ATTRS = [
      "data-private",
      "data-sensitive",
      "data-secret",
      "data-mask",
      "data-no-capture",
      "data-sentry-mask",
      "data-ph-no-capture",
      "data-fs-exclude",
      "data-rr-block",
      "data-rr-mask",
      "data-hj-suppress",
    ];
    const PRIVATE_CLASS_TOKENS = new Set([
      "fs-exclude",
      "fs-mask",
      "rr-block",
      "rr-mask",
      "ph-no-capture",
      "sentry-mask",
      "hj-suppress",
      "sr-only",
      "visually-hidden",
      "private-field",
      "secret-field",
    ]);
    const SENSITIVE_AUTOCOMPLETE =
      /\b(?:password|current-password|new-password|one-time-code|webauthn|cc-[a-z-]+)\b/i;
    const SENSITIVE_FIELD_NAME =
      /(?:^|[^a-z0-9])(password|passwd|passcode|pin|otp|one[-_ ]?time[-_ ]?code|2fa|two[-_ ]?factor|totp|secret|api[-_ ]?key|access[-_ ]?token|auth[-_ ]?token|refresh[-_ ]?token|bearer[-_ ]?token|private[-_ ]?key|client[-_ ]?secret|credit[-_ ]?card|card[-_ ]?number|cvv|cvc|csc|security[-_ ]?code|ssn|social[-_ ]?security|tax[-_ ]?id|routing[-_ ]?number|bank[-_ ]?account|iban|swift|recovery[-_ ]?code|seed[-_ ]?phrase|mnemonic)(?:[^a-z0-9]|$)/i;
    const BLOCK_TAGS = new Set([
      "P",
      "DIV",
      "LI",
      "TR",
      "H1",
      "H2",
      "H3",
      "H4",
      "H5",
      "H6",
      "BLOCKQUOTE",
      "PRE",
      "SECTION",
      "ARTICLE",
      "DT",
      "DD",
      "FIGCAPTION",
    ]);

    function passesLuhn(digits) {
      let sum = 0;
      let shouldDouble = false;
      for (let i = digits.length - 1; i >= 0; i -= 1) {
        let digit = Number(digits[i]);
        if (shouldDouble) {
          digit *= 2;
          if (digit > 9) digit -= 9;
        }
        sum += digit;
        shouldDouble = !shouldDouble;
      }
      return sum % 10 === 0;
    }

    function redactSecrets(input) {
      let output = String(input || "");
      output = output.replace(
        /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
        "[redacted-private-key]",
      );
      output = output.replace(
        /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}\b/g,
        "Bearer [redacted]",
      );
      output = output.replace(
        /\b(?:sk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35})\b/g,
        "[redacted-token]",
      );
      output = output.replace(
        /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
        "[redacted-token]",
      );
      output = output.replace(/\b(?:\d[ -]?){13,19}\b/g, (match) => {
        const digits = match.replace(/[ -]/g, "");
        if (digits.length < 13 || digits.length > 19) return match;
        const hasKnownPrefix =
          /^(?:3[47]|4|5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720|6011|65)/.test(
            digits,
          );
        if (!hasKnownPrefix) return match;
        return passesLuhn(digits) ? "[redacted-card]" : match;
      });
      return output;
    }

    function hasTruthyPrivateAttr(el) {
      for (const attr of PRIVATE_ATTRS) {
        if (!el.hasAttribute || !el.hasAttribute(attr)) continue;
        const val = String(el.getAttribute(attr) || "").toLowerCase();
        if (val !== "false" && val !== "0") return true;
      }
      return false;
    }

    function isPrivateOrHiddenElement(el, skipBoilerplate) {
      let current = el;
      while (current && current.nodeType === 1) {
        const tag = String(current.tagName || "").toUpperCase();
        if (SKIP_TAGS.has(tag)) return true;
        if (skipBoilerplate && BOILERPLATE_TAGS.has(tag)) return true;
        if (
          current.id === "__agent_native_lasso_host__" ||
          current.id === "__agent_native_handle_host__"
        ) {
          return true;
        }
        if (current.hasAttribute) {
          if (current.hasAttribute("hidden") || current.hasAttribute("inert"))
            return true;
          if (
            String(current.getAttribute("aria-hidden") || "").toLowerCase() ===
            "true"
          ) {
            return true;
          }
          const editable = current.getAttribute("contenteditable");
          if (editable !== null && String(editable).toLowerCase() !== "false")
            return true;
          const role = String(current.getAttribute("role") || "").toLowerCase();
          if (PRIVATE_ROLES.has(role)) return true;
          const ac = String(current.getAttribute("autocomplete") || "");
          if (ac && SENSITIVE_AUTOCOMPLETE.test(ac)) return true;
          if (hasTruthyPrivateAttr(current)) return true;
        }
        if (typeof current.className === "string" && current.className) {
          const tokens = current.className.split(/\s+/);
          for (const token of tokens) {
            if (PRIVATE_CLASS_TOKENS.has(token.toLowerCase())) return true;
          }
        }
        if (!CONTAINER_TAGS.has(tag) && current.getAttribute) {
          const meta = [
            current.id || "",
            current.getAttribute("name") || "",
            current.getAttribute("aria-label") || "",
            current.getAttribute("data-testid") || "",
            current.getAttribute("data-test") || "",
            current.getAttribute("data-qa") || "",
            current.getAttribute("data-field") || "",
            current.getAttribute("placeholder") || "",
          ].join(" ");
          if (meta.trim() && SENSITIVE_FIELD_NAME.test(meta)) return true;
        }
        if (typeof globalThis.getComputedStyle === "function") {
          const style = globalThis.getComputedStyle(current);
          if (style) {
            if (
              style.display === "none" ||
              style.visibility === "hidden" ||
              style.visibility === "collapse"
            ) {
              return true;
            }
            if (style.opacity !== "" && Number(style.opacity) === 0)
              return true;
          }
        }
        current = current.parentElement;
      }
      return false;
    }

    function normalizeText(text, limit) {
      const cleaned = redactSecrets(text)
        .replace(/\r\n?/g, "\n")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (!cleaned) return "";
      if (cleaned.length <= limit) return cleaned;
      return `${cleaned.slice(0, Math.max(0, limit - 12)).trimEnd()}\n[truncated]`;
    }

    function extractSelectionText(limit) {
      const win = globalThis.window;
      if (!win || typeof win.getSelection !== "function") return "";
      const selection = win.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0)
        return "";
      const anchorEl =
        selection.anchorNode && selection.anchorNode.nodeType === 1
          ? selection.anchorNode
          : selection.anchorNode && selection.anchorNode.parentElement;
      const focusEl =
        selection.focusNode && selection.focusNode.nodeType === 1
          ? selection.focusNode
          : selection.focusNode && selection.focusNode.parentElement;
      if (
        (anchorEl && isPrivateOrHiddenElement(anchorEl, false)) ||
        (focusEl && isPrivateOrHiddenElement(focusEl, false))
      ) {
        return "";
      }
      const chunks = [];
      for (let i = 0; i < selection.rangeCount; i += 1) {
        const range = selection.getRangeAt(i);
        const container =
          range.commonAncestorContainer &&
          range.commonAncestorContainer.nodeType === 1
            ? range.commonAncestorContainer
            : range.commonAncestorContainer &&
              range.commonAncestorContainer.parentElement;
        if (!container || isPrivateOrHiddenElement(container, false)) continue;
        if (
          range.startContainer === range.endContainer &&
          range.startContainer.nodeType === 3
        ) {
          const slice = String(range.startContainer.nodeValue || "").slice(
            range.startOffset,
            range.endOffset,
          );
          if (slice.trim()) chunks.push(slice.trim());
          continue;
        }
        const doc = globalThis.document;
        if (typeof doc.createTreeWalker === "function") {
          const walker = doc.createTreeWalker(container, 4);
          let node = walker.nextNode();
          while (node) {
            const intersects =
              typeof range.intersectsNode === "function"
                ? range.intersectsNode(node)
                : true;
            if (
              intersects &&
              node.parentElement &&
              !isPrivateOrHiddenElement(node.parentElement, false)
            ) {
              let value = String(node.nodeValue || "");
              if (node === range.startContainer) {
                value = value.slice(range.startOffset);
              }
              if (node === range.endContainer) {
                const offset =
                  node === range.startContainer
                    ? range.endOffset - range.startOffset
                    : range.endOffset;
                value = value.slice(0, Math.max(0, offset));
              }
              const trimmed = value.replace(/\s+/g, " ").trim();
              if (trimmed) chunks.push(trimmed);
            }
            node = walker.nextNode();
          }
        } else {
          const fallback = String(
            range.toString ? range.toString() : selection.toString() || "",
          ).trim();
          if (fallback) chunks.push(fallback);
        }
      }
      return normalizeText(chunks.join("\n"), limit);
    }

    function nearestBlock(el) {
      let current = el;
      while (current && current.nodeType === 1) {
        const tag = String(current.tagName || "").toUpperCase();
        if (BLOCK_TAGS.has(tag)) return current;
        current = current.parentElement;
      }
      return globalThis.document.body;
    }

    function extractRootText(rootNode, skipBoilerplate, limit) {
      const doc = globalThis.document;
      if (!rootNode) return "";
      if (typeof doc.createTreeWalker !== "function") {
        return normalizeText(rootNode.textContent || "", limit);
      }
      const walker = doc.createTreeWalker(rootNode, 4);
      const blocks = [];
      let currentBlock = null;
      let currentParts = [];
      let totalChars = 0;

      function flushBlock() {
        if (currentParts.length > 0) {
          const line = currentParts.join(" ").replace(/\s+/g, " ").trim();
          if (line) {
            blocks.push(line);
            totalChars += line.length + 2;
          }
          currentParts = [];
        }
      }

      let node = walker.nextNode();
      while (node && totalChars < limit * 2) {
        const raw = String(node.nodeValue || "");
        const collapsed = raw.replace(/\s+/g, " ").trim();
        if (
          collapsed &&
          node.parentElement &&
          !isPrivateOrHiddenElement(node.parentElement, skipBoilerplate)
        ) {
          const block = nearestBlock(node.parentElement);
          if (block !== currentBlock) {
            flushBlock();
            currentBlock = block;
          }
          currentParts.push(collapsed);
        }
        node = walker.nextNode();
      }
      flushBlock();
      return normalizeText(blocks.join("\n\n"), limit);
    }

    const doc = globalThis.document;
    const loc = globalThis.location;
    const limit =
      typeof maxChars === "number" && maxChars > 0 ? maxChars : 6000;
    const selectedText = extractSelectionText(limit);
    if (selectedText) {
      return {
        mode: "selection",
        title: String((doc && doc.title) || ""),
        url: String((loc && loc.href) || ""),
        text: selectedText,
      };
    }

    const primaryRoot =
      doc && typeof doc.querySelector === "function"
        ? doc.querySelector("main, article, [role='main']")
        : null;
    let pageText = "";
    if (primaryRoot && !isPrivateOrHiddenElement(primaryRoot, false)) {
      pageText = extractRootText(primaryRoot, false, limit);
    }
    if (!pageText && doc && doc.body) {
      pageText = extractRootText(doc.body, true, limit);
    }

    return {
      mode: "page",
      title: String((doc && doc.title) || ""),
      url: String((loc && loc.href) || ""),
      text: pageText,
    };
  }

  function formatAskDraft(question, captures, skippedNotes) {
    const lines = [];
    const trimmedQuestion = String(question || "").trim();
    if (trimmedQuestion) {
      lines.push(trimmedQuestion);
    }
    for (let i = 0; i < captures.length; i += 1) {
      const item = captures[i];
      lines.push("");
      lines.push(`${i + 1}. ${item.title || item.hostname}`);
      lines.push(item.url);
      if (item.mode === "selection") lines.push("Selected text:");
      lines.push(item.text);
    }
    if (skippedNotes.length > 0) {
      lines.push("");
      lines.push(
        `Skipped tabs (${skippedNotes.length}): ${skippedNotes.join("; ")}`,
      );
    }
    return lines.join("\n").trim();
  }

  function sortEligibleTabs(tabs, activeTab) {
    const activeId =
      activeTab && typeof activeTab.id === "number" ? activeTab.id : null;
    const activeWindowId =
      activeTab && typeof activeTab.windowId === "number"
        ? activeTab.windowId
        : null;
    return tabs.slice().sort((a, b) => {
      const aActive =
        a.id === activeId || (activeId === null && Boolean(a.active));
      const bActive =
        b.id === activeId || (activeId === null && Boolean(b.active));
      if (aActive !== bActive) return aActive ? -1 : 1;
      if (activeWindowId !== null) {
        const aSameWin = a.windowId === activeWindowId;
        const bSameWin = b.windowId === activeWindowId;
        if (aSameWin !== bSameWin) return aSameWin ? -1 : 1;
      }
      const aIndex = typeof a.index === "number" ? a.index : 0;
      const bIndex = typeof b.index === "number" ? b.index : 0;
      return aIndex - bIndex;
    });
  }

  async function ask(api) {
    if (!api || !api.root || !api.browser) {
      throw new Error("browserTools.ask requires api with browser and root.");
    }
    const { browser, root, tab, review } = api;
    const doc = root.ownerDocument || globalScope.document;
    const mountToken = Symbol("askMount");
    root.__browserToolsMount = mountToken;

    function isMounted() {
      return root.isConnected && root.__browserToolsMount === mountToken;
    }

    function reportFail(err, fallbackMessage) {
      const error = toError(err, fallbackMessage);
      statusEl.textContent = error.message;
    }

    clearElement(root);
    const container = createEl(doc, "div", { className: "stack" });

    const questionInput = createEl(doc, "input", {
      type: "text",
      placeholder: "Ask about the selected pages…",
      attrs: { "aria-label": "Question about selected tabs" },
    });

    const controlsRow = createEl(doc, "div", { className: "row toolbar" });
    const countLabel = createEl(doc, "span", {
      className: "muted",
      text: "Loading tabs...",
    });
    const activeOnlyBtn = createEl(doc, "button", {
      type: "button",
      text: "Current",
    });
    const selectAllBtn = createEl(doc, "button", {
      type: "button",
      text: "All",
    });
    const clearBtn = createEl(doc, "button", { type: "button", text: "Clear" });
    controlsRow.appendChild(countLabel);
    controlsRow.appendChild(activeOnlyBtn);
    controlsRow.appendChild(selectAllBtn);
    controlsRow.appendChild(clearBtn);

    const listEl = createEl(doc, "div", { className: "list" });
    const noteEl = createEl(doc, "div", { className: "muted", text: "" });
    const statusEl = createEl(doc, "div", {
      className: "muted",
      text: "",
      attrs: { role: "status", "aria-live": "polite" },
    });

    const actionsRow = createEl(doc, "div", { className: "row actions" });
    const submitBtn = createEl(doc, "button", {
      type: "button",
      className: "primary",
      text: "Edit message",
      disabled: true,
    });
    actionsRow.appendChild(noteEl);
    actionsRow.appendChild(submitBtn);

    container.appendChild(questionInput);
    container.appendChild(controlsRow);
    container.appendChild(listEl);
    container.appendChild(statusEl);
    container.appendChild(actionsRow);
    root.appendChild(container);

    questionInput.focus();

    let eligibleTabs = [];
    const selectedIds = new Set();
    const checkboxesById = new Map();
    let busy = false;

    function syncSelectionUi() {
      const total = eligibleTabs.length;
      const count = selectedIds.size;
      if (total === 0) {
        countLabel.textContent = "No open pages";
      } else {
        countLabel.textContent = `${count} of ${total} tab${total === 1 ? "" : "s"} selected`;
      }
      submitBtn.disabled = busy || count === 0;
      activeOnlyBtn.disabled = busy || total === 0;
      selectAllBtn.disabled = busy || total === 0;
      clearBtn.disabled = busy || count === 0;
      for (const [id, checkbox] of checkboxesById.entries()) {
        checkbox.checked = selectedIds.has(id);
        checkbox.disabled = busy;
      }
    }

    activeOnlyBtn.addEventListener("click", () => {
      selectedIds.clear();
      const activeId = tab && typeof tab.id === "number" ? tab.id : null;
      const activeMatch = eligibleTabs.find((entry) =>
        activeId !== null ? entry.id === activeId : Boolean(entry.active),
      );
      if (activeMatch) selectedIds.add(activeMatch.id);
      syncSelectionUi();
    });

    selectAllBtn.addEventListener("click", () => {
      for (const entry of eligibleTabs) selectedIds.add(entry.id);
      syncSelectionUi();
    });

    clearBtn.addEventListener("click", () => {
      selectedIds.clear();
      syncSelectionUi();
    });

    async function handleSubmit() {
      if (busy) return;
      const chosen = eligibleTabs.filter((entry) => selectedIds.has(entry.id));
      if (chosen.length === 0) {
        reportFail("Select at least one page.");
        return;
      }

      const uniqueOrigins = [];
      const seenOrigins = new Set();
      for (const entry of chosen) {
        if (!seenOrigins.has(entry.parsed.originPattern)) {
          seenOrigins.add(entry.parsed.originPattern);
          uniqueOrigins.push(entry.parsed.originPattern);
        }
      }

      // The permission prompt closes the popup, so keep the question for the next open.
      const pending = browser.storage?.session;
      void pending
        ?.set({
          [PENDING_KEY]: {
            question: questionInput.value,
            tabIds: chosen.map((entry) => entry.id),
          },
        })
        .catch(() => {});

      busy = true;
      syncSelectionUi();
      statusEl.textContent = "Requesting site permission for selected tabs...";

      try {
        // Call permissions.request before any other await so Firefox keeps the user gesture.
        const granted =
          browser.permissions &&
          typeof browser.permissions.request === "function"
            ? await browser.permissions.request({ origins: uniqueOrigins })
            : true;
        if (!isMounted()) return;
        void pending?.remove(PENDING_KEY).catch(() => {});
        if (!granted) {
          busy = false;
          syncSelectionUi();
          reportFail("Allow access to read the selected pages.");
          return;
        }

        if (
          !browser.scripting ||
          typeof browser.scripting.executeScript !== "function"
        ) {
          throw new Error("Scripting API is unavailable in this browser.");
        }

        statusEl.textContent = `Reading ${chosen.length} selected tab${chosen.length === 1 ? "" : "s"}...`;
        const perTabBudget = Math.max(
          MIN_TAB_CHAR_BUDGET,
          Math.min(
            MAX_TAB_CHAR_BUDGET,
            Math.floor(TOTAL_CHAR_BUDGET / chosen.length),
          ),
        );

        const settled = await Promise.allSettled(
          chosen.map(async (entry) => {
            const results = await browser.scripting.executeScript({
              target: { tabId: entry.id },
              func: extractTabContent,
              args: [perTabBudget, entry.parsed.href],
            });
            const payload =
              Array.isArray(results) && results[0] ? results[0].result : null;
            return { entry, payload };
          }),
        );
        if (!isMounted()) return;

        const captures = [];
        const skippedNotes = [];
        for (let i = 0; i < settled.length; i += 1) {
          const entry = chosen[i];
          const outcome = settled[i];
          if (outcome.status === "rejected") {
            const reason = toError(outcome.reason, "unavailable").message;
            skippedNotes.push(
              `${entry.title || entry.parsed.hostname} (${reason})`,
            );
            continue;
          }
          const payload = outcome.value.payload;
          if (payload && payload.navigated) {
            skippedNotes.push(
              `${entry.title || entry.parsed.hostname} (page changed before reading)`,
            );
            continue;
          }
          const text =
            payload && typeof payload.text === "string"
              ? payload.text.trim()
              : "";
          if (!text) {
            skippedNotes.push(
              `${entry.title || entry.parsed.hostname} (no readable non-private text)`,
            );
            continue;
          }
          captures.push({
            id: entry.id,
            title:
              (payload && payload.title) ||
              entry.title ||
              entry.parsed.hostname,
            url: (payload && payload.url) || entry.parsed.href,
            hostname: entry.parsed.hostname,
            mode:
              payload && payload.mode === "selection" ? "selection" : "page",
            text,
          });
        }

        if (captures.length === 0) {
          busy = false;
          syncSelectionUi();
          reportFail("No readable text found on the selected pages.");
          return;
        }

        const draftText = formatAskDraft(
          questionInput.value,
          captures,
          skippedNotes,
        );
        statusEl.textContent = "";
        await review(draftText);
        busy = false;
        syncSelectionUi();
      } catch (err) {
        if (!isMounted()) return;
        busy = false;
        syncSelectionUi();
        reportFail(err, "Failed to read selected tabs.");
      }
    }

    submitBtn.addEventListener("click", handleSubmit);
    questionInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.isComposing && !submitBtn.disabled) {
        event.preventDefault();
        void handleSubmit();
      }
    });

    try {
      const queriedTabs =
        browser.tabs && typeof browser.tabs.query === "function"
          ? await browser.tabs.query({})
          : tab
            ? [tab]
            : [];
      if (!isMounted()) return;

      const rawEligible = [];
      for (const item of Array.isArray(queriedTabs) ? queriedTabs : []) {
        if (!item || item.incognito || typeof item.id !== "number") {
          continue;
        }
        const parsed = parseHttpUrl(item.url);
        if (!parsed) {
          continue;
        }
        rawEligible.push({
          id: item.id,
          title: typeof item.title === "string" ? item.title.trim() : "",
          active: Boolean(item.active),
          windowId: item.windowId,
          index: item.index,
          parsed,
        });
      }

      eligibleTabs = sortEligibleTabs(rawEligible, tab);
      const activeId = tab && typeof tab.id === "number" ? tab.id : null;
      const defaultSelected = eligibleTabs.find((entry) =>
        activeId !== null ? entry.id === activeId : entry.active,
      );
      if (defaultSelected) {
        selectedIds.add(defaultSelected.id);
      }

      const session = browser.storage?.session;
      const saved = (await session?.get(PENDING_KEY).catch(() => null))?.[
        PENDING_KEY
      ];
      if (!isMounted()) return;
      if (saved) {
        void session.remove(PENDING_KEY).catch(() => {});
        const kept = eligibleTabs.filter((entry) =>
          saved.tabIds.includes(entry.id),
        );
        if (kept.length > 0) {
          selectedIds.clear();
          for (const entry of kept) selectedIds.add(entry.id);
        }
        if (!questionInput.value) questionInput.value = saved.question;
      }

      clearElement(listEl);
      checkboxesById.clear();
      if (eligibleTabs.length === 0) {
        listEl.appendChild(
          createEl(doc, "div", {
            className: "muted",
            text: "Open a web page to ask across tabs.",
          }),
        );
      } else {
        for (const entry of eligibleTabs) {
          const row = createEl(doc, "label", { className: "row tab" });
          const checkbox = createEl(doc, "input", {
            type: "checkbox",
            checked: selectedIds.has(entry.id),
            attrs: { "aria-label": entry.title || entry.parsed.hostname },
          });
          checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
              selectedIds.add(entry.id);
            } else {
              selectedIds.delete(entry.id);
            }
            syncSelectionUi();
          });
          checkboxesById.set(entry.id, checkbox);

          const textStack = createEl(doc, "div", { className: "stack" });
          const labelText = entry.title || entry.parsed.hostname;
          const titleSpan = createEl(doc, "span", { text: labelText });
          const hostSpan = createEl(doc, "span", {
            className: "muted",
            text: entry.parsed.host,
          });
          textStack.appendChild(titleSpan);
          textStack.appendChild(hostSpan);

          row.appendChild(checkbox);
          row.appendChild(textStack);
          listEl.appendChild(row);
        }
      }

      noteEl.textContent = "Reads checked tabs only.";
      syncSelectionUi();
    } catch (err) {
      if (!isMounted()) return;
      countLabel.textContent = "Unable to list open tabs";
      reportFail(err, "Unable to list open tabs.");
    }
  }

  const tools = (globalScope.browserTools = globalScope.browserTools || {});
  tools.ask = ask;
})(globalThis);
