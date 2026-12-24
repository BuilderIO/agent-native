(() => {
  const browser = globalThis.browser ?? globalThis.chrome;
  const tools = globalThis.browserTools;
  const enabled = globalThis.browserToolsEnabled;
  const root = document.querySelector("#root");
  const title = document.querySelector("h1");
  const backButton = document.querySelector("#back");
  const status = document.querySelector("#status");
  const zen = Boolean(browser.runtime.getManifest().sidebar_action);
  const chat = "https://labs.agent-native.com/";
  const done = (message) => {
    status.textContent = message;
  };
  const fail = (error) =>
    done(
      typeof error === "string"
        ? error
        : error?.message || "Couldn't complete that action. Try again.",
    );
  function isEnabled(key) {
    if (!enabled || typeof enabled !== "object") return true;
    return enabled[key] !== false;
  }
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(label, action, className) {
    const node = element("button", label, className);
    node.addEventListener("click", () => {
      try {
        Promise.resolve(action()).catch(fail);
      } catch (error) {
        fail(error);
      }
    });
    return node;
  }
  function screen(name, home = false) {
    root.replaceChildren();
    root.className = "stack";
    title.textContent = name;
    backButton.hidden = home;
    backButton.setAttribute("aria-label", "Back to commands");
    backButton.onclick = () => showCommands().catch(fail);
    done("");
  }
  function review(text, returnToTabs) {
    screen("Edit before sharing");
    if (returnToTabs) {
      backButton.setAttribute("aria-label", "Back to tabs");
      backButton.onclick = returnToTabs;
    }
    const field = element("textarea");
    field.setAttribute("aria-label", "Editable message");
    field.value = text.replace(/https?:\/\/[^\s<>()]+/gi, (value) => {
      try {
        const url = new URL(value);
        return url.origin + url.pathname;
      } catch {
        return value;
      }
    });
    const actions = element("div", null, "row actions");
    const copy = button(
      "Copy message",
      async () => {
        await navigator.clipboard.writeText(field.value);
        done("Copied. Paste into your chat to share.");
        openChat.hidden = false;
        beside.hidden = !zen || !browser.sidebarAction;
      },
      "primary",
    );
    const openChat = button(
      "Open chat",
      () => browser.tabs.create({ url: chat }),
      "quiet",
    );
    const beside = button("Side panel", openPanel, "quiet");
    openChat.hidden = beside.hidden = true;
    actions.append(beside, openChat, copy);
    root.append(
      element(
        "p",
        "Link parameters removed. Paste into chat to share.",
        "muted",
      ),
      field,
      actions,
    );
    field.focus();
  }
  function openPanel() {
    return browser.sidebarAction.open();
  }
  async function showCommands() {
    const showPalette = zen || isEnabled("commandCenter");
    screen(showPalette ? "Browser Command Center" : "Browser tools", true);
    const search = element("input");
    search.type = "search";
    search.placeholder = showPalette
      ? "Find a command or switch tabs"
      : "Find a command";
    search.setAttribute("aria-label", search.placeholder);
    const list = element("div", null, "list");
    root.append(search, list);
    search.focus();
    const tabs = await browser.tabs.query(
      showPalette
        ? { currentWindow: true }
        : { currentWindow: true, active: true },
    );
    if (!search.isConnected) return;
    const tab = tabs.find((item) => item.active);
    if (!tab || tab.incognito)
      return done("Open a regular browser window to use these tools.");
    const commands = [];
    function register(key, name, hint, aliases = "") {
      if (!isEnabled(key) || typeof tools[key] !== "function") return;
      commands.push([
        name,
        hint,
        () => {
          screen(name);
          const view = element("div", null, "stack");
          root.append(view);
          const returnToTabs = () => {
            screen(name);
            root.append(view);
            view.querySelector("input")?.focus();
          };
          return tools[key]({
            element,
            button,
            browser,
            root: view,
            tab,
            back: showCommands,
            backButton,
            done: (message) => {
              if (view.isConnected) done(message);
            },
            fail: (error) => {
              if (view.isConnected) fail(error);
            },
            review: (text) => {
              if (view.isConnected)
                review(text, key === "ask" ? returnToTabs : null);
            },
          });
        },
        aliases,
      ]);
    }
    register(
      "ask",
      zen ? "Ask across tabs" : "Compare selected tabs",
      zen
        ? "Choose pages and edit exactly what goes to your assistant."
        : "Put the tabs you choose into one question, and check the sources and wording before you share it.",
      "ask my tabs",
    );
    if (zen || isEnabled("redesign")) {
      register(
        "redesign",
        "Site reading styles",
        "Save a type size and contrast setting for one site.",
      );
    }
    if (zen) {
      if (browser.sidebarAction && isEnabled("splitView"))
        commands.push([
          "Agent Split View",
          "Open Agent-Native beside this page",
          openPanel,
        ]);
      register("lasso", "AI Lasso", "Draw around text to ask about it");
      register(
        "handle",
        "Handle with Agent",
        "Write a reply to a message or selection",
      );
      register("little", "Little Browser", "Open a compact window");
      register(
        "cleanup",
        "Archive idle tabs",
        "Close duplicate and idle tabs in one pass and restore them later.",
      );
      register(
        "snooze",
        "Snooze tabs",
        "Reopen this tab later or wake a snoozed tab.",
      );
      register(
        "linkScrolling",
        "Link scrolling",
        "Scroll two pages together in split view.",
      );
      register(
        "history",
        "Find a past visit",
        "Search your history for one site within a date range, from the keyboard.",
        "smart history",
      );
    }
    if (showPalette) {
      for (const item of tabs) {
        if (
          !item.active &&
          !item.incognito &&
          /^https?:/.test(item.url ?? "")
        ) {
          commands.push([
            item.title || item.url,
            new URL(item.url).hostname,
            () => browser.tabs.update(item.id, { active: true }),
          ]);
        }
      }
    }
    function render() {
      list.replaceChildren();
      const words = search.value.toLowerCase().trim().split(/\s+/);
      for (const [name, hint, run, aliases = ""] of commands) {
        if (
          !words.every((word) =>
            (name + " " + hint + " " + aliases).toLowerCase().includes(word),
          )
        )
          continue;
        const row = button("", run, "command");
        row.append(element("span", name), element("small", hint));
        list.append(row);
      }
      if (!list.childElementCount)
        list.append(element("p", "No matches", "muted"));
    }
    search.oninput = render;
    search.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        list.querySelector("button")?.click();
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        list.querySelector("button")?.focus();
      }
    };
    list.onkeydown = (e) => {
      if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      (e.key === "ArrowUp"
        ? (e.target.previousElementSibling ?? search)
        : (e.target.nextElementSibling ?? list.firstElementChild)
      )?.focus();
    };
    render();
    if (!showPalette && commands.length === 1) await commands[0][2]();
  }
  if (location.hash === "#review") {
    browser.runtime
      .sendMessage({ type: "take-selection" })
      .then((text) => {
        if (text) review(text);
        else
          done("This selection expired. Select it again on the original page.");
      })
      .catch(fail);
  } else showCommands().catch(fail);
})();
