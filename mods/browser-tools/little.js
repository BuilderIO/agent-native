(() => {
  const STORAGE_WINDOWS_KEY = "agentNative.littleBrowser.windows";
  const STORAGE_SIZE_KEY = "agentNative.littleBrowser.size";
  const DEFAULT_SIZE = "standard";
  const SIZE_PRESETS = {
    compact: { label: "Compact (480 × 720)", width: 480, height: 720 },
    standard: { label: "Standard (720 × 840)", width: 720, height: 840 },
    wide: { label: "Wide (920 × 860)", width: 920, height: 860 },
  };

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function actionButton(label, action, fail, className) {
    const node = el("button", label, className);
    node.type = "button";
    node.addEventListener("click", () => {
      try {
        Promise.resolve(action()).catch(fail);
      } catch (error) {
        fail(error);
      }
    });
    return node;
  }

  function normalizeHttpUrl(raw) {
    if (typeof raw !== "string") return null;
    const trimmed = raw.trim();
    if (!trimmed || /\s/.test(trimmed)) return null;
    const hasScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed);
    let candidate = trimmed;
    if (!hasScheme) {
      if (
        !/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:[/:?#]|$)|^localhost(?::\d+)?(?:[/?#]|$)/.test(
          trimmed,
        )
      ) {
        return null;
      }
      candidate = `https://${trimmed}`;
    }
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
        return null;
      if (!parsed.hostname) return null;
      return parsed.href;
    } catch {
      return null;
    }
  }

  function safeHost(url) {
    try {
      return new URL(url).hostname;
    } catch {
      return url || "";
    }
  }

  function getSizePreset(key) {
    return Object.hasOwn(SIZE_PRESETS, key)
      ? SIZE_PRESETS[key]
      : SIZE_PRESETS[DEFAULT_SIZE];
  }

  async function readStorage(browser, key, fallback) {
    if (!browser?.storage?.local) return fallback;
    try {
      const result = await browser.storage.local.get(key);
      return result && Object.hasOwn(result, key) ? result[key] : fallback;
    } catch {
      return fallback;
    }
  }

  async function writeStorage(browser, key, value) {
    if (!browser?.storage?.local) return;
    try {
      await browser.storage.local.set({ [key]: value });
    } catch {
      // Non-fatal: window operations continue even if storage quota/access fails.
    }
  }

  async function loadTrackedMap(browser) {
    const raw = await readStorage(browser, STORAGE_WINDOWS_KEY, null);
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
      return Object.create(null);
    const cleaned = Object.create(null);
    for (const [id, entry] of Object.entries(raw)) {
      if (!/^\d+$/.test(id) || !entry || typeof entry !== "object") continue;
      cleaned[id] = {
        sourceWindowId:
          typeof entry.sourceWindowId === "number" &&
          Number.isInteger(entry.sourceWindowId)
            ? entry.sourceWindowId
            : null,
        createdAt: typeof entry.createdAt === "number" ? entry.createdAt : 0,
      };
    }
    return cleaned;
  }

  async function recordTrackedWindow(browser, windowId, sourceWindowId) {
    if (typeof windowId !== "number" || !Number.isInteger(windowId)) return;
    const map = await loadTrackedMap(browser);
    map[String(windowId)] = {
      sourceWindowId:
        typeof sourceWindowId === "number" && Number.isInteger(sourceWindowId)
          ? sourceWindowId
          : null,
      createdAt: Date.now(),
    };
    await writeStorage(browser, STORAGE_WINDOWS_KEY, map);
  }

  async function untrackWindow(browser, windowId) {
    const map = await loadTrackedMap(browser);
    if (!Object.hasOwn(map, String(windowId))) return;
    delete map[String(windowId)];
    await writeStorage(browser, STORAGE_WINDOWS_KEY, map);
  }

  async function listTrackedLittleWindows(browser) {
    const tracked = await loadTrackedMap(browser);
    const trackedIds = Object.keys(tracked);
    if (trackedIds.length === 0) return { windows: [], tracked };
    const allPopups = await browser.windows.getAll({
      windowTypes: ["popup"],
      populate: true,
    });
    const liveById = new Map();
    for (const win of allPopups) {
      if (
        !win ||
        win.incognito ||
        win.type !== "popup" ||
        typeof win.id !== "number"
      )
        continue;
      liveById.set(String(win.id), win);
    }
    const liveTracked = [];
    let pruned = false;
    for (const id of trackedIds) {
      const win = liveById.get(id);
      if (win) {
        liveTracked.push({ win, meta: tracked[id] });
      } else {
        delete tracked[id];
        pruned = true;
      }
    }
    if (pruned) {
      await writeStorage(browser, STORAGE_WINDOWS_KEY, tracked);
    }
    liveTracked.sort(
      (a, b) => (b.meta.createdAt || 0) - (a.meta.createdAt || 0),
    );
    return { windows: liveTracked, tracked };
  }

  function computeWindowPosition(anchorWin, width, height) {
    if (
      !anchorWin ||
      typeof anchorWin.left !== "number" ||
      typeof anchorWin.top !== "number" ||
      typeof anchorWin.width !== "number" ||
      typeof anchorWin.height !== "number"
    ) {
      return {};
    }
    const left = Math.max(
      0,
      Math.round(anchorWin.left + (anchorWin.width - width) / 2),
    );
    const top = Math.max(
      0,
      Math.round(anchorWin.top + (anchorWin.height - height) / 2),
    );
    return { left, top };
  }

  async function getCurrentWindowSafe(browser, tab) {
    try {
      if (typeof tab?.windowId === "number") {
        return await browser.windows.get(tab.windowId, { populate: true });
      }
      if (typeof browser.windows.getCurrent === "function") {
        return await browser.windows.getCurrent({ populate: true });
      }
    } catch {
      return null;
    }
    return null;
  }

  async function findTargetFullWindow(
    browser,
    preferredWindowId,
    excludeWindowId,
  ) {
    const normalWindows = await browser.windows.getAll({
      windowTypes: ["normal"],
    });
    const eligible = normalWindows.filter(
      (win) =>
        win &&
        !win.incognito &&
        win.type === "normal" &&
        win.id !== excludeWindowId,
    );
    if (typeof preferredWindowId === "number") {
      const exact = eligible.find((win) => win.id === preferredWindowId);
      if (exact) return exact;
    }
    return eligible.find((win) => win.focused) ?? eligible[0] ?? null;
  }

  async function openPopupWindow(browser, options, sourceWindowId) {
    const created = await browser.windows.create({
      ...options,
      type: "popup",
      focused: true,
    });
    if (created && typeof created.id === "number") {
      await recordTrackedWindow(browser, created.id, sourceWindowId);
    }
    return created;
  }

  async function promoteTrackedWindow(
    browser,
    popupWindow,
    sourceWindowId,
    done,
  ) {
    const activeTab =
      (Array.isArray(popupWindow.tabs)
        ? (popupWindow.tabs.find((item) => item.active) ?? popupWindow.tabs[0])
        : null) ?? null;
    if (!activeTab || activeTab.incognito || typeof activeTab.id !== "number") {
      throw new Error(
        "Could not find an active page in this Little Browser window.",
      );
    }
    const targetNormal = await findTargetFullWindow(
      browser,
      sourceWindowId,
      popupWindow.id,
    );

    // 1. Prefer live tab move into an existing full window (preserves DOM/form/session state).
    if (targetNormal && typeof browser.tabs?.move === "function") {
      try {
        await browser.tabs.move(activeTab.id, {
          windowId: targetNormal.id,
          index: -1,
        });
        await browser.tabs.update(activeTab.id, { active: true });
        await browser.windows.update(targetNormal.id, { focused: true });
        await untrackWindow(browser, popupWindow.id);
        done("Promoted tab to your full window.");
        return;
      } catch {
        // Firefox restricts tabs.move between popup and normal windows; try live window creation next.
      }
    }

    // 2. Try live tab move into a new full window via tabId (preserves page state with no reload).
    try {
      await browser.windows.create({
        tabId: activeTab.id,
        type: "normal",
        focused: true,
      });
      await untrackWindow(browser, popupWindow.id);
      done("Promoted to a full window.");
      return;
    } catch {
      // Fall through to non-destructive copy only if live move is unsupported.
    }

    // 3. Reload fallback: NEVER close the original compact window or tab so unsaved state is preserved.
    const safeUrl = normalizeHttpUrl(activeTab.url);
    if (!safeUrl) {
      throw new Error("This page can’t be promoted automatically.");
    }
    if (targetNormal) {
      await browser.tabs.create({
        windowId: targetNormal.id,
        url: safeUrl,
        active: true,
      });
      await browser.windows.update(targetNormal.id, { focused: true });
    } else {
      await browser.windows.create({
        url: safeUrl,
        type: "normal",
        focused: true,
      });
    }
    done(
      "Opened a copy in a full window. The Little Browser window was left open so unsaved work isn’t lost.",
    );
  }

  async function openCopyInFullWindow(
    browser,
    popupWindow,
    sourceWindowId,
    done,
  ) {
    const activeTab =
      (Array.isArray(popupWindow.tabs)
        ? (popupWindow.tabs.find((item) => item.active) ?? popupWindow.tabs[0])
        : null) ?? null;
    const safeUrl = normalizeHttpUrl(activeTab?.url);
    if (!safeUrl) {
      throw new Error(
        "Only http and https pages can be opened as a copy in a full window.",
      );
    }
    const targetNormal = await findTargetFullWindow(
      browser,
      sourceWindowId,
      popupWindow.id,
    );
    if (targetNormal) {
      await browser.tabs.create({
        windowId: targetNormal.id,
        url: safeUrl,
        active: true,
      });
      await browser.windows.update(targetNormal.id, { focused: true });
    } else {
      await browser.windows.create({
        url: safeUrl,
        type: "normal",
        focused: true,
      });
    }
    done(
      "Opened a copy in a full window. This Little Browser window stays open.",
    );
  }

  async function little(api) {
    const browser = api?.browser ?? globalThis.browser ?? globalThis.chrome;
    const root = api?.root;
    const done = typeof api?.done === "function" ? api.done : () => {};
    const fail = typeof api?.fail === "function" ? api.fail : () => {};
    const tab = api?.tab;

    if (!root || typeof root.append !== "function") {
      fail(
        new Error("Little Browser could not attach to the popup container."),
      );
      return;
    }
    if (!browser?.windows?.create || !browser?.tabs?.create) {
      fail(
        new Error(
          "This browser does not expose window controls for Little Browser.",
        ),
      );
      return;
    }
    if (!tab || tab.incognito) {
      done("Open a regular browser window to use Little Browser.");
      return;
    }

    let selectedSizeKey = await readStorage(
      browser,
      STORAGE_SIZE_KEY,
      DEFAULT_SIZE,
    );
    if (!Object.hasOwn(SIZE_PRESETS, selectedSizeKey))
      selectedSizeKey = DEFAULT_SIZE;

    async function render() {
      const [currentWin, trackedState] = await Promise.all([
        getCurrentWindowSafe(browser, tab),
        listTrackedLittleWindows(browser),
      ]);
      if (!root.isConnected) return;
      root.replaceChildren();

      const currentTrackedEntry =
        currentWin &&
        currentWin.type === "popup" &&
        !currentWin.incognito &&
        typeof currentWin.id === "number"
          ? (trackedState.windows.find(
              (item) => item.win.id === currentWin.id,
            ) ?? null)
          : null;

      if (currentTrackedEntry) {
        root.append(
          el(
            "p",
            "You’re in a Little Browser window. Promote it back to a full window or open a copy without closing this window.",
            "muted",
          ),
        );
        const promoteBtn = actionButton(
          "Promote to full window",
          async () => {
            await promoteTrackedWindow(
              browser,
              currentTrackedEntry.win,
              currentTrackedEntry.meta.sourceWindowId,
              done,
            );
            if (root.isConnected) await render();
          },
          fail,
          "primary",
        );
        const copyToFullBtn = actionButton(
          "Open a copy in full window",
          () =>
            openCopyInFullWindow(
              browser,
              currentTrackedEntry.win,
              currentTrackedEntry.meta.sourceWindowId,
              done,
            ),
          fail,
        );
        root.append(promoteBtn, copyToFullBtn);
        promoteBtn.focus();
      } else {
        const currentUrl = normalizeHttpUrl(tab.url);
        const canPopOutCurrent = Boolean(
          currentUrl &&
          typeof tab.id === "number" &&
          (!currentWin || currentWin.type === "normal"),
        );

        const sizeRow = el("label", null, "row");
        const sizeLabel = el("small", "Window size");
        const sizeSelect = el("select");
        sizeSelect.setAttribute("aria-label", "Little Browser window size");
        for (const [key, preset] of Object.entries(SIZE_PRESETS)) {
          const opt = el("option", preset.label);
          opt.value = key;
          opt.selected = key === selectedSizeKey;
          sizeSelect.append(opt);
        }
        sizeSelect.addEventListener("change", () => {
          selectedSizeKey = Object.hasOwn(SIZE_PRESETS, sizeSelect.value)
            ? sizeSelect.value
            : DEFAULT_SIZE;
          writeStorage(browser, STORAGE_SIZE_KEY, selectedSizeKey).catch(
            () => {},
          );
        });
        sizeRow.append(sizeLabel, sizeSelect);

        const currentActions = el("div", null, "row");
        const moveCurrentBtn = actionButton(
          "Move current tab",
          async () => {
            if (!canPopOutCurrent) {
              done("Open an http or https page in a normal window to move it.");
              return;
            }
            const preset = getSizePreset(selectedSizeKey);
            const pos = computeWindowPosition(
              currentWin,
              preset.width,
              preset.height,
            );
            try {
              await openPopupWindow(
                browser,
                {
                  tabId: tab.id,
                  width: preset.width,
                  height: preset.height,
                  ...pos,
                },
                currentWin?.id ?? tab.windowId ?? null,
              );
              done("Moved current tab into Little Browser.");
            } catch {
              // Never fall back to reloading and closing the original tab.
              fail(
                new Error(
                  "Couldn’t move this tab without reloading it. Use “Open a copy” to keep this tab intact.",
                ),
              );
            }
          },
          fail,
          "primary",
        );
        moveCurrentBtn.disabled = !canPopOutCurrent;

        const copyCurrentBtn = actionButton(
          "Open a copy",
          async () => {
            if (!currentUrl) {
              done(
                "Only http and https pages can be opened in Little Browser.",
              );
              return;
            }
            const preset = getSizePreset(selectedSizeKey);
            const pos = computeWindowPosition(
              currentWin,
              preset.width,
              preset.height,
            );
            await openPopupWindow(
              browser,
              {
                url: currentUrl,
                width: preset.width,
                height: preset.height,
                ...pos,
              },
              currentWin?.id ?? tab.windowId ?? null,
            );
            done(
              "Opened a copy in Little Browser. Your original tab stayed open.",
            );
            if (root.isConnected) await render();
          },
          fail,
        );
        copyCurrentBtn.disabled = !currentUrl;

        currentActions.append(moveCurrentBtn, copyCurrentBtn);
        root.append(sizeRow, currentActions);

        const form = el("form", null, "stack");
        const urlInput = el("input");
        urlInput.type = "url";
        urlInput.placeholder = "Open a link (https://example.com)";
        urlInput.setAttribute("aria-label", "Link URL for Little Browser");
        urlInput.autocomplete = "off";
        urlInput.spellcheck = false;

        const openLinkBtn = el("button", "Open link in Little Browser");
        openLinkBtn.type = "submit";

        form.addEventListener("submit", (event) => {
          event.preventDefault();
          const normalized = normalizeHttpUrl(urlInput.value);
          if (!normalized) {
            done("Enter a valid http or https link.");
            urlInput.focus();
            return;
          }
          const preset = getSizePreset(selectedSizeKey);
          const pos = computeWindowPosition(
            currentWin,
            preset.width,
            preset.height,
          );
          openPopupWindow(
            browser,
            {
              url: normalized,
              width: preset.width,
              height: preset.height,
              ...pos,
            },
            currentWin?.id ?? tab.windowId ?? null,
          )
            .then(async () => {
              urlInput.value = "";
              done(`Opened ${safeHost(normalized)} in Little Browser.`);
              if (root.isConnected) await render();
            })
            .catch(fail);
        });
        form.append(urlInput, openLinkBtn);
        root.append(form);

        if (!currentUrl) {
          root.append(
            el(
              "p",
              "Internal browser pages can’t be moved; enter an http or https link above.",
              "muted",
            ),
          );
        }

        if (canPopOutCurrent) {
          moveCurrentBtn.focus();
        } else {
          urlInput.focus();
        }
      }

      const otherLittleWindows = trackedState.windows.filter(
        (item) =>
          !currentTrackedEntry || item.win.id !== currentTrackedEntry.win.id,
      );
      if (otherLittleWindows.length > 0) {
        root.append(el("h2", "Open Little Browser windows"));
        const list = el("div", null, "list");
        for (const { win, meta } of otherLittleWindows) {
          const active =
            (Array.isArray(win.tabs)
              ? (win.tabs.find((t) => t.active) ?? win.tabs[0])
              : null) ?? null;
          const label =
            active?.title ||
            (active?.url ? safeHost(active.url) : "Little Browser");
          const host = active?.url ? safeHost(active.url) : "";
          const row = el("div", null, "row");
          const focusBtn = actionButton(
            "",
            async () => {
              await browser.windows.update(win.id, { focused: true });
              done(`Focused ${label}.`);
            },
            fail,
            "command",
          );
          focusBtn.style.flex = "1";
          focusBtn.append(el("span", label));
          if (host) focusBtn.append(el("small", host));

          const promoteRowBtn = actionButton(
            "Promote",
            async () => {
              await promoteTrackedWindow(
                browser,
                win,
                meta.sourceWindowId ?? currentWin?.id ?? null,
                done,
              );
              if (root.isConnected) await render();
            },
            fail,
          );
          row.append(focusBtn, promoteRowBtn);
          list.append(row);
        }
        root.append(list);
      }
    }

    await render();
  }

  const tools = (globalThis.browserTools ??= Object.create(null));
  tools.little = little;
})();
