(function initLassoAndHandleTools(globalScope) {
  "use strict";

  const LASSO_MAX_CHARS = 16000;
  const HANDLE_MAX_CHARS = 12000;

  const SUPPORTED_SITES = [
    {
      id: "gmail",
      label: "Gmail",
      itemLabel: "email message",
      hosts: ["mail.google.com"],
      messageSelectors: [
        ".adn.ads",
        "[data-message-id]",
        "div[role='listitem']",
      ],
      bodySelectors: [".a3s.aiL", ".a3s", ".ii.gt"],
      authorSelectors: [".gD", "span[email]"],
      timeSelectors: [".g3"],
      subjectSelectors: ["h2.hP", "[data-thread-perm-id] h2"],
    },
    {
      id: "outlook",
      label: "Outlook",
      itemLabel: "email message",
      hosts: [
        "outlook.live.com",
        "outlook.office.com",
        "outlook.office365.com",
      ],
      messageSelectors: [
        "[data-app-section='ConversationContainer'] [role='listitem']",
        "[aria-label='Email message']",
        "[role='document']",
      ],
      bodySelectors: ["[aria-label='Message body']", "[role='document']"],
      authorSelectors: ["[data-testid='SenderName']"],
      timeSelectors: ["[data-testid='SentReceivedSavedTime']"],
      subjectSelectors: [
        "[data-testid='SubjectLine']",
        "[role='heading'][aria-level='2']",
      ],
    },
    {
      id: "fastmail",
      label: "Fastmail",
      itemLabel: "email message",
      hosts: ["app.fastmail.com"],
      messageSelectors: [".v-Message", "article[role='article']"],
      bodySelectors: [".v-Message-body"],
      authorSelectors: [".v-Message-from"],
      timeSelectors: [".v-Message-date", "time"],
      subjectSelectors: [".v-Thread-subject", "h1"],
    },
    {
      id: "slack",
      label: "Slack",
      itemLabel: "chat message",
      hosts: ["app.slack.com"],
      messageSelectors: [
        "[data-qa='message_container']",
        "[data-qa='virtual-list-item']",
        ".c-virtual_list__item",
      ],
      bodySelectors: [
        "[data-qa='message-text']",
        ".c-message_kit__blocks",
        ".p-rich_text_section",
      ],
      authorSelectors: [
        "[data-qa='message_sender_name']",
        ".c-message__sender_button",
      ],
      timeSelectors: ["[data-qa='timestamp_label']", "a.c-timestamp"],
      subjectSelectors: [
        "[data-qa='channel_name']",
        ".p-view_header__channel_title",
      ],
    },
    {
      id: "discord",
      label: "Discord",
      itemLabel: "chat message",
      hosts: ["discord.com", "canary.discord.com", "ptb.discord.com"],
      messageSelectors: [
        "li[id^='chat-messages-']",
        "[role='article'][aria-roledescription='Message']",
      ],
      bodySelectors: ["[id^='message-content-']"],
      authorSelectors: ["[id^='message-username-']"],
      timeSelectors: ["time"],
      subjectSelectors: ["h1[class*='title']"],
    },
    {
      id: "github",
      label: "GitHub",
      itemLabel: "issue or PR comment",
      hosts: ["github.com"],
      messageSelectors: [
        ".timeline-comment",
        ".review-comment",
        ".js-comment-container",
      ],
      bodySelectors: [".comment-body", ".markdown-body"],
      authorSelectors: [".author"],
      timeSelectors: ["relative-time", "time"],
      subjectSelectors: [".js-issue-title", "h1 bdi"],
    },
    {
      id: "linear",
      label: "Linear",
      itemLabel: "issue or comment",
      hosts: ["linear.app"],
      messageSelectors: [
        "[data-testid='comment']",
        "[data-testid='issue-detail']",
        "article",
      ],
      bodySelectors: ["[data-testid='comment-body']", ".ProseMirror"],
      authorSelectors: ["[data-testid='comment-author']"],
      timeSelectors: ["time"],
      subjectSelectors: ["[data-testid='issue-title']", "h1"],
    },
    {
      id: "jira",
      label: "Jira",
      itemLabel: "Jira issue or comment",
      hosts: ["*.atlassian.net"],
      messageSelectors: [
        "[data-testid='issue-activity-feed.comment']",
        "[data-testid='issue.views.issue-base.foundation.description']",
      ],
      bodySelectors: ["[data-testid='comment-body']", ".ak-renderer-document"],
      authorSelectors: ["[data-testid='comment-author']"],
      timeSelectors: ["time"],
      subjectSelectors: [
        "[data-testid='issue.views.issue-base.foundation.summary.heading']",
        "h1",
      ],
    },
    {
      id: "x",
      label: "X",
      itemLabel: "post",
      hosts: ["x.com", "twitter.com"],
      messageSelectors: ["article[data-testid='tweet']"],
      bodySelectors: ["[data-testid='tweetText']"],
      authorSelectors: ["[data-testid='User-Name']"],
      timeSelectors: ["time"],
      subjectSelectors: [],
    },
    {
      id: "reddit",
      label: "Reddit",
      itemLabel: "post or comment",
      hosts: ["reddit.com", "www.reddit.com", "old.reddit.com"],
      messageSelectors: ["shreddit-comment", "shreddit-post", ".thing.comment"],
      bodySelectors: [
        "[slot='comment']",
        "[slot='text-body']",
        ".usertext-body",
      ],
      authorSelectors: ["[slot='authorName']", ".author"],
      timeSelectors: ["faceplate-timeago", "time"],
      subjectSelectors: ["h1"],
    },
    {
      id: "linkedin",
      label: "LinkedIn",
      itemLabel: "message or post",
      hosts: ["www.linkedin.com", "linkedin.com"],
      messageSelectors: [".msg-s-event-listitem", ".feed-shared-update-v2"],
      bodySelectors: [".msg-s-event-listitem__body", ".update-components-text"],
      authorSelectors: [
        ".msg-s-message-group__name",
        ".update-components-actor__name",
      ],
      timeSelectors: ["time"],
      subjectSelectors: [".msg-entity-lockup__entity-title"],
    },
    {
      id: "zendesk",
      label: "Zendesk",
      itemLabel: "ticket message",
      hosts: ["*.zendesk.com"],
      messageSelectors: [
        "[data-test-id='omni-log-comment-item']",
        ".event.comment",
      ],
      bodySelectors: [".zd-comment"],
      authorSelectors: [".author"],
      timeSelectors: ["time"],
      subjectSelectors: ["[data-test-id='ticket-pane-subject']"],
    },
    {
      id: "intercom",
      label: "Intercom",
      itemLabel: "conversation message",
      hosts: ["app.intercom.com"],
      messageSelectors: [
        "[data-testid='conversation-part']",
        ".conversation__part",
      ],
      bodySelectors: [".conversation__part__body", ".intercom-block-paragraph"],
      authorSelectors: [".conversation__part__author"],
      timeSelectors: ["time"],
      subjectSelectors: ["h1"],
    },
  ];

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
      hostname: parsed.hostname.toLowerCase(),
      host: parsed.host,
      originPattern,
    };
  }

  function hostMatchesPattern(hostname, pattern) {
    const normalizedHost = String(hostname || "").toLowerCase();
    const normalizedPattern = String(pattern || "").toLowerCase();
    if (normalizedPattern.startsWith("*.")) {
      const suffix = normalizedPattern.slice(1);
      return (
        normalizedHost.length > suffix.length && normalizedHost.endsWith(suffix)
      );
    }
    return normalizedHost === normalizedPattern;
  }

  function matchSupportedSite(parsedUrl) {
    if (!parsedUrl) return null;
    for (const site of SUPPORTED_SITES) {
      for (const hostPattern of site.hosts) {
        if (hostMatchesPattern(parsedUrl.hostname, hostPattern)) {
          return site;
        }
      }
    }
    return null;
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
    if (options.name) el.name = options.name;
    if (options.value !== undefined) el.value = options.value;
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

  function mountLassoOverlay(maxChars) {
    const win = globalThis.window || globalThis;
    const doc = globalThis.document;
    const loc = globalThis.location;
    if (typeof win.__agentNativeLassoCleanup === "function") {
      win.__agentNativeLassoCleanup();
    }
    if (typeof win.__agentNativeHandleCleanup === "function") {
      win.__agentNativeHandleCleanup();
    }

    const HOST_ID = "__agent_native_lasso_host__";
    const HANDLE_HOST_ID = "__agent_native_handle_host__";
    const MIN_DRAG_PX = 8;
    const limit =
      typeof maxChars === "number" && maxChars > 0 ? maxChars : 16000;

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

    function isPrivateOrHiddenElement(el) {
      let current = el;
      while (current && current.nodeType === 1) {
        if (current.id === HOST_ID || current.id === HANDLE_HOST_ID)
          return true;
        const tag = String(current.tagName || "").toUpperCase();
        if (SKIP_TAGS.has(tag)) return true;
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
          for (const attr of PRIVATE_ATTRS) {
            if (!current.hasAttribute(attr)) continue;
            const val = String(current.getAttribute(attr) || "").toLowerCase();
            if (val !== "false" && val !== "0") return true;
          }
        }
        if (typeof current.className === "string" && current.className) {
          for (const token of current.className.split(/\s+/)) {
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

    function rectsIntersect(a, b) {
      return (
        a.left < b.right &&
        a.right > b.left &&
        a.top < b.bottom &&
        a.bottom > b.top
      );
    }

    function overlapRatio(itemRect, regionRect) {
      const ix = Math.max(
        0,
        Math.min(itemRect.right, regionRect.right) -
          Math.max(itemRect.left, regionRect.left),
      );
      const iy = Math.max(
        0,
        Math.min(itemRect.bottom, regionRect.bottom) -
          Math.max(itemRect.top, regionRect.top),
      );
      const area = itemRect.width * itemRect.height;
      if (area <= 0) return 0;
      return (ix * iy) / area;
    }

    function isClippedByAncestor(el, targetRect) {
      if (typeof globalThis.getComputedStyle !== "function") return false;
      let current = el.parentElement;
      while (
        current &&
        current.nodeType === 1 &&
        current !== doc.documentElement
      ) {
        const style = globalThis.getComputedStyle(current);
        if (style) {
          const overflow = `${style.overflow || ""} ${style.overflowX || ""} ${style.overflowY || ""}`;
          if (
            /(?:hidden|clip|scroll|auto)/.test(overflow) &&
            typeof current.getBoundingClientRect === "function"
          ) {
            const box = current.getBoundingClientRect();
            if (box.width > 0 || box.height > 0) {
              if (!rectsIntersect(targetRect, box)) return true;
            } else {
              return true;
            }
          }
        }
        current = current.parentElement;
      }
      return false;
    }

    function nearestBlock(el) {
      let current = el;
      while (current && current.nodeType === 1) {
        const tag = String(current.tagName || "").toUpperCase();
        if (BLOCK_TAGS.has(tag)) return current;
        current = current.parentElement;
      }
      return doc.body;
    }

    function extractVisibleTextInRect(regionRect) {
      if (
        !doc.body ||
        typeof doc.createTreeWalker !== "function" ||
        typeof doc.createRange !== "function"
      ) {
        return "";
      }
      const walker = doc.createTreeWalker(doc.body, 4);
      const fragments = [];
      let order = 0;
      let node = walker.nextNode();
      while (node) {
        const raw = String(node.nodeValue || "");
        if (
          raw.trim() &&
          node.parentElement &&
          !isPrivateOrHiddenElement(node.parentElement)
        ) {
          const range = doc.createRange();
          range.selectNodeContents(node);
          const nodeRect = range.getBoundingClientRect();
          if (
            nodeRect &&
            nodeRect.width > 0 &&
            nodeRect.height > 0 &&
            rectsIntersect(nodeRect, regionRect) &&
            !isClippedByAncestor(node.parentElement, nodeRect)
          ) {
            const blockEl = nearestBlock(node.parentElement);
            const fullyContained =
              nodeRect.left >= regionRect.left &&
              nodeRect.right <= regionRect.right &&
              nodeRect.top >= regionRect.top &&
              nodeRect.bottom <= regionRect.bottom;
            if (fullyContained) {
              const cleaned = raw.replace(/\s+/g, " ").trim();
              if (cleaned) {
                fragments.push({
                  text: cleaned,
                  top: nodeRect.top,
                  bottom: nodeRect.bottom,
                  left: nodeRect.left,
                  blockEl,
                  order,
                });
                order += 1;
              }
            } else {
              const wordPattern = /\S+/g;
              let match = wordPattern.exec(raw);
              while (match) {
                const start = match.index;
                const end = start + match[0].length;
                range.setStart(node, start);
                range.setEnd(node, end);
                const wordRect = range.getBoundingClientRect();
                if (
                  wordRect &&
                  wordRect.width > 0 &&
                  wordRect.height > 0 &&
                  overlapRatio(wordRect, regionRect) >= 0.35 &&
                  !isClippedByAncestor(node.parentElement, wordRect)
                ) {
                  fragments.push({
                    text: match[0],
                    top: wordRect.top,
                    bottom: wordRect.bottom,
                    left: wordRect.left,
                    blockEl,
                    order,
                  });
                  order += 1;
                }
                match = wordPattern.exec(raw);
              }
            }
          }
        }
        node = walker.nextNode();
      }

      if (fragments.length === 0) return "";

      fragments.sort(
        (a, b) => a.top - b.top || a.left - b.left || a.order - b.order,
      );
      const lines = [];
      let currentLine = null;
      for (const frag of fragments) {
        if (!currentLine || frag.top >= currentLine.bottom - 2) {
          currentLine = {
            top: frag.top,
            bottom: frag.bottom,
            blockEl: frag.blockEl,
            items: [frag],
          };
          lines.push(currentLine);
        } else {
          currentLine.items.push(frag);
          if (frag.bottom > currentLine.bottom)
            currentLine.bottom = frag.bottom;
        }
      }

      const outputParts = [];
      let prevBlock = null;
      for (const line of lines) {
        line.items.sort((a, b) => a.left - b.left || a.order - b.order);
        const lineText = line.items
          .map((item) => item.text)
          .join(" ")
          .trim();
        if (!lineText) continue;
        if (outputParts.length > 0) {
          outputParts.push(line.blockEl !== prevBlock ? "\n\n" : "\n");
        }
        outputParts.push(lineText);
        prevBlock = line.blockEl;
      }

      const combined = redactSecrets(outputParts.join(""))
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (!combined) return "";
      if (combined.length <= limit) return combined;
      return `${combined.slice(0, Math.max(0, limit - 12)).trimEnd()}\n[truncated]`;
    }

    const host = doc.createElement("div");
    host.id = HOST_ID;
    host.style.position = "fixed";
    host.style.inset = "0";
    host.style.width = "100vw";
    host.style.height = "100vh";
    host.style.zIndex = "2147483647";
    host.style.margin = "0";
    host.style.padding = "0";
    host.style.cursor = "crosshair";
    host.style.userSelect = "none";
    host.style.pointerEvents = "auto";

    const mountRoot =
      typeof host.attachShadow === "function"
        ? host.attachShadow({ mode: "open" })
        : host;

    const styleEl = doc.createElement("style");
    styleEl.textContent = [
      ".backdrop{position:fixed;inset:0;background:rgba(15,23,42,0.16);cursor:crosshair;user-select:none;}",
      ".hud{position:fixed;top:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:999px;background:rgba(15,23,42,0.92);color:#f8fafc;font:500 13px/1.3 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.28);pointer-events:auto;}",
      ".hud button{border:1px solid rgba(248,250,252,0.28);background:transparent;color:#f8fafc;border-radius:999px;padding:3px 10px;font:inherit;cursor:pointer;}",
      ".box{position:fixed;display:none;border:2px solid #2563eb;background:rgba(37,99,235,0.14);border-radius:4px;pointer-events:none;box-sizing:border-box;}",
    ].join("");

    const backdrop = doc.createElement("div");
    backdrop.className = "backdrop";

    const box = doc.createElement("div");
    box.className = "box";

    const hud = doc.createElement("div");
    hud.className = "hud";
    const hudText = doc.createElement("span");
    hudText.textContent = "Drag across visible text to capture (Esc to cancel)";
    const cancelBtn = doc.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    hud.appendChild(hudText);
    hud.appendChild(cancelBtn);

    mountRoot.appendChild(styleEl);
    mountRoot.appendChild(backdrop);
    mountRoot.appendChild(box);
    mountRoot.appendChild(hud);
    (doc.documentElement || doc.body).appendChild(host);

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let cleaned = false;

    function normalizeRect(x1, y1, x2, y2) {
      const left = Math.min(x1, x2);
      const top = Math.min(y1, y2);
      const right = Math.max(x1, x2);
      const bottom = Math.max(y1, y2);
      return {
        left,
        top,
        right,
        bottom,
        width: right - left,
        height: bottom - top,
      };
    }

    function updateBox(rect) {
      box.style.display = "block";
      box.style.left = `${rect.left}px`;
      box.style.top = `${rect.top}px`;
      box.style.width = `${rect.width}px`;
      box.style.height = `${rect.height}px`;
    }

    function sendReviewSelection(text) {
      const runtime =
        (globalThis.browser && globalThis.browser.runtime) ||
        (globalThis.chrome && globalThis.chrome.runtime) ||
        null;
      if (runtime && typeof runtime.sendMessage === "function") {
        Promise.resolve(
          runtime.sendMessage({ type: "review-selection", text }),
        ).catch(() => {});
      }
    }

    function onPointerDown(event) {
      if (event.button !== undefined && event.button !== 0) return;
      const path =
        typeof event.composedPath === "function" ? event.composedPath() : [];
      if (event.target === cancelBtn || path.includes(hud)) return;
      event.preventDefault();
      event.stopPropagation();
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      updateBox(normalizeRect(startX, startY, startX, startY));
    }

    function onPointerMove(event) {
      if (!dragging) return;
      event.preventDefault();
      const rect = normalizeRect(startX, startY, event.clientX, event.clientY);
      updateBox(rect);
      hudText.textContent = `${Math.round(rect.width)} x ${Math.round(rect.height)} - release to review`;
    }

    function onPointerUp(event) {
      if (!dragging) return;
      dragging = false;
      event.preventDefault();
      event.stopPropagation();
      const rect = normalizeRect(startX, startY, event.clientX, event.clientY);
      if (rect.width < MIN_DRAG_PX || rect.height < MIN_DRAG_PX) {
        box.style.display = "none";
        hudText.textContent =
          "Drag a larger region across visible text (Esc to cancel)";
        return;
      }

      const captured = extractVisibleTextInRect(rect);
      if (!captured) {
        box.style.display = "none";
        hudText.textContent =
          "No visible non-private text in that region. Drag again or press Esc.";
        return;
      }

      const title = String((doc && doc.title) || "");
      const href = String((loc && loc.href) || "");
      const reviewText = [
        `Lasso selection from: ${title || href}`,
        `URL: ${href}`,
        "",
        captured,
      ].join("\n");

      cleanup();
      sendReviewSelection(reviewText);
    }

    function onKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        cleanup();
      }
    }

    function onCancelClick(event) {
      event.preventDefault();
      event.stopPropagation();
      cleanup();
    }

    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      backdrop.removeEventListener("pointerdown", onPointerDown);
      win.removeEventListener("pointermove", onPointerMove, true);
      win.removeEventListener("pointerup", onPointerUp, true);
      win.removeEventListener("keydown", onKeyDown, true);
      cancelBtn.removeEventListener("click", onCancelClick);
      if (host.parentNode) host.parentNode.removeChild(host);
      if (win.__agentNativeLassoCleanup === cleanup) {
        win.__agentNativeLassoCleanup = null;
      }
    }

    backdrop.addEventListener("pointerdown", onPointerDown);
    win.addEventListener("pointermove", onPointerMove, true);
    win.addEventListener("pointerup", onPointerUp, true);
    win.addEventListener("keydown", onKeyDown, true);
    cancelBtn.addEventListener("click", onCancelClick);
    win.__agentNativeLassoCleanup = cleanup;

    return { mounted: true };
  }

  function captureSelectedText(maxChars) {
    const win = globalThis.window || globalThis;
    const doc = globalThis.document;
    const loc = globalThis.location;
    const limit =
      typeof maxChars === "number" && maxChars > 0 ? maxChars : 12000;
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
      "INPUT",
      "TEXTAREA",
      "SELECT",
      "OPTION",
      "OPTGROUP",
      "DATALIST",
      "BUTTON",
    ]);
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

    function isPrivateOrHiddenElement(el) {
      let current = el;
      while (current && current.nodeType === 1) {
        const tag = String(current.tagName || "").toUpperCase();
        if (SKIP_TAGS.has(tag)) return true;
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
          for (const attr of PRIVATE_ATTRS) {
            if (!current.hasAttribute(attr)) continue;
            const val = String(current.getAttribute(attr) || "").toLowerCase();
            if (val !== "false" && val !== "0") return true;
          }
        }
        if (typeof current.className === "string" && current.className) {
          for (const token of current.className.split(/\s+/)) {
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

    const selection =
      typeof win.getSelection === "function" ? win.getSelection() : null;
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      return { text: "", reason: "empty" };
    }

    const anchorEl =
      selection.anchorNode && selection.anchorNode.nodeType === 1
        ? selection.anchorNode
        : selection.anchorNode && selection.anchorNode.parentElement;
    const focusEl =
      selection.focusNode && selection.focusNode.nodeType === 1
        ? selection.focusNode
        : selection.focusNode && selection.focusNode.parentElement;
    if (
      (anchorEl && isPrivateOrHiddenElement(anchorEl)) ||
      (focusEl && isPrivateOrHiddenElement(focusEl))
    ) {
      return { text: "", reason: "private" };
    }

    const parts = [];
    for (let i = 0; i < selection.rangeCount; i += 1) {
      const range = selection.getRangeAt(i);
      const container =
        range.commonAncestorContainer &&
        range.commonAncestorContainer.nodeType === 1
          ? range.commonAncestorContainer
          : range.commonAncestorContainer &&
            range.commonAncestorContainer.parentElement;
      if (!container || isPrivateOrHiddenElement(container)) continue;
      if (
        range.startContainer === range.endContainer &&
        range.startContainer.nodeType === 3
      ) {
        const slice = String(range.startContainer.nodeValue || "").slice(
          range.startOffset,
          range.endOffset,
        );
        if (slice.trim()) parts.push(slice.trim());
        continue;
      }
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
            !isPrivateOrHiddenElement(node.parentElement)
          ) {
            let value = String(node.nodeValue || "");
            if (node === range.startContainer)
              value = value.slice(range.startOffset);
            if (node === range.endContainer) {
              const offset =
                node === range.startContainer
                  ? range.endOffset - range.startOffset
                  : range.endOffset;
              value = value.slice(0, Math.max(0, offset));
            }
            const trimmed = value.replace(/\s+/g, " ").trim();
            if (trimmed) parts.push(trimmed);
          }
          node = walker.nextNode();
        }
      } else {
        const fallback = String(
          range.toString ? range.toString() : selection.toString() || "",
        ).trim();
        if (fallback) parts.push(fallback);
      }
    }

    let text = redactSecrets(parts.join("\n"))
      .replace(/\r\n?/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (!text) return { text: "", reason: "private" };
    if (text.length > limit) {
      text = `${text.slice(0, Math.max(0, limit - 12)).trimEnd()}\n[truncated]`;
    }
    return {
      text,
      title: String((doc && doc.title) || ""),
      url: String((loc && loc.href) || ""),
    };
  }

  function captureSupportedSiteMessage(site, maxChars) {
    const win = globalThis.window || globalThis;
    const doc = globalThis.document;
    const loc = globalThis.location;
    const limit =
      typeof maxChars === "number" && maxChars > 0 ? maxChars : 12000;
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
      "INPUT",
      "TEXTAREA",
      "SELECT",
      "OPTION",
      "OPTGROUP",
      "DATALIST",
      "BUTTON",
    ]);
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

    function isPrivateOrHiddenElement(el) {
      let current = el;
      while (current && current.nodeType === 1) {
        const tag = String(current.tagName || "").toUpperCase();
        if (SKIP_TAGS.has(tag)) return true;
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
          for (const attr of PRIVATE_ATTRS) {
            if (!current.hasAttribute(attr)) continue;
            const val = String(current.getAttribute(attr) || "").toLowerCase();
            if (val !== "false" && val !== "0") return true;
          }
        }
        if (typeof current.className === "string" && current.className) {
          for (const token of current.className.split(/\s+/)) {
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

    function extractCleanText(rootNode, maxLength) {
      if (!rootNode || isPrivateOrHiddenElement(rootNode)) return "";
      if (typeof doc.createTreeWalker !== "function") {
        const fallback = redactSecrets(rootNode.textContent || "").trim();
        return fallback.slice(0, maxLength);
      }
      const walker = doc.createTreeWalker(rootNode, 4);
      const parts = [];
      let node = walker.nextNode();
      while (node) {
        const text = String(node.nodeValue || "")
          .replace(/\s+/g, " ")
          .trim();
        if (
          text &&
          node.parentElement &&
          !isPrivateOrHiddenElement(node.parentElement)
        ) {
          parts.push(text);
        }
        node = walker.nextNode();
      }
      let out = redactSecrets(parts.join("\n"))
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (out.length > maxLength) {
        out = `${out.slice(0, Math.max(0, maxLength - 12)).trimEnd()}\n[truncated]`;
      }
      return out;
    }

    function queryFirstClean(rootNode, selectors, maxLength) {
      if (
        !rootNode ||
        !Array.isArray(selectors) ||
        typeof rootNode.querySelector !== "function"
      ) {
        return "";
      }
      for (const selector of selectors) {
        let found = null;
        try {
          found = rootNode.querySelector(selector);
        } catch {
          found = null;
        }
        if (!found || isPrivateOrHiddenElement(found)) continue;
        const text = extractCleanText(found, maxLength);
        if (text) return text;
      }
      return "";
    }

    function closestMessageContainer(startNode, selectors) {
      let current =
        startNode && startNode.nodeType === 1
          ? startNode
          : startNode && startNode.parentElement;
      while (current && current.nodeType === 1) {
        for (const selector of selectors) {
          try {
            if (
              typeof current.matches === "function" &&
              current.matches(selector)
            ) {
              return current;
            }
          } catch {
            // Skip selector if unsupported by the current DOM engine.
          }
        }
        current = current.parentElement;
      }
      return null;
    }

    function isInViewport(el) {
      if (typeof el.getBoundingClientRect !== "function") return true;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      const vh = win && win.innerHeight ? win.innerHeight : 900;
      return rect.bottom > 0 && rect.top < vh;
    }

    const messageSelectors = Array.isArray(site && site.messageSelectors)
      ? site.messageSelectors
      : [];
    let targetEl = null;

    const selection =
      typeof win.getSelection === "function" ? win.getSelection() : null;
    if (selection && selection.anchorNode) {
      targetEl = closestMessageContainer(
        selection.anchorNode,
        messageSelectors,
      );
    }
    if (!targetEl && doc && doc.activeElement) {
      targetEl = closestMessageContainer(doc.activeElement, messageSelectors);
    }
    if (!targetEl && doc && typeof doc.querySelectorAll === "function") {
      const candidates = [];
      const seen = new Set();
      for (const selector of messageSelectors) {
        let matches = [];
        try {
          matches = Array.from(doc.querySelectorAll(selector));
        } catch {
          matches = [];
        }
        for (const el of matches) {
          if (seen.has(el) || isPrivateOrHiddenElement(el)) continue;
          seen.add(el);
          if (isInViewport(el)) candidates.push(el);
        }
        if (candidates.length > 0) break;
      }
      for (let i = candidates.length - 1; i >= 0; i -= 1) {
        const body =
          queryFirstClean(candidates[i], site.bodySelectors, limit) ||
          extractCleanText(candidates[i], limit);
        if (body) {
          targetEl = candidates[i];
          break;
        }
      }
    }

    if (!targetEl || isPrivateOrHiddenElement(targetEl)) {
      return { found: false };
    }

    const bodyText =
      queryFirstClean(targetEl, site.bodySelectors, limit) ||
      extractCleanText(targetEl, limit);
    if (!bodyText) {
      return { found: false };
    }

    const author = queryFirstClean(targetEl, site.authorSelectors, 200);
    const time = queryFirstClean(targetEl, site.timeSelectors, 120);
    const subject = queryFirstClean(doc, site.subjectSelectors, 300);

    return {
      found: true,
      title: String((doc && doc.title) || ""),
      url: String((loc && loc.href) || ""),
      author,
      time,
      subject,
      text: bodyText,
    };
  }

  function mountMessagePickerOverlay(site, instruction, maxChars) {
    const win = globalThis.window || globalThis;
    const doc = globalThis.document;
    const loc = globalThis.location;
    if (typeof win.__agentNativeLassoCleanup === "function") {
      win.__agentNativeLassoCleanup();
    }
    if (typeof win.__agentNativeHandleCleanup === "function") {
      win.__agentNativeHandleCleanup();
    }

    const HOST_ID = "__agent_native_handle_host__";
    const limit =
      typeof maxChars === "number" && maxChars > 0 ? maxChars : 12000;
    const messageSelectors = Array.isArray(site && site.messageSelectors)
      ? site.messageSelectors
      : [];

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
      "INPUT",
      "TEXTAREA",
      "SELECT",
      "OPTION",
      "OPTGROUP",
      "DATALIST",
      "BUTTON",
    ]);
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

    function isPrivateOrHiddenElement(el) {
      let current = el;
      while (current && current.nodeType === 1) {
        if (current.id === HOST_ID) return true;
        const tag = String(current.tagName || "").toUpperCase();
        if (SKIP_TAGS.has(tag)) return true;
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
          for (const attr of PRIVATE_ATTRS) {
            if (!current.hasAttribute(attr)) continue;
            const val = String(current.getAttribute(attr) || "").toLowerCase();
            if (val !== "false" && val !== "0") return true;
          }
        }
        if (typeof current.className === "string" && current.className) {
          for (const token of current.className.split(/\s+/)) {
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

    function extractCleanText(rootNode, maxLength) {
      if (!rootNode || isPrivateOrHiddenElement(rootNode)) return "";
      if (typeof doc.createTreeWalker !== "function") {
        return redactSecrets(rootNode.textContent || "")
          .trim()
          .slice(0, maxLength);
      }
      const walker = doc.createTreeWalker(rootNode, 4);
      const parts = [];
      let node = walker.nextNode();
      while (node) {
        const text = String(node.nodeValue || "")
          .replace(/\s+/g, " ")
          .trim();
        if (
          text &&
          node.parentElement &&
          !isPrivateOrHiddenElement(node.parentElement)
        ) {
          parts.push(text);
        }
        node = walker.nextNode();
      }
      let out = redactSecrets(parts.join("\n"))
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (out.length > maxLength) {
        out = `${out.slice(0, Math.max(0, maxLength - 12)).trimEnd()}\n[truncated]`;
      }
      return out;
    }

    function queryFirstClean(rootNode, selectors, maxLength) {
      if (
        !rootNode ||
        !Array.isArray(selectors) ||
        typeof rootNode.querySelector !== "function"
      ) {
        return "";
      }
      for (const selector of selectors) {
        let found = null;
        try {
          found = rootNode.querySelector(selector);
        } catch {
          found = null;
        }
        if (!found || isPrivateOrHiddenElement(found)) continue;
        const text = extractCleanText(found, maxLength);
        if (text) return text;
      }
      return "";
    }

    function findMessageAtPoint(clientX, clientY, fallbackTarget) {
      const stack =
        typeof doc.elementsFromPoint === "function"
          ? doc.elementsFromPoint(clientX, clientY)
          : fallbackTarget
            ? [fallbackTarget]
            : [];
      for (const item of stack) {
        if (item && item.id === HOST_ID) return null;
        let current = item;
        while (current && current.nodeType === 1) {
          if (current.id === HOST_ID) return null;
          for (const selector of messageSelectors) {
            try {
              if (
                typeof current.matches === "function" &&
                current.matches(selector) &&
                !isPrivateOrHiddenElement(current)
              ) {
                return current;
              }
            } catch {
              // Skip selector if unsupported by the current DOM engine.
            }
          }
          current = current.parentElement;
        }
      }
      return null;
    }

    const host = doc.createElement("div");
    host.id = HOST_ID;
    host.style.position = "fixed";
    host.style.inset = "0";
    host.style.zIndex = "2147483647";
    host.style.pointerEvents = "none";

    const mountRoot =
      typeof host.attachShadow === "function"
        ? host.attachShadow({ mode: "open" })
        : host;
    const styleEl = doc.createElement("style");
    styleEl.textContent = [
      ".ring{position:fixed;display:none;border:2px solid #2563eb;background:rgba(37,99,235,0.10);border-radius:6px;pointer-events:none;box-sizing:border-box;}",
      ".hud{position:fixed;top:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:999px;background:rgba(15,23,42,0.92);color:#f8fafc;font:500 13px/1.3 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.28);pointer-events:auto;}",
      ".hud button{border:1px solid rgba(248,250,252,0.28);background:transparent;color:#f8fafc;border-radius:999px;padding:3px 10px;font:inherit;cursor:pointer;}",
    ].join("");

    const ring = doc.createElement("div");
    ring.className = "ring";
    const hud = doc.createElement("div");
    hud.className = "hud";
    const hudText = doc.createElement("span");
    hudText.textContent = `Click a ${site.itemLabel} on ${site.label} to review (Esc to cancel)`;
    const cancelBtn = doc.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    hud.appendChild(hudText);
    hud.appendChild(cancelBtn);

    mountRoot.appendChild(styleEl);
    mountRoot.appendChild(ring);
    mountRoot.appendChild(hud);
    (doc.documentElement || doc.body).appendChild(host);

    let hovered = null;
    let cleaned = false;

    function updateRing(el) {
      if (!el || typeof el.getBoundingClientRect !== "function") {
        ring.style.display = "none";
        return;
      }
      const rect = el.getBoundingClientRect();
      ring.style.display = "block";
      ring.style.left = `${rect.left}px`;
      ring.style.top = `${rect.top}px`;
      ring.style.width = `${rect.width}px`;
      ring.style.height = `${rect.height}px`;
    }

    function sendReviewSelection(text) {
      const runtime =
        (globalThis.browser && globalThis.browser.runtime) ||
        (globalThis.chrome && globalThis.chrome.runtime) ||
        null;
      if (runtime && typeof runtime.sendMessage === "function") {
        Promise.resolve(
          runtime.sendMessage({ type: "review-selection", text }),
        ).catch(() => {});
      }
    }

    function onPointerMove(event) {
      hovered = findMessageAtPoint(event.clientX, event.clientY, event.target);
      updateRing(hovered);
    }

    function onClick(event) {
      const path =
        typeof event.composedPath === "function" ? event.composedPath() : [];
      if (
        event.target === cancelBtn ||
        event.target === host ||
        path.includes(cancelBtn) ||
        path.includes(hud)
      ) {
        return;
      }
      const target =
        findMessageAtPoint(event.clientX, event.clientY, event.target) ||
        hovered;
      if (!target) {
        hudText.textContent = `Click directly on a ${site.itemLabel} (Esc to cancel)`;
        return;
      }
      event.preventDefault();
      event.stopPropagation();

      const bodyText =
        queryFirstClean(target, site.bodySelectors, limit) ||
        extractCleanText(target, limit);
      if (!bodyText) {
        hudText.textContent = `That ${site.itemLabel} has no readable non-private text.`;
        return;
      }

      const author = queryFirstClean(target, site.authorSelectors, 200);
      const time = queryFirstClean(target, site.timeSelectors, 120);
      const subject = queryFirstClean(doc, site.subjectSelectors, 300);

      const lines = [];
      const trimmedInstruction = String(instruction || "").trim();
      if (trimmedInstruction) {
        lines.push(`Task: ${trimmedInstruction}`);
      }
      lines.push(`Site: ${site.label} (${site.itemLabel})`);
      lines.push(`Page: ${String((doc && doc.title) || "")}`);
      lines.push(`URL: ${String((loc && loc.href) || "")}`);
      if (subject) lines.push(`Subject: ${subject}`);
      if (author) lines.push(`From: ${author}`);
      if (time) lines.push(`Time: ${time}`);
      lines.push("");
      lines.push(bodyText);

      cleanup();
      sendReviewSelection(lines.join("\n").trim());
    }

    function onKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        cleanup();
      }
    }

    function onCancelClick(event) {
      event.preventDefault();
      event.stopPropagation();
      cleanup();
    }

    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      win.removeEventListener("pointermove", onPointerMove, true);
      win.removeEventListener("click", onClick, true);
      win.removeEventListener("keydown", onKeyDown, true);
      cancelBtn.removeEventListener("click", onCancelClick);
      if (host.parentNode) host.parentNode.removeChild(host);
      if (win.__agentNativeHandleCleanup === cleanup) {
        win.__agentNativeHandleCleanup = null;
      }
    }

    win.addEventListener("pointermove", onPointerMove, true);
    win.addEventListener("click", onClick, true);
    win.addEventListener("keydown", onKeyDown, true);
    cancelBtn.addEventListener("click", onCancelClick);
    win.__agentNativeHandleCleanup = cleanup;

    return { mounted: true };
  }

  function formatHandleDraft(options) {
    const lines = [];
    const trimmedInstruction = String(options.instruction || "").trim();
    if (trimmedInstruction) {
      lines.push(`Task: ${trimmedInstruction}`);
    }
    if (options.site) {
      lines.push(`Site: ${options.site.label} (${options.site.itemLabel})`);
    } else {
      lines.push("Source: Selected text");
    }
    if (options.title) lines.push(`Page: ${options.title}`);
    if (options.url) lines.push(`URL: ${options.url}`);
    if (options.subject) lines.push(`Subject: ${options.subject}`);
    if (options.author) lines.push(`From: ${options.author}`);
    if (options.time) lines.push(`Time: ${options.time}`);
    lines.push("");
    lines.push(options.text);
    return lines.join("\n").trim();
  }

  function lasso(api) {
    if (!api || !api.root || !api.browser) {
      throw new Error("browserTools.lasso requires api with browser and root.");
    }
    const { browser, root, done, fail, tab, back } = api;
    const doc = root.ownerDocument || globalScope.document;
    const mountToken = Symbol("lassoMount");
    root.__browserToolsMount = mountToken;

    function isMounted() {
      return root.__browserToolsMount === mountToken;
    }

    clearElement(root);
    const container = createEl(doc, "div", { className: "stack" });

    const headerRow = createEl(doc, "div", { className: "row" });
    const backBtn = createEl(doc, "button", { type: "button", text: "Back" });
    backBtn.addEventListener("click", () => {
      root.__browserToolsMount = null;
      if (typeof back === "function") back();
    });
    const heading = createEl(doc, "strong", { text: "Lasso Region" });
    headerRow.appendChild(backBtn);
    headerRow.appendChild(heading);

    const parsedTab =
      tab && typeof tab.id === "number" ? parseHttpUrl(tab.url) : null;

    const targetInfo = createEl(doc, "div", {
      className: "muted",
      text: parsedTab
        ? `Active tab: ${(tab.title && tab.title.trim()) || parsedTab.host} (${parsedTab.host})`
        : "Open an HTTP(S) page to use Lasso.",
    });

    const helperText = createEl(doc, "div", {
      className: "muted",
      text: "Drag a box on the page to capture visible text only. Private fields are skipped and nothing is sent automatically.",
    });

    const statusEl = createEl(doc, "div", {
      className: "muted",
      text: "",
      attrs: { role: "status", "aria-live": "polite" },
    });

    const actionsRow = createEl(doc, "div", { className: "row" });
    const startBtn = createEl(doc, "button", {
      type: "button",
      className: "primary",
      text: "Start lasso",
      disabled: !parsedTab,
    });
    actionsRow.appendChild(startBtn);

    container.appendChild(headerRow);
    container.appendChild(targetInfo);
    container.appendChild(helperText);
    container.appendChild(statusEl);
    container.appendChild(actionsRow);
    root.appendChild(container);

    let busy = false;

    function reportFail(err, fallbackMessage) {
      const error = toError(err, fallbackMessage);
      statusEl.textContent = error.message;
      if (typeof fail === "function") fail(error);
    }

    startBtn.addEventListener("click", async () => {
      if (busy) return;
      if (!parsedTab) {
        reportFail(
          new Error("Active tab is not an HTTP(S) page."),
          "Active tab is not an HTTP(S) page.",
        );
        return;
      }

      busy = true;
      startBtn.disabled = true;
      statusEl.textContent = `Requesting permission for ${parsedTab.host}...`;

      try {
        // Request optional host permission as the first await to keep the user gesture.
        const granted =
          browser.permissions &&
          typeof browser.permissions.request === "function"
            ? await browser.permissions.request({
                origins: [parsedTab.originPattern],
              })
            : true;
        if (!isMounted()) return;
        if (!granted) {
          busy = false;
          startBtn.disabled = false;
          reportFail(
            new Error(`Host permission was not granted for ${parsedTab.host}.`),
            "Host permission was not granted.",
          );
          return;
        }

        if (browser.tabs && typeof browser.tabs.get === "function") {
          const liveTab = await browser.tabs.get(tab.id);
          if (!liveTab || liveTab.incognito || liveTab.url !== parsedTab.href) {
            throw new Error(
              "The tab navigated to a different page. Reopen AI Lasso on the new page.",
            );
          }
        }
        if (
          !browser.scripting ||
          typeof browser.scripting.executeScript !== "function"
        ) {
          throw new Error("Scripting API is unavailable in this browser.");
        }

        statusEl.textContent = "Activating lasso overlay on page...";
        await browser.scripting.executeScript({
          target: { tabId: tab.id },
          func: mountLassoOverlay,
          args: [LASSO_MAX_CHARS],
        });
        if (!isMounted()) return;

        busy = false;
        startBtn.disabled = false;
        const message =
          "Lasso active on page. Drag to select visible text for review.";
        statusEl.textContent = message;
        if (typeof done === "function") {
          await done(message);
        }
      } catch (err) {
        if (!isMounted()) return;
        busy = false;
        startBtn.disabled = false;
        reportFail(err, "Failed to start lasso overlay.");
      }
    });
  }

  function handle(api) {
    if (!api || !api.root || !api.browser) {
      throw new Error(
        "browserTools.handle requires api with browser and root.",
      );
    }
    const { browser, root, done, fail, tab, back, review } = api;
    const doc = root.ownerDocument || globalScope.document;
    const mountToken = Symbol("handleMount");
    root.__browserToolsMount = mountToken;

    function isMounted() {
      return root.__browserToolsMount === mountToken;
    }

    clearElement(root);
    const container = createEl(doc, "div", { className: "stack" });

    const headerRow = createEl(doc, "div", { className: "row" });
    const backBtn = createEl(doc, "button", { type: "button", text: "Back" });
    backBtn.addEventListener("click", () => {
      root.__browserToolsMount = null;
      if (typeof back === "function") back();
    });
    const heading = createEl(doc, "strong", { text: "Handle with Agent" });
    headerRow.appendChild(backBtn);
    headerRow.appendChild(heading);

    const parsedTab =
      tab && typeof tab.id === "number" ? parseHttpUrl(tab.url) : null;
    const supportedSite = matchSupportedSite(parsedTab);

    const siteInfo = createEl(doc, "div", {
      className: "muted",
      text: !parsedTab
        ? "Open an HTTP(S) page to use Handle with Agent."
        : supportedSite
          ? `Supported site: ${supportedSite.label} (${supportedSite.itemLabel})`
          : `Active tab: ${parsedTab.host} (selected text mode only)`,
    });

    const instructionInput = createEl(doc, "input", {
      type: "text",
      placeholder: "Optional instruction (e.g. draft a reply, summarize)...",
      disabled: !parsedTab,
      attrs: { "aria-label": "Instruction for agent" },
    });

    const modesList = createEl(doc, "div", { className: "list" });
    let selectedMode = supportedSite ? "site-message" : "selection";
    const modeRadios = [];

    function addModeOption(value, titleText, detailText) {
      const row = createEl(doc, "label", { className: "row" });
      const radio = createEl(doc, "input", {
        type: "radio",
        name: "handle-mode",
        value,
        checked: selectedMode === value,
        disabled: !parsedTab,
        attrs: { "aria-label": titleText },
      });
      radio.addEventListener("change", () => {
        if (radio.checked) {
          selectedMode = value;
          syncActionLabel();
        }
      });
      modeRadios.push(radio);

      const textStack = createEl(doc, "div", { className: "stack" });
      textStack.appendChild(createEl(doc, "span", { text: titleText }));
      textStack.appendChild(
        createEl(doc, "span", { className: "muted", text: detailText }),
      );

      row.appendChild(radio);
      row.appendChild(textStack);
      modesList.appendChild(row);
    }

    if (supportedSite) {
      addModeOption(
        "site-message",
        `Target active ${supportedSite.itemLabel}`,
        `Reads the focused or latest visible ${supportedSite.itemLabel} on ${supportedSite.label}.`,
      );
      addModeOption(
        "pick-message",
        `Pick ${supportedSite.itemLabel} on page`,
        `Click a specific ${supportedSite.itemLabel} on ${supportedSite.label} to open in review.`,
      );
    }
    addModeOption(
      "selection",
      "Use selected text",
      "Reads only text you highlighted on this page. Private fields are skipped.",
    );

    const statusEl = createEl(doc, "div", {
      className: "muted",
      text: "",
      attrs: { role: "status", "aria-live": "polite" },
    });

    const actionsRow = createEl(doc, "div", { className: "row" });
    const submitBtn = createEl(doc, "button", {
      type: "button",
      className: "primary",
      text: "Review selection",
      disabled: !parsedTab,
    });
    actionsRow.appendChild(submitBtn);

    function syncActionLabel() {
      if (selectedMode === "pick-message" && supportedSite) {
        submitBtn.textContent = `Pick ${supportedSite.itemLabel}`;
      } else if (selectedMode === "site-message" && supportedSite) {
        submitBtn.textContent = `Review ${supportedSite.itemLabel}`;
      } else {
        submitBtn.textContent = "Review selection";
      }
    }
    syncActionLabel();

    container.appendChild(headerRow);
    container.appendChild(siteInfo);
    container.appendChild(instructionInput);
    container.appendChild(modesList);
    container.appendChild(statusEl);
    container.appendChild(actionsRow);
    root.appendChild(container);

    let busy = false;

    function setBusy(nextBusy) {
      busy = nextBusy;
      submitBtn.disabled = nextBusy || !parsedTab;
      instructionInput.disabled = nextBusy || !parsedTab;
      for (const radio of modeRadios) radio.disabled = nextBusy || !parsedTab;
    }

    function reportFail(err, fallbackMessage) {
      const error = toError(err, fallbackMessage);
      statusEl.textContent = error.message;
      if (typeof fail === "function") fail(error);
    }

    async function runHandle() {
      if (busy) return;
      if (!parsedTab) {
        reportFail(
          new Error("Active tab is not an HTTP(S) page."),
          "Active tab is not an HTTP(S) page.",
        );
        return;
      }

      setBusy(true);
      statusEl.textContent = `Requesting permission for ${parsedTab.host}...`;

      try {
        // Request optional host permission as the first await to preserve the user gesture.
        const granted =
          browser.permissions &&
          typeof browser.permissions.request === "function"
            ? await browser.permissions.request({
                origins: [parsedTab.originPattern],
              })
            : true;
        if (!isMounted()) return;
        if (!granted) {
          setBusy(false);
          reportFail(
            new Error(`Host permission was not granted for ${parsedTab.host}.`),
            "Host permission was not granted.",
          );
          return;
        }

        if (browser.tabs && typeof browser.tabs.get === "function") {
          const liveTab = await browser.tabs.get(tab.id);
          if (!liveTab || liveTab.incognito || liveTab.url !== parsedTab.href) {
            throw new Error(
              "The tab navigated to a different page. Reopen AI Lasso on the new page.",
            );
          }
        }
        if (
          !browser.scripting ||
          typeof browser.scripting.executeScript !== "function"
        ) {
          throw new Error("Scripting API is unavailable in this browser.");
        }

        if (selectedMode === "pick-message" && supportedSite) {
          statusEl.textContent = `Starting ${supportedSite.label} picker on page...`;
          await browser.scripting.executeScript({
            target: { tabId: tab.id },
            func: mountMessagePickerOverlay,
            args: [supportedSite, instructionInput.value, HANDLE_MAX_CHARS],
          });
          if (!isMounted()) return;

          setBusy(false);
          const message = `Click a ${supportedSite.itemLabel} on ${supportedSite.label} to open in review.`;
          statusEl.textContent = message;
          if (typeof done === "function") await done(message);
          return;
        }

        if (selectedMode === "site-message" && supportedSite) {
          statusEl.textContent = `Reading ${supportedSite.itemLabel} from ${supportedSite.label}...`;
          const results = await browser.scripting.executeScript({
            target: { tabId: tab.id },
            func: captureSupportedSiteMessage,
            args: [supportedSite, HANDLE_MAX_CHARS],
          });
          if (!isMounted()) return;
          const payload =
            Array.isArray(results) && results[0] ? results[0].result : null;
          if (!payload || !payload.found || !payload.text) {
            setBusy(false);
            reportFail(
              new Error(
                `No visible non-private ${supportedSite.itemLabel} found on ${supportedSite.label}.`,
              ),
              "No target message found.",
            );
            return;
          }

          const draft = formatHandleDraft({
            instruction: instructionInput.value,
            site: supportedSite,
            title: payload.title || tab.title || parsedTab.host,
            url: payload.url || parsedTab.href,
            subject: payload.subject,
            author: payload.author,
            time: payload.time,
            text: payload.text,
          });
          if (typeof review !== "function") {
            throw new Error("Review handler is unavailable.");
          }
          await review(draft);
          if (!isMounted()) return;

          setBusy(false);
          const message = `Prepared ${supportedSite.label} ${supportedSite.itemLabel} for review.`;
          statusEl.textContent = message;
          if (typeof done === "function") await done(message);
          return;
        }

        statusEl.textContent = "Reading selected text from active tab...";
        const results = await browser.scripting.executeScript({
          target: { tabId: tab.id },
          func: captureSelectedText,
          args: [HANDLE_MAX_CHARS],
        });
        if (!isMounted()) return;
        const payload =
          Array.isArray(results) && results[0] ? results[0].result : null;
        if (!payload || !payload.text) {
          setBusy(false);
          const reasonMessage =
            payload && payload.reason === "private"
              ? "Selected text is inside a private or hidden field and was skipped."
              : "Highlight text on the page first, then try again.";
          reportFail(new Error(reasonMessage), reasonMessage);
          return;
        }

        const draft = formatHandleDraft({
          instruction: instructionInput.value,
          site: null,
          title: payload.title || tab.title || parsedTab.host,
          url: payload.url || parsedTab.href,
          text: payload.text,
        });
        if (typeof review !== "function") {
          throw new Error("Review handler is unavailable.");
        }
        await review(draft);
        if (!isMounted()) return;

        setBusy(false);
        const message = "Prepared selected text for review.";
        statusEl.textContent = message;
        if (typeof done === "function") await done(message);
      } catch (err) {
        if (!isMounted()) return;
        setBusy(false);
        reportFail(err, "Failed to capture content for review.");
      }
    }

    submitBtn.addEventListener("click", () => {
      void runHandle();
    });
    instructionInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !submitBtn.disabled) {
        event.preventDefault();
        void runHandle();
      }
    });
  }

  const tools = (globalScope.browserTools = globalScope.browserTools || {});
  tools.lasso = lasso;
  tools.handle = handle;
})(globalThis);
