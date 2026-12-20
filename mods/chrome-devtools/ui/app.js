(function () {
  const form = document.getElementById("connect-form");
  const urlInput = document.getElementById("url-input");
  const connectBtn = document.getElementById("connect-btn");
  const errorEl = document.getElementById("error-message");
  const toolbar = document.getElementById("toolbar");
  const toolbarUrl = document.getElementById("toolbar-url");
  const connectShell = document.getElementById("connect-shell");
  const windowBanner = document.getElementById("window-banner");
  const windowUrl = document.getElementById("window-url");
  const barDockBtn = document.getElementById("bar-dock-btn");
  const barReloadBtn = document.getElementById("bar-reload-btn");
  const barDisconnectBtn = document.getElementById("bar-disconnect-btn");
  const windowReloadBtn = document.getElementById("window-reload-btn");
  const windowDisconnectBtn = document.getElementById("window-disconnect-btn");
  const viewportGroup = document.getElementById("viewport-group");
  const viewportCheckBtn = document.getElementById("viewport-check-btn");
  const viewportButtons = Array.from(
    document.querySelectorAll("[data-viewport]"),
  );
  const quickPortsRow = document.getElementById("quick-ports-row");
  const presetButtons = Array.from(
    document.querySelectorAll("[data-preset-url]"),
  );

  let currentState = {
    connected: false,
    presentation: "tab",
    dockMode: "right",
    activeUrl: null,
    lastUrl: "",
    enabledMods: [],
    viewport: "desktop",
  };
  let busy = false;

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
    barDockBtn.disabled = nextBusy;
    barReloadBtn.disabled = nextBusy;
    barDisconnectBtn.disabled = nextBusy;
    windowReloadBtn.disabled = nextBusy;
    windowDisconnectBtn.disabled = nextBusy;
    for (const btn of viewportButtons) btn.disabled = nextBusy;
    viewportCheckBtn.disabled = nextBusy;
    connectBtn.textContent = nextBusy ? "Opening..." : "Open DevTools";
  }

  function hasMod(state, modId) {
    return (
      Array.isArray(state.enabledMods) && state.enabledMods.includes(modId)
    );
  }

  function render(state) {
    currentState = state;
    if (state.lastUrl && !urlInput.value) {
      urlInput.value = state.lastUrl;
    }
    const dockRadio = form.querySelector(
      `input[name="dockMode"][value="${state.dockMode}"]`,
    );
    if (dockRadio) dockRadio.checked = true;

    quickPortsRow.hidden = !hasMod(state, "quick-ports");
    const activeUrlValue = urlInput.value.trim().replace(/\/$/, "");
    for (const btn of presetButtons) {
      btn.dataset.active = String(btn.dataset.presetUrl === activeUrlValue);
    }

    const showBar = state.connected && state.presentation === "tab";
    document.body.dataset.mode = showBar ? "bar" : "connect";
    toolbar.hidden = !showBar;
    connectShell.hidden = showBar;

    if (showBar) {
      toolbarUrl.title = "";
      toolbarUrl.classList.remove("has-issue");
      toolbarUrl.textContent = state.activeUrl || "";
      barDockBtn.textContent =
        state.dockMode === "right" ? "Dock bottom" : "Dock right";
      const showViewport = hasMod(state, "responsive-bar");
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

    const showWindowBanner = state.connected && state.presentation === "window";
    windowBanner.hidden = !showWindowBanner;
    if (showWindowBanner) {
      windowUrl.textContent = state.activeUrl || "";
    }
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

  async function refreshState() {
    try {
      const state = await api("/api/state");
      render(state);
    } catch {
      // Ignore transient refresh failures while closing.
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    showError("");
    const url = urlInput.value.trim();
    const dockMode =
      form.querySelector('input[name="dockMode"]:checked')?.value || "right";
    const presentation =
      form.querySelector('input[name="presentation"]:checked')?.value || "tab";
    setBusy(true);
    try {
      const state = await api("/api/connect", { url, dockMode, presentation });
      render(state);
    } catch (error) {
      showError(
        error instanceof Error ? error.message : "Could not open DevTools.",
      );
    } finally {
      setBusy(false);
    }
  });

  for (const btn of presetButtons) {
    btn.addEventListener("click", () => {
      urlInput.value = btn.dataset.presetUrl || "";
      urlInput.focus();
      render(currentState);
    });
  }

  viewportCheckBtn.addEventListener("click", async () => {
    if (busy) return;
    showError("");
    setBusy(true);
    try {
      const result = await api("/api/viewport-check", {});
      render(result);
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
        render(state);
      } catch (error) {
        showError(
          error instanceof Error ? error.message : "Could not change viewport.",
        );
      } finally {
        setBusy(false);
      }
    });
  }

  async function disconnect() {
    if (busy) return;
    showError("");
    setBusy(true);
    try {
      const state = await api("/api/disconnect", {});
      render(state);
    } catch (error) {
      showError(
        error instanceof Error ? error.message : "Could not disconnect.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function reloadTarget() {
    if (busy) return;
    setBusy(true);
    try {
      const state = await api("/api/reload", {});
      render(state);
    } catch (error) {
      showError(
        error instanceof Error ? error.message : "Could not reload page.",
      );
    } finally {
      setBusy(false);
    }
  }

  barDockBtn.addEventListener("click", async () => {
    if (busy) return;
    const nextDock = currentState.dockMode === "right" ? "bottom" : "right";
    setBusy(true);
    try {
      const state = await api("/api/dock", { dockMode: nextDock });
      render(state);
    } catch (error) {
      showError(
        error instanceof Error
          ? error.message
          : "Could not change dock position.",
      );
    } finally {
      setBusy(false);
    }
  });

  barReloadBtn.addEventListener("click", reloadTarget);
  windowReloadBtn.addEventListener("click", reloadTarget);
  barDisconnectBtn.addEventListener("click", disconnect);
  windowDisconnectBtn.addEventListener("click", disconnect);

  window.addEventListener("focus", refreshState);
  void refreshState();
})();
