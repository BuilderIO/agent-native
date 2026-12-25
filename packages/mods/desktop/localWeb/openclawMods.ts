import type { LocalWebMod } from "./types.ts";
// Each starter runs independently in the Control UI guest.
const dialogScript = `
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  function showDialog(kind, title, content, cancelLabel, actionLabel) {
    const dialog = element("dialog", "an-oc-dialog " + kind);
    dialog.setAttribute("aria-label", title);
    const footer = element("footer", "");
    const cancel = element("button", "btn", cancelLabel);
    const action = element("button", "btn primary", actionLabel);
    cancel.onclick = () => dialog.close();
    footer.append(cancel, action);
    dialog.append(element("h2", "", title), ...content, footer);
    document.body.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
    return { dialog, action };
  }
`;

// OpenClaw loads its modal stylesheet lazily, after the first built-in dialog opens.
const dialogStyle = `
dialog.an-oc-dialog {
  width: min(var(--an-oc-dialog-width, 520px), 100vw - 32px);
  max-height: calc(100dvh - 32px);
  padding: var(--overlay-modal-padding);
  border: 0;
  border-radius: var(--overlay-modal-radius);
  background: var(--overlay-modal-surface);
  color: var(--text);
  font: inherit;
  box-shadow: var(--overlay-modal-shadow);
}
.an-oc-dialog::backdrop {
  background: var(--overlay-modal-backdrop);
}
.an-oc-dialog h2 {
  font-size: var(--overlay-modal-title-size);
  font-weight: 600;
  margin: 0 0 var(--space-3);
}
.an-oc-dialog .description {
  color: var(--muted);
  line-height: 1.5;
}
.an-oc-dialog footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-2);
  margin-top: var(--overlay-modal-padding);
}
`;

const promptPreflightStyle = `
${dialogStyle}
.an-oc-check { --an-oc-dialog-width: 420px; }
`;

export const promptPreflightScript = String.raw`(() => {
  ${dialogScript}
  const risks = [
    [/\bgit\s+reset\s+--hard\b/i, "A hard reset can discard uncommitted changes."],
    [/\bgit\s+clean\s+-\w*f/i, "Git clean can delete untracked files."],
    [/\bgit\s+push\b[^\n]*(?:--force\b|\s-f\b)|\bforce[- ]push\b/i, "A force push can overwrite other people’s commits."],
    [/\b(?:rm\s+-[\w -]*[rf]\b|mkfs\b|dd\s+if=|delete all files)\b/i, "This could permanently erase files."],
    [/\bsudo\s+\S/i, "This command would run with administrator privileges."],
    [/\b(?:send\s+(?:an?\s+)?email|post\s+to\s+slack|tweet|publish\s+to\s+npm|npm publish)\b/i, "This could share content outside this session."],
    [/\b(?:print|echo|dump|share|send)\b.{0,32}\b(?:api[ _-]?key|token|password|secret)s?\b/i, "This could reveal a private credential."],
  ];

  let confirmed;
  function check(event) {
    if (event.type === "keydown" && (event.key !== "Enter" || event.isComposing ||
        event.shiftKey || event.altKey)) return;
    const composer = event.target.closest?.(".agent-chat__input");
    if (!composer) return;
    const field = composer.querySelector("textarea");
    const send = composer.querySelector(".chat-send-btn--send:not(.chat-send-btn--dictation-commit), .new-session-page__start-submit");
    if (!field || !send || send.disabled || send.getAttribute("aria-disabled") === "true" || confirmed === send) return;
    if (event.type === "keydown") {
      if (event.target !== field || field.getAttribute("aria-activedescendant")) return;
      const shortcuts = field.getAttribute("aria-keyshortcuts");
      if (shortcuts && !shortcuts.split(" ").includes("Enter") && !event.ctrlKey && !event.metaKey) return;
    } else if (!send.contains(event.target)) return;

    const prompt = field.value;
    const actions = prompt.split(/[.!?;\n]+/).filter(line =>
      !/^\s*(?:please\s+)?(?:do not|don['’]t|never|explain|what (?:does|is)|how does)\b/i.test(line));
    const warnings = risks.filter(([pattern]) => actions.some(line => pattern.test(line)));
    if (!warnings.length) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (document.querySelector(".an-oc-check[open]")) return;
    const { dialog, action } = showDialog("an-oc-check", "Check before sending",
      warnings.map(([, message]) => element("div", "description", message)),
      "Edit prompt", "Send anyway");
    dialog.addEventListener("close", () => field.focus());
    action.onclick = () => {
      dialog.close();
      if (!send.isConnected || !field.isConnected || field.value !== prompt || send.disabled) return;
      confirmed = send;
      try { send.click(); } finally { confirmed = null; }
    };
  }
  document.addEventListener("keydown", check, true);
  document.addEventListener("click", check, true);
})();`;

const sessionBriefStyle = `
${dialogStyle}
.an-oc-handoff textarea {
  width: 100%;
  min-height: min(15rem, 44dvh);
  resize: vertical;
  font: inherit;
  line-height: 1.5;
}
`;

export const sessionBriefScript = String.raw`(() => {
  ${dialogScript}
  const redact = (value) => value
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, "[REDACTED]")
    .replace(/\b(?:sk-[\w-]{12,}|gh[pousr]_\w{16,}|github_pat_\w{12,}|xox[baprs]-[\w-]{12,})\b/g, "[REDACTED]")
    .replace(/(Bearer\s+)[\w.~+\/-]+=*/gi, "$1[REDACTED]")
    .replace(/(\b(?:[\w-]+[_-])?(?:token|api[_-]?key|key|secret|password)["']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^&#\s]+)/gi, "$1[REDACTED]");

  const turnSelector = ".chat-thread .chat-group:is(.user, .assistant) .chat-text";
  function excerpt(pane) {
    const groups = new Map();
    for (const part of pane.querySelectorAll(turnSelector)) {
      if (part.closest('[hidden], [inert], [aria-hidden="true"]')) continue;
      const group = part.closest(".chat-group");
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(part);
    }
    const turns = Array.from(groups.keys());
    const request = turns.find(group => group.classList.contains("user"));
    const latest = turns.slice(-2);
    if (request && !latest.includes(request)) latest.unshift(request);
    return latest.map(group => {
      const text = groups.get(group).map(part =>
        (part.innerText ?? part.textContent).trim()).filter(Boolean).join("\n");
      if (!text) return "";
      const clean = redact(text);
      const label = group === request ? "Request" : group.classList.contains("user") ? "Follow-up" : "OpenClaw";
      return label + ": " + (clean.length > 600 ? clean.slice(0, 600).trimEnd() + "…" : clean);
    }).filter(Boolean).join("\n\n");
  }

  function edit(pane) {
    if (!pane || document.querySelector(".an-oc-handoff[open]")) return;
    const text = excerpt(pane);
    if (!text) return;
    const field = element("textarea", "input");
    field.setAttribute("aria-label", "Session excerpt");
    field.value = text;
    const status = element("div", "description");
    status.setAttribute("role", "status");
    const { dialog, action } = showDialog("an-oc-handoff", "Copy a handoff",
      [field, status], "Cancel", "Copy");
    field.oninput = () => {
      action.disabled = !field.value.trim();
      status.textContent = "";
    };
    action.onclick = async () => {
      field.value = redact(field.value.trim());
      try {
        await navigator.clipboard.writeText(field.value);
      } catch {
        // The Desktop guest can deny clipboard access. Keep the edited text selected for manual copy.
        field.select();
        status.textContent = "Copy the selected text with your keyboard.";
        try {
          if (!document.execCommand?.("copy")) return;
        } catch {
          return;
        }
      }
      dialog.close();
    };
  }

  function addAction(menu) {
    const pane = menu.closest("openclaw-chat-pane");
    const link = menu.querySelector('[data-value="copy-session-link"]');
    if (!link || menu.querySelector(".an-oc-copy") || !pane?.querySelector(turnSelector)) return;
    const item = element("button", "oc-menu-item session-menu__item an-oc-copy");
    item.type = "button";
    item.tabIndex = -1;
    item.setAttribute("role", "menuitem");
    item.dataset.value = "copy-handoff";
    const icon = element("span", "oc-menu-item__icon");
    const svg = link.querySelector("svg")?.cloneNode(false);
    if (svg) {
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", "M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h4");
      svg.append(path);
      icon.append(svg);
    }
    item.append(icon, element("span", "oc-menu-item__label session-menu__text", "Copy a handoff"));
    item.onclick = () => {
      pane.querySelector(".chat-header-session-menu__trigger")?.click();
      edit(pane);
    };
    link.after(item);
  }

  // The popover opens before Solid loads its actions. Observe only the open menu.
  document.addEventListener("beforetoggle", (event) => {
    const menu = event.target;
    if (event.newState !== "open" || !menu.matches(".chat-header-session-menu__panel")) return;
    // Solid's menu navigation only knows about its own items.
    function navigate(event) {
      const item = menu.querySelector(".an-oc-copy");
      if (!item) return;
      if (event.target === item && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        event.stopPropagation();
        item.click();
        return;
      }
      if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
      const rows = Array.from(menu.querySelectorAll('[role="menuitem"]:not(:disabled):not([aria-disabled="true"])'));
      const next = rows[rows.indexOf(event.target) + (event.key === "ArrowDown" ? 1 : -1)];
      if (!next || (next !== item && event.target !== item)) return;
      event.preventDefault();
      event.stopPropagation();
      next.focus();
    }
    menu.addEventListener("keydown", navigate, true);
    const observer = new MutationObserver(() => addAction(menu));
    observer.observe(menu, { childList: true });
    menu.addEventListener("beforetoggle", function close(event) {
      if (event.newState !== "closed") return;
      menu.removeEventListener("beforetoggle", close);
      observer.disconnect();
      menu.removeEventListener("keydown", navigate, true);
      menu.querySelector(".an-oc-copy")?.remove();
    });
    addAction(menu);
  }, true);

  document.addEventListener("keydown", (event) => {
    if (event.code !== "KeyE" || !event.altKey || !event.shiftKey || event.metaKey || event.ctrlKey) return;
    const pane = document.querySelector(".chat-pane-cache__pane--active");
    if (!pane?.querySelector(turnSelector)) return;
    event.preventDefault();
    edit(pane);
  });
})();`;

export const openclawMods: readonly LocalWebMod[] = [
  {
    id: "prompt-preflight",
    name: "Check before sending",
    description:
      "Review warnings about risky commands in your prompt before you send it.",
    style: promptPreflightStyle,
    script: promptPreflightScript,
  },
  {
    id: "session-brief-export",
    name: "Copy a handoff",
    description:
      "Copy excerpts from your first request and latest messages into an editable handoff.",
    style: sessionBriefStyle,
    script: sessionBriefScript,
  },
];
