(function () {
  const form = document.getElementById("connect-form");
  const urlInput = document.getElementById("url-input");
  const connectBtn = document.getElementById("connect-btn");
  const errorEl = document.getElementById("error-message");
  const toolbar = document.getElementById("toolbar");
  const toolbarUrl = document.getElementById("toolbar-url");
  const toolbarStories = document.getElementById("toolbar-stories");
  const storySelect = document.getElementById("story-jump-select");
  const viewportGroup = document.getElementById("viewport-group");
  const viewportCheckBtn = document.getElementById("viewport-check-btn");
  const viewportButtons = Array.from(
    document.querySelectorAll("[data-viewport]"),
  );
  const connectShell = document.getElementById("connect-shell");
  const barReloadBtn = document.getElementById("bar-reload-btn");
  const barDisconnectBtn = document.getElementById("bar-disconnect-btn");
  const starterDetails = document.getElementById("starter-details");
  const starterTabs = document.getElementById("starter-tabs");
  const starterCode = document.getElementById("starter-code");
  const copyStoryBtn = document.getElementById("copy-story-btn");

  let busy = false;
  let stories = [];
  let selectedIndex = 0;

  function showError(message) {
    if (!message) {
      errorEl.textContent = "";
      errorEl.hidden = true;
      return;
    }
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  function setBusy(nextBusy) {
    busy = nextBusy;
    connectBtn.disabled = nextBusy;
    barReloadBtn.disabled = nextBusy;
    barDisconnectBtn.disabled = nextBusy;
    storySelect.disabled = nextBusy;
    for (const btn of viewportButtons) btn.disabled = nextBusy;
    viewportCheckBtn.disabled = nextBusy;
    connectBtn.textContent = nextBusy ? "Connecting..." : "Connect";
  }

  function hasMod(state, modId) {
    return (
      Array.isArray(state.enabledMods) && state.enabledMods.includes(modId)
    );
  }

  function renderStoryJump(state) {
    const list = Array.isArray(state.stories) ? state.stories : [];
    const showJump = hasMod(state, "story-jump") && list.length > 0;
    storySelect.hidden = !showJump;
    if (!showJump) {
      storySelect.textContent = "";
      return;
    }
    storySelect.textContent = "";
    for (const entry of list) {
      const option = document.createElement("option");
      option.value = entry.id;
      option.textContent = `${entry.title} · ${entry.name}`;
      if (state.activeStoryId && entry.id === state.activeStoryId) {
        option.selected = true;
      }
      storySelect.appendChild(option);
    }
  }

  function renderState(state) {
    if (state.lastUrl && !urlInput.value) {
      urlInput.value = state.lastUrl;
    }
    const connected = Boolean(state.connected && state.activeUrl);
    document.body.dataset.mode = connected ? "bar" : "connect";
    toolbar.hidden = !connected;
    connectShell.hidden = connected;
    if (connected) {
      toolbarUrl.title = "";
      toolbarUrl.classList.remove("has-issue");
      toolbarUrl.textContent = state.activeUrl;
      if (typeof state.storyCount === "number" && state.storyCount > 0) {
        toolbarStories.textContent = `${state.storyCount} ${state.storyCount === 1 ? "story" : "stories"}`;
        toolbarStories.hidden = false;
      } else {
        toolbarStories.hidden = true;
      }
      renderStoryJump(state);
      const showViewport = hasMod(state, "viewport-bar");
      viewportGroup.hidden = !showViewport;
      if (showViewport) {
        const activeViewport = state.viewport || "desktop";
        for (const btn of viewportButtons) {
          btn.setAttribute(
            "aria-pressed",
            String(btn.dataset.viewport === activeViewport),
          );
        }
      }
    }
  }

  function renderStarterStories() {
    starterTabs.textContent = "";
    if (!stories.length) {
      starterDetails.hidden = true;
      return;
    }
    starterDetails.hidden = false;
    stories.forEach((story, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "starter-tab";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(index === selectedIndex));
      btn.textContent = story.filename;
      btn.addEventListener("click", () => {
        selectedIndex = index;
        renderStarterStories();
      });
      starterTabs.appendChild(btn);
    });
    starterCode.textContent = stories[selectedIndex]?.content || "";
  }

  async function api(path, body) {
    const init = body
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : { method: "GET" };
    const response = await fetch(path, init);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        typeof data.error === "string" ? data.error : "Request failed.",
      );
    }
    return data;
  }

  async function init() {
    try {
      const [state, starter] = await Promise.all([
        api("/api/state"),
        api("/api/starter-stories").catch(() => ({ stories: [] })),
      ]);
      renderState(state);
      stories = Array.isArray(starter.stories) ? starter.stories : [];
      renderStarterStories();
    } catch {
      // Ignore startup errors while closing.
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    showError("");
    const url = urlInput.value.trim();
    setBusy(true);
    try {
      const state = await api("/api/connect", { url });
      renderState(state);
    } catch (error) {
      showError(
        error instanceof Error
          ? error.message
          : "Could not connect to Storybook.",
      );
    } finally {
      setBusy(false);
    }
  });

  storySelect.addEventListener("change", async () => {
    if (busy || !storySelect.value) return;
    setBusy(true);
    try {
      const state = await api("/api/story", { storyId: storySelect.value });
      renderState(state);
    } catch (error) {
      showError(
        error instanceof Error ? error.message : "Could not jump to story.",
      );
    } finally {
      setBusy(false);
    }
  });

  viewportCheckBtn.addEventListener("click", async () => {
    if (busy) return;
    showError("");
    setBusy(true);
    try {
      const result = await api("/api/viewport-check", {});
      renderState(result);
      const check = result.check || [];
      const bad = check.filter(
        (entry) => entry.checked && entry.overflowPx > 0,
      );
      const skipped = check.filter((entry) => !entry.checked);
      const widths = [...new Set(check.map((entry) => entry.width))];
      toolbarUrl.title = "";
      toolbarUrl.classList.remove("has-issue");
      if (bad.length > 0) {
        toolbarUrl.textContent = bad
          .map(
            (entry) =>
              "Overflows " + entry.overflowPx + "px at " + entry.width + "px",
          )
          .join(", ");
        toolbarUrl.title = bad
          .flatMap((entry) =>
            entry.offenders.map(
              (o) =>
                entry.width + "px: " + o.selector + " +" + o.overflowPx + "px",
            ),
          )
          .join("\n");
        toolbarUrl.classList.add("has-issue");
      } else if (skipped.length > 0) {
        toolbarUrl.textContent = "Couldn't check: " + skipped[0].reason;
        toolbarUrl.title = skipped
          .map((entry) => entry.width + "px: " + entry.reason)
          .join("\n");
      } else {
        toolbarUrl.textContent =
          "Fits at " +
          widths.slice(0, -1).join(", ") +
          (widths.length > 1 ? " and " : "") +
          widths[widths.length - 1] +
          "px";
      }
    } catch (error) {
      showError(
        error instanceof Error ? error.message : "Could not check layout.",
      );
    } finally {
      setBusy(false);
    }
  });

  for (const btn of viewportButtons) {
    btn.addEventListener("click", async () => {
      if (busy) return;
      const viewport = btn.dataset.viewport || "desktop";
      setBusy(true);
      try {
        const state = await api("/api/viewport", { viewport });
        renderState(state);
      } catch (error) {
        showError(
          error instanceof Error ? error.message : "Could not change viewport.",
        );
      } finally {
        setBusy(false);
      }
    });
  }

  barReloadBtn.addEventListener("click", async () => {
    if (busy) return;
    setBusy(true);
    try {
      const state = await api("/api/reload", {});
      renderState(state);
    } catch (error) {
      showError(
        error instanceof Error ? error.message : "Could not reload Storybook.",
      );
    } finally {
      setBusy(false);
    }
  });

  barDisconnectBtn.addEventListener("click", async () => {
    if (busy) return;
    showError("");
    setBusy(true);
    try {
      const state = await api("/api/disconnect", {});
      renderState(state);
    } catch (error) {
      showError(
        error instanceof Error ? error.message : "Could not disconnect.",
      );
    } finally {
      setBusy(false);
    }
  });

  copyStoryBtn.addEventListener("click", async () => {
    const active = stories[selectedIndex];
    if (!active) return;
    try {
      await navigator.clipboard.writeText(active.content);
      copyStoryBtn.textContent = "Copied";
      setTimeout(() => {
        copyStoryBtn.textContent = "Copy";
      }, 1400);
    } catch {
      copyStoryBtn.textContent = "Select to copy";
      setTimeout(() => {
        copyStoryBtn.textContent = "Copy";
      }, 1400);
    }
  });

  void init();
})();
