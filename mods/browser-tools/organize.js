(function () {
  "use strict";

  const ARCHIVE_STORAGE_KEY = "browserTools.tabCleanup.archive";
  const DEFAULT_INACTIVE_MS = 24 * 60 * 60 * 1000;
  const MAX_HISTORY_FETCH = 200;
  const MAX_HISTORY_RENDER = 50;

  const INACTIVE_THRESHOLDS = [
    { id: "1h", label: "1h", ms: 60 * 60 * 1000 },
    { id: "24h", label: "24h", ms: 24 * 60 * 60 * 1000 },
    { id: "7d", label: "7d", ms: 7 * 24 * 60 * 60 * 1000 },
    { id: "30d", label: "30d", ms: 30 * 24 * 60 * 60 * 1000 },
  ];

  const DIRTY_HOSTS = new Set([
    "meet.google.com",
    "forms.google.com",
    "docs.google.com",
    "sheets.google.com",
    "slides.google.com",
    "teams.microsoft.com",
    "app.gather.town",
  ]);

  const DIRTY_PATH_RE =
    /(?:^|\/)(?:compose|new|edit|editor|draft|drafts|checkout|cart|payment|billing|signin|login|oauth|authorize|sso|verify|2fa|submit|wizard)(?:\/|$)/i;
  const DIRTY_QUERY_HASH_RE =
    /[?&#](?:compose|draft|eventedit|mode=edit|action=edit|editing=1|editing=true)(?:=|&|#|$)/i;
  const UNSAVED_TITLE_RE = /^(?:[*●•]\s)|(?:\bunsaved\b)/i;
  const TRUNCATE_STYLE = {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  };
  const SPLIT_ROW_STYLE = {
    alignItems: "center",
    justifyContent: "space-between",
  };

  function notifyDone(api, message) {
    if (api && typeof api.done === "function") {
      api.done(message);
    }
  }

  function notifyFail(api, error) {
    if (api && typeof api.fail === "function") {
      api.fail(formatError(error, "Unexpected error."));
    }
  }

  function formatError(err, fallback) {
    if (typeof err === "string" && err.trim()) return err.trim();
    if (err && typeof err.message === "string" && err.message.trim())
      return err.message.trim();
    return fallback;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function createEl(doc, tag, props, children) {
    const node = doc.createElement(tag);
    if (props) {
      if (props.className) node.className = props.className;
      if (props.text !== undefined) node.textContent = String(props.text);
      if (props.type) node.type = props.type;
      if (props.value !== undefined) node.value = props.value;
      if (props.placeholder) node.placeholder = props.placeholder;
      if (props.checked !== undefined) node.checked = Boolean(props.checked);
      if (props.disabled !== undefined) node.disabled = Boolean(props.disabled);
      if (props.attrs) {
        for (const [key, val] of Object.entries(props.attrs)) {
          if (val !== undefined && val !== null) {
            node.setAttribute(key, String(val));
          }
        }
      }
      if (props.style) {
        for (const [key, val] of Object.entries(props.style)) {
          node.style[key] = val;
        }
      }
      if (props.on) {
        for (const [eventName, handler] of Object.entries(props.on)) {
          node.addEventListener(eventName, handler);
        }
      }
    }
    if (children) {
      for (const child of children) {
        if (child) node.appendChild(child);
      }
    }
    return node;
  }

  function parseSafeHttpUrl(rawUrl) {
    if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
        return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function formatHost(rawUrl) {
    const parsed = parseSafeHttpUrl(rawUrl);
    if (!parsed) return "";
    return parsed.hostname.replace(/^www\./i, "");
  }

  function canonicalizeUrl(rawUrl) {
    const parsed = parseSafeHttpUrl(rawUrl);
    if (!parsed) return null;
    const pathname = parsed.pathname || "/";
    const hash =
      parsed.hash.startsWith("#/") || parsed.hash.startsWith("#!")
        ? parsed.hash
        : "";
    return `${parsed.origin}${pathname}${parsed.search}${hash}`;
  }

  function duplicateKey(tab) {
    const canonical = canonicalizeUrl(tab.url);
    if (!canonical) return null;
    const container =
      typeof tab.cookieStoreId === "string" ? tab.cookieStoreId : "";
    return `${container}\0${canonical}`;
  }

  function formatRelativeAge(ageMs) {
    if (typeof ageMs !== "number" || !Number.isFinite(ageMs) || ageMs < 0)
      return "";
    const minutes = Math.floor(ageMs / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    return `${days}d`;
  }

  function formatTimestamp(ms, now) {
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return "";
    const diff = now - ms;
    if (diff >= 0 && diff < 24 * 60 * 60 * 1000) {
      const age = formatRelativeAge(diff);
      return age === "just now" ? "just now" : `${age} ago`;
    }
    const d = new Date(ms);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function getDirtyRiskReason(tab, parsedUrl) {
    if (tab.dirty === true) return "unsaved changes";
    if (tab.attention === true) return "needs attention";
    if (
      tab.sharingState &&
      (tab.sharingState.camera ||
        tab.sharingState.microphone ||
        tab.sharingState.screen)
    ) {
      return "sharing media";
    }
    if (tab.status === "loading") return "page loading";
    if (
      typeof tab.title === "string" &&
      UNSAVED_TITLE_RE.test(tab.title.trim())
    ) {
      return "possible unsaved changes";
    }
    if (parsedUrl) {
      const host = parsedUrl.hostname.toLowerCase();
      if (DIRTY_HOSTS.has(host)) return "live editor or call";
      if (
        (host === "zoom.us" || host.endsWith(".zoom.us")) &&
        /^\/(?:wc|j)\//i.test(parsedUrl.pathname)
      ) {
        return "live meeting";
      }
      if (
        DIRTY_PATH_RE.test(parsedUrl.pathname) ||
        DIRTY_QUERY_HASH_RE.test(`${parsedUrl.search}${parsedUrl.hash}`)
      ) {
        return "active form or editor";
      }
    }
    return null;
  }

  function getProtectionReason(tab, activeTabId) {
    if (!tab || typeof tab.id !== "number") return "unavailable";
    if (tab.incognito === true) return "private";
    if (
      tab.active === true ||
      (typeof activeTabId === "number" && tab.id === activeTabId)
    ) {
      return "active";
    }
    if (tab.pinned === true) return "pinned";
    if (tab.audible === true) return "audible";
    const parsedUrl = parseSafeHttpUrl(tab.url);
    if (!parsedUrl) return "internal page";
    const dirtyReason = getDirtyRiskReason(tab, parsedUrl);
    if (dirtyReason) return dirtyReason;
    return null;
  }

  function keeperRank(protectionReason) {
    if (protectionReason === "active") return 4;
    if (protectionReason === "pinned") return 3;
    if (protectionReason === "audible") return 2;
    if (protectionReason !== null) return 1;
    return 0;
  }

  function compareKeepers(a, b) {
    if (a.rank !== b.rank) return b.rank - a.rank;
    const aTime =
      typeof a.tab.lastAccessed === "number" ? a.tab.lastAccessed : -1;
    const bTime =
      typeof b.tab.lastAccessed === "number" ? b.tab.lastAccessed : -1;
    if (aTime !== bTime) return bTime - aTime;
    const aIndex =
      typeof a.tab.index === "number" ? a.tab.index : Number.MAX_SAFE_INTEGER;
    const bIndex =
      typeof b.tab.index === "number" ? b.tab.index : Number.MAX_SAFE_INTEGER;
    if (aIndex !== bIndex) return aIndex - bIndex;
    return a.tab.id - b.tab.id;
  }

  function analyzeTabs(tabs, options) {
    const now = options.now;
    const inactiveMs = options.inactiveMs;
    const activeTabId = options.activeTabId;
    const protectionById = new Map();
    const protectedTabs = [];
    const duplicateGroups = new Map();

    for (const tab of tabs) {
      const reason = getProtectionReason(tab, activeTabId);
      if (typeof tab?.id === "number") {
        protectionById.set(tab.id, reason);
      }
      if (reason !== null) {
        protectedTabs.push({
          id: typeof tab?.id === "number" ? tab.id : null,
          title:
            (typeof tab?.title === "string" && tab.title.trim()) ||
            formatHost(tab?.url) ||
            (typeof tab?.url === "string" && tab.url) ||
            "Untitled tab",
          reason,
        });
      }
      if (!tab || typeof tab.id !== "number" || tab.incognito === true)
        continue;
      const key = duplicateKey(tab);
      if (!key) continue;
      let group = duplicateGroups.get(key);
      if (!group) {
        group = [];
        duplicateGroups.set(key, group);
      }
      group.push({ tab, rank: keeperRank(reason) });
    }

    const duplicateIds = new Set();
    for (const group of duplicateGroups.values()) {
      if (group.length < 2) continue;
      group.sort(compareKeepers);
      for (let i = 1; i < group.length; i += 1) {
        const entry = group[i];
        if (protectionById.get(entry.tab.id) === null) {
          duplicateIds.add(entry.tab.id);
        }
      }
    }

    const candidates = [];
    for (const tab of tabs) {
      if (!tab || typeof tab.id !== "number") continue;
      if (protectionById.get(tab.id) !== null) continue;
      const canonical = canonicalizeUrl(tab.url);
      if (!canonical) continue;

      const isDuplicate = duplicateIds.has(tab.id);
      const hasLastAccessed =
        typeof tab.lastAccessed === "number" &&
        Number.isFinite(tab.lastAccessed);
      const ageMs = hasLastAccessed
        ? Math.max(0, now - tab.lastAccessed)
        : null;
      const isInactive = ageMs !== null && ageMs >= inactiveMs;

      if (!isDuplicate && !isInactive) continue;

      const reasons = [];
      if (isDuplicate) reasons.push("duplicate");
      if (isInactive) reasons.push("inactive");

      candidates.push({
        id: tab.id,
        title:
          (typeof tab.title === "string" && tab.title.trim()) ||
          formatHost(tab.url),
        url: tab.url,
        canonicalUrl: canonical,
        host: formatHost(tab.url),
        lastAccessed: hasLastAccessed ? tab.lastAccessed : null,
        ageMs,
        cookieStoreId:
          typeof tab.cookieStoreId === "string" ? tab.cookieStoreId : null,
        isDuplicate,
        isInactive,
        reasons,
      });
    }

    candidates.sort((a, b) => {
      if (a.isDuplicate !== b.isDuplicate) return a.isDuplicate ? -1 : 1;
      if (a.isDuplicate && b.isDuplicate && a.canonicalUrl !== b.canonicalUrl) {
        return a.canonicalUrl.localeCompare(b.canonicalUrl);
      }
      const aTime =
        a.lastAccessed === null ? Number.MAX_SAFE_INTEGER : a.lastAccessed;
      const bTime =
        b.lastAccessed === null ? Number.MAX_SAFE_INTEGER : b.lastAccessed;
      if (aTime !== bTime) return aTime - bTime;
      return a.id - b.id;
    });

    return { candidates, protectedTabs, totalTabs: tabs.length };
  }

  function sanitizeArchive(raw) {
    if (!Array.isArray(raw)) return [];
    const batches = [];
    for (const item of raw) {
      if (!item || typeof item !== "object" || typeof item.id !== "string")
        continue;
      if (!Array.isArray(item.tabs)) continue;
      const cleanTabs = [];
      for (const entry of item.tabs) {
        if (!entry || typeof entry !== "object") continue;
        if (!parseSafeHttpUrl(entry.url)) continue;
        cleanTabs.push({
          title:
            (typeof entry.title === "string" && entry.title.trim()) ||
            formatHost(entry.url),
          url: entry.url,
          host: formatHost(entry.url),
          reasons: Array.isArray(entry.reasons)
            ? entry.reasons.filter((r) => typeof r === "string")
            : [],
          lastAccessed:
            typeof entry.lastAccessed === "number" &&
            Number.isFinite(entry.lastAccessed)
              ? entry.lastAccessed
              : null,
          cookieStoreId:
            typeof entry.cookieStoreId === "string"
              ? entry.cookieStoreId
              : null,
        });
      }
      if (cleanTabs.length === 0) continue;
      batches.push({
        id: item.id,
        createdAt:
          typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
            ? item.createdAt
            : 0,
        tabs: cleanTabs,
      });
    }
    return batches;
  }

  async function readArchive(browser) {
    if (!browser || !browser.storage || !browser.storage.local) return [];
    const stored = await browser.storage.local.get(ARCHIVE_STORAGE_KEY);
    return sanitizeArchive(stored ? stored[ARCHIVE_STORAGE_KEY] : null);
  }

  async function writeArchive(browser, batches) {
    if (!browser || !browser.storage || !browser.storage.local) {
      throw new Error("Local archive storage is unavailable.");
    }
    await browser.storage.local.set({ [ARCHIVE_STORAGE_KEY]: batches });
  }

  let batchCounter = 0;

  function createBatchId(now) {
    batchCounter += 1;
    return `batch-${now}-${batchCounter}`;
  }

  async function openRecoverableTab(browser, entry, active) {
    if (!parseSafeHttpUrl(entry.url)) {
      throw new Error("Refused to open non-HTTP URL.");
    }
    const createProps = { url: entry.url, active: Boolean(active) };
    if (entry.cookieStoreId && entry.cookieStoreId !== "firefox-default") {
      try {
        return await browser.tabs.create({
          ...createProps,
          cookieStoreId: entry.cookieStoreId,
        });
      } catch {
        return browser.tabs.create(createProps);
      }
    }
    return browser.tabs.create(createProps);
  }

  function formatCandidateReasons(candidate) {
    const parts = [];
    if (candidate.host) parts.push(candidate.host);
    if (candidate.isDuplicate) parts.push("Duplicate");
    if (candidate.isInactive) {
      const age = formatRelativeAge(candidate.ageMs);
      parts.push(age ? `Inactive ${age}` : "Inactive");
    }
    return parts.join(" · ");
  }

  function cleanup(api) {
    const browser = api && api.browser;
    const root = api && api.root;
    const doc = (root && root.ownerDocument) || document;
    const activeTabId =
      api && api.tab && typeof api.tab.id === "number" ? api.tab.id : null;

    let disposed = false;
    let archiveOpen = false;
    const back = () => {
      disposed = true;
      api.back?.();
    };
    if (api.backButton) api.backButton.onclick = back;
    let loadSeq = 0;
    let busy = false;
    let filter = "all";
    let inactiveMs = DEFAULT_INACTIVE_MS;
    let showProtected = false;
    let lastBatchId = null;
    let analysis = { candidates: [], protectedTabs: [], totalTabs: 0 };
    let selectedIds = new Set();
    let archiveBatches = [];
    let statusMessage = "";

    function getVisibleCandidates() {
      if (filter === "duplicates") {
        return analysis.candidates.filter((c) => c.isDuplicate);
      }
      if (filter === "inactive") {
        return analysis.candidates.filter((c) => c.isInactive);
      }
      return analysis.candidates;
    }

    function getVisibleSelected() {
      return getVisibleCandidates().filter((c) => selectedIds.has(c.id));
    }

    async function refresh(preserveSelection) {
      if (
        !browser ||
        !browser.tabs ||
        typeof browser.tabs.query !== "function"
      ) {
        statusMessage = "Tabs API is unavailable.";
        render();
        notifyFail(api, statusMessage);
        return;
      }
      const seq = ++loadSeq;
      try {
        const [rawTabs, archive] = await Promise.all([
          browser.tabs.query({ currentWindow: true }),
          readArchive(browser).catch(() => []),
        ]);
        if (disposed || seq !== loadSeq) return;
        const tabs = Array.isArray(rawTabs) ? rawTabs : [];
        const liveActive = tabs.find(
          (t) => t && t.active && typeof t.id === "number",
        );
        const nextActiveId = liveActive ? liveActive.id : activeTabId;
        analysis = analyzeTabs(tabs, {
          now: Date.now(),
          inactiveMs,
          activeTabId: nextActiveId,
        });
        archiveBatches = archive;
        if (lastBatchId && !archiveBatches.some((b) => b.id === lastBatchId)) {
          lastBatchId = null;
        }
        const nextCandidateIds = new Set(analysis.candidates.map((c) => c.id));
        if (preserveSelection) {
          const retained = new Set();
          for (const id of selectedIds) {
            if (nextCandidateIds.has(id)) retained.add(id);
          }
          selectedIds = retained;
        } else {
          selectedIds = nextCandidateIds;
        }
        render();
      } catch (err) {
        if (disposed || seq !== loadSeq) return;
        statusMessage = formatError(err, "Could not inspect open tabs.");
        render();
        notifyFail(api, statusMessage);
      }
    }

    async function archiveAndCloseSelected() {
      if (busy) return;
      const chosen = getVisibleSelected();
      if (chosen.length === 0) return;

      if (
        !browser ||
        !browser.storage ||
        !browser.storage.local ||
        typeof browser.storage.local.get !== "function" ||
        typeof browser.storage.local.set !== "function"
      ) {
        statusMessage =
          "Local archive storage is unavailable. No tabs were closed.";
        render();
        notifyFail(api, statusMessage);
        return;
      }
      if (!browser.tabs || typeof browser.tabs.remove !== "function") {
        statusMessage = "Tabs API cannot close tabs in this context.";
        render();
        notifyFail(api, statusMessage);
        return;
      }

      busy = true;
      render();
      try {
        const rawLiveTabs = await browser.tabs.query({ currentWindow: true });
        if (disposed) return;
        const liveTabs = Array.isArray(rawLiveTabs) ? rawLiveTabs : [];
        const liveById = new Map();
        let liveActiveId = activeTabId;
        for (const t of liveTabs) {
          if (t && typeof t.id === "number") {
            liveById.set(t.id, t);
            if (t.active) liveActiveId = t.id;
          }
        }

        const verified = [];
        let skippedCount = 0;
        for (const candidate of chosen) {
          const live = liveById.get(candidate.id);
          if (!live) {
            skippedCount += 1;
            continue;
          }
          if (getProtectionReason(live, liveActiveId) !== null) {
            skippedCount += 1;
            continue;
          }
          if (canonicalizeUrl(live.url) !== candidate.canonicalUrl) {
            skippedCount += 1;
            continue;
          }
          verified.push({
            id: live.id,
            title:
              (typeof live.title === "string" && live.title.trim()) ||
              candidate.title ||
              formatHost(live.url),
            url: live.url,
            host: formatHost(live.url),
            reasons: candidate.reasons,
            lastAccessed:
              typeof live.lastAccessed === "number"
                ? live.lastAccessed
                : candidate.lastAccessed,
            cookieStoreId:
              typeof live.cookieStoreId === "string"
                ? live.cookieStoreId
                : candidate.cookieStoreId,
          });
        }

        if (verified.length === 0) {
          busy = false;
          statusMessage =
            "Selected tabs changed or became protected. Review the updated list.";
          await refresh(false);
          notifyFail(api, statusMessage);
          return;
        }

        const now = Date.now();
        const batch = {
          id: createBatchId(now),
          createdAt: now,
          tabs: verified.map((entry) => ({
            title: entry.title,
            url: entry.url,
            host: entry.host,
            reasons: entry.reasons,
            lastAccessed: entry.lastAccessed,
            cookieStoreId: entry.cookieStoreId,
          })),
        };

        // Persist recovery URLs before closing any tab so failure never loses tabs.
        const currentArchive = await readArchive(browser);
        await writeArchive(browser, [batch, ...currentArchive]);

        await browser.tabs.remove(verified.map((entry) => entry.id));
        if (disposed) return;

        lastBatchId = batch.id;
        archiveOpen = false;
        busy = false;
        const countLabel =
          verified.length === 1 ? "1 tab" : `${verified.length} tabs`;
        statusMessage =
          skippedCount > 0
            ? `Archived and closed ${countLabel} (${skippedCount} skipped after safety check).`
            : `Archived and closed ${countLabel}.`;
        await refresh(false);
        notifyDone(api, skippedCount ? statusMessage : "");
      } catch (err) {
        if (disposed) return;
        busy = false;
        statusMessage = formatError(err, "Could not archive and close tabs.");
        await refresh(true);
        notifyFail(api, statusMessage);
      }
    }

    async function restoreFromArchive(batchId, singleIndex) {
      if (busy) return;
      if (
        !browser ||
        !browser.tabs ||
        typeof browser.tabs.create !== "function"
      ) {
        statusMessage = "Tabs API cannot restore tabs in this context.";
        render();
        notifyFail(api, statusMessage);
        return;
      }

      busy = true;
      render();
      try {
        const currentArchive = await readArchive(browser);
        const batchIndex = currentArchive.findIndex((b) => b.id === batchId);
        if (batchIndex < 0) {
          busy = false;
          archiveBatches = currentArchive;
          statusMessage = "Archive entry was already restored or removed.";
          render();
          return;
        }

        const batch = currentArchive[batchIndex];
        const targetIndices =
          typeof singleIndex === "number"
            ? singleIndex >= 0 && singleIndex < batch.tabs.length
              ? [singleIndex]
              : []
            : batch.tabs.map((_, idx) => idx);

        const restoredIndices = new Set();
        let failedCount = 0;
        for (const idx of targetIndices) {
          try {
            await openRecoverableTab(browser, batch.tabs[idx], false);
            restoredIndices.add(idx);
          } catch {
            failedCount += 1;
          }
        }

        const remainingTabs = batch.tabs.filter(
          (_, idx) => !restoredIndices.has(idx),
        );
        const nextArchive = [];
        for (let i = 0; i < currentArchive.length; i += 1) {
          if (i !== batchIndex) {
            nextArchive.push(currentArchive[i]);
          } else if (remainingTabs.length > 0) {
            nextArchive.push({ ...batch, tabs: remainingTabs });
          }
        }

        await writeArchive(browser, nextArchive);
        if (disposed) return;

        archiveBatches = nextArchive;
        if (lastBatchId === batchId && remainingTabs.length === 0) {
          lastBatchId = null;
        }
        busy = false;

        const restoredCount = restoredIndices.size;
        if (failedCount > 0) {
          statusMessage =
            restoredCount > 0
              ? `Restored ${restoredCount} tab(s); ${failedCount} failed and stayed in archive.`
              : `Could not restore ${failedCount} tab(s); URLs remain in archive.`;
          await refresh(true);
          notifyFail(api, statusMessage);
        } else {
          const label =
            restoredCount === 1
              ? "1 archived tab"
              : `${restoredCount} archived tabs`;
          statusMessage = `Restored ${label}.`;
          await refresh(true);
          notifyDone(api, statusMessage);
        }
      } catch (err) {
        if (disposed) return;
        busy = false;
        statusMessage = formatError(err, "Could not restore archived tabs.");
        render();
        notifyFail(api, statusMessage);
      }
    }

    async function removeArchiveBatch(batchId) {
      if (busy) return;
      busy = true;
      render();
      try {
        const currentArchive = await readArchive(browser);
        const nextArchive = currentArchive.filter((b) => b.id !== batchId);
        await writeArchive(browser, nextArchive);
        if (disposed) return;
        archiveBatches = nextArchive;
        if (lastBatchId === batchId) lastBatchId = null;
        busy = false;
        statusMessage = "Removed archive batch.";
        render();
        notifyDone(api, statusMessage);
      } catch (err) {
        if (disposed) return;
        busy = false;
        statusMessage = formatError(err, "Could not remove archive batch.");
        render();
        notifyFail(api, statusMessage);
      }
    }

    function render() {
      if (disposed || !root) return;
      clearNode(root);

      const now = Date.now();
      const visible = getVisibleCandidates();
      const lastBatch = lastBatchId
        ? archiveBatches.find((b) => b.id === lastBatchId) || null
        : null;

      const container = createEl(doc, "div", {
        className: "stack",
        attrs: { "data-view": "cleanup" },
      });

      if (!api.backButton) {
        container.appendChild(
          createEl(doc, "button", {
            text: "Back",
            attrs: { "data-action": "back" },
            on: { click: back },
          }),
        );
      }
      if (lastBatch) {
        const count = lastBatch.tabs.length;
        container.appendChild(
          createEl(
            doc,
            "div",
            { className: "row actions", attrs: { "data-banner": "undo" } },
            [
              createEl(doc, "strong", {
                text: count === 1 ? "1 tab archived" : `${count} tabs archived`,
                attrs: { role: "status" },
              }),
              createEl(doc, "button", {
                className: "primary",
                text: "Restore",
                disabled: busy,
                attrs: { "data-action": "undo", "data-batch-id": lastBatch.id },
                on: { click: () => restoreFromArchive(lastBatch.id, null) },
              }),
            ],
          ),
        );
      }
      const filters = [
        { id: "all", label: "All" },
        { id: "duplicates", label: "Duplicates" },
        { id: "inactive", label: "Idle" },
      ];
      const toolbar = createEl(doc, "div", { className: "row toolbar" }, [
        ...filters.map((item) =>
          createEl(doc, "button", {
            text: item.label,
            disabled: busy,
            attrs: {
              "data-filter": item.id,
              "aria-pressed": filter === item.id,
            },
            on: {
              click: () => {
                filter = item.id;
                render();
              },
            },
          }),
        ),
        createEl(doc, "button", {
          text: "Refresh",
          disabled: busy,
          attrs: { "data-action": "refresh" },
          on: { click: () => refresh(true) },
        }),
      ]);
      const threshold = createEl(doc, "div", { className: "row toolbar" }, [
        createEl(doc, "span", { className: "muted", text: "Idle after" }),
        ...INACTIVE_THRESHOLDS.map((item) =>
          createEl(doc, "button", {
            text: item.label,
            disabled: busy,
            attrs: {
              "data-threshold": item.id,
              "aria-pressed": inactiveMs === item.ms,
            },
            on: {
              click: () => {
                if (inactiveMs === item.ms) return;
                inactiveMs = item.ms;
                void refresh(false);
              },
            },
          }),
        ),
      ]);
      if (!lastBatch || analysis.candidates.length) {
        container.appendChild(toolbar);
        if (filter !== "duplicates") container.appendChild(threshold);
      }

      const archive = createEl(doc, "button", {
        className: lastBatch ? "" : "primary",
        attrs: { "data-action": "archive-close" },
        on: { click: archiveAndCloseSelected },
      });
      const toggle = createEl(doc, "button", {
        className: "quiet",
        disabled: busy,
        on: {
          click: () => {
            const clear = getVisibleSelected().length === visible.length;
            for (const item of visible) {
              if (clear) selectedIds.delete(item.id);
              else selectedIds.add(item.id);
            }
            render();
          },
        },
      });
      function syncSelection() {
        const count = getVisibleSelected().length;
        archive.textContent = `Archive & Close (${count})`;
        archive.disabled = busy || !count;
        toggle.textContent =
          count === visible.length ? "Clear selection" : "Select all";
      }
      syncSelection();

      const candidateList = createEl(doc, "div", {
        className: "list",
        attrs: { "data-role": "candidate-list" },
      });
      if (visible.length === 0) {
        candidateList.appendChild(
          createEl(doc, "div", {
            className: "muted",
            text: "No matching tabs to archive.",
          }),
        );
      } else {
        for (const candidate of visible) {
          const checked = selectedIds.has(candidate.id);
          const checkbox = createEl(doc, "input", {
            type: "checkbox",
            checked,
            disabled: busy,
            attrs: { "data-candidate-id": candidate.id },
            on: {
              change: () => {
                if (checkbox.checked) {
                  selectedIds.add(candidate.id);
                } else {
                  selectedIds.delete(candidate.id);
                }
                syncSelection();
              },
            },
          });
          const details = createEl(
            doc,
            "div",
            { className: "stack", style: { flex: "1", minWidth: "0" } },
            [
              createEl(doc, "span", {
                text: candidate.title,
                style: TRUNCATE_STYLE,
              }),
              createEl(doc, "span", {
                className: "muted",
                text: formatCandidateReasons(candidate),
                style: TRUNCATE_STYLE,
              }),
            ],
          );
          candidateList.appendChild(
            createEl(
              doc,
              "label",
              {
                className: "row tab",
                attrs: { "data-candidate-row": candidate.id },
              },
              [checkbox, details],
            ),
          );
        }
      }
      if (visible.length || !lastBatch) container.appendChild(candidateList);

      if (analysis.protectedTabs.length > 0) {
        const protectedSection = createEl(doc, "div", { className: "stack" });
        protectedSection.appendChild(
          createEl(doc, "button", {
            type: "button",
            className: "quiet disclosure",
            text: `Kept open (${analysis.protectedTabs.length})`,
            attrs: {
              "data-action": "toggle-protected",
              "aria-expanded": showProtected,
            },
            on: {
              click: () => {
                showProtected = !showProtected;
                render();
              },
            },
          }),
        );
        if (showProtected) {
          const protectedList = createEl(doc, "div", {
            className: "list",
            attrs: { "data-role": "protected-list" },
          });
          for (const item of analysis.protectedTabs) {
            protectedList.appendChild(
              createEl(
                doc,
                "div",
                {
                  className: "row",
                  style: SPLIT_ROW_STYLE,
                },
                [
                  createEl(doc, "span", {
                    text: item.title,
                    style: { flex: "1", minWidth: "0", ...TRUNCATE_STYLE },
                  }),
                  createEl(doc, "span", {
                    className: "muted",
                    text: item.reason,
                  }),
                ],
              ),
            );
          }
          protectedSection.appendChild(protectedList);
        }
        container.appendChild(protectedSection);
      }

      if (visible.length) {
        container.appendChild(
          createEl(doc, "div", { className: "row actions" }, [toggle, archive]),
        );
      }
      if (archiveBatches.length > 0) {
        const totalArchived = archiveBatches.reduce(
          (sum, batch) => sum + batch.tabs.length,
          0,
        );
        const archiveSection = createEl(
          doc,
          "details",
          {
            attrs: { "data-role": "archive-section" },
            on: {
              toggle: () => {
                if (archiveSection.isConnected)
                  archiveOpen = archiveSection.open;
              },
            },
          },
          [
            createEl(doc, "summary", {
              text: `Local Archive (${totalArchived})`,
            }),
          ],
        );
        archiveSection.open = archiveOpen;
        const archiveList = createEl(doc, "div", { className: "list" });
        for (const batch of archiveBatches) {
          const batchCard = createEl(doc, "div", {
            className: "stack",
            attrs: { "data-archive-batch": batch.id },
          });
          const batchCountText =
            batch.tabs.length === 1 ? "1 tab" : `${batch.tabs.length} tabs`;
          const batchWhen = formatTimestamp(batch.createdAt, now);
          batchCard.appendChild(
            createEl(
              doc,
              "div",
              {
                className: "row",
                style: SPLIT_ROW_STYLE,
              },
              [
                createEl(doc, "span", {
                  className: "muted",
                  text: batchWhen
                    ? `${batchCountText} - ${batchWhen}`
                    : batchCountText,
                }),
                createEl(doc, "div", { className: "row" }, [
                  createEl(doc, "button", {
                    type: "button",
                    text: "Restore all",
                    disabled: busy,
                    attrs: {
                      "data-action": "restore-batch",
                      "data-batch-id": batch.id,
                    },
                    on: {
                      click: () => {
                        void restoreFromArchive(batch.id, null);
                      },
                    },
                  }),
                  createEl(doc, "button", {
                    type: "button",
                    text: "Remove",
                    disabled: busy,
                    attrs: {
                      "data-action": "remove-batch",
                      "data-batch-id": batch.id,
                    },
                    on: {
                      click: () => {
                        void removeArchiveBatch(batch.id);
                      },
                    },
                  }),
                ]),
              ],
            ),
          );

          const tabList = createEl(doc, "div", { className: "list" });
          batch.tabs.forEach((entry, idx) => {
            tabList.appendChild(
              createEl(
                doc,
                "div",
                {
                  className: "row",
                  style: SPLIT_ROW_STYLE,
                },
                [
                  createEl(
                    doc,
                    "div",
                    { className: "stack", style: { flex: "1", minWidth: "0" } },
                    [
                      createEl(doc, "span", {
                        text: entry.title,
                        style: TRUNCATE_STYLE,
                      }),
                      createEl(doc, "span", {
                        className: "muted",
                        text: entry.host || entry.url,
                        style: TRUNCATE_STYLE,
                      }),
                    ],
                  ),
                  createEl(doc, "button", {
                    type: "button",
                    text: "Restore",
                    disabled: busy,
                    attrs: {
                      "data-action": "restore-tab",
                      "data-batch-id": batch.id,
                      "data-tab-index": idx,
                    },
                    on: {
                      click: () => {
                        void restoreFromArchive(batch.id, idx);
                      },
                    },
                  }),
                ],
              ),
            );
          });
          batchCard.appendChild(tabList);
          archiveList.appendChild(batchCard);
        }
        archiveSection.appendChild(archiveList);
        container.appendChild(archiveSection);
      }

      root.appendChild(container);
    }

    render();
    return refresh(false);
  }

  function dayBounds(dateObj, bound) {
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth();
    const day = dateObj.getDate();
    return bound === "end"
      ? new Date(year, month, day, 23, 59, 59, 999).getTime()
      : new Date(year, month, day, 0, 0, 0, 0).getTime();
  }

  function parseDateValue(raw, bound, now, allowRelative) {
    if (typeof raw !== "string") return null;
    const text = raw.trim().toLowerCase();
    if (!text) return null;
    if (text === "today") {
      return dayBounds(new Date(now), bound);
    }
    if (text === "yesterday") {
      const ref = new Date(now);
      ref.setDate(ref.getDate() - 1);
      return dayBounds(ref, bound);
    }
    if (allowRelative) {
      const relMatch = /^(\d+)([hdw])$/i.exec(text);
      if (relMatch) {
        const amount = Number(relMatch[1]);
        if (!Number.isFinite(amount) || amount <= 0) return null;
        const unit = relMatch[2].toLowerCase();
        const unitMs =
          unit === "h"
            ? 60 * 60 * 1000
            : unit === "d"
              ? 24 * 60 * 60 * 1000
              : 7 * 24 * 60 * 60 * 1000;
        return Math.max(0, now - amount * unitMs);
      }
    }
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (!isoMatch) return null;
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const check = new Date(year, month - 1, day, 0, 0, 0, 0);
    if (
      check.getFullYear() !== year ||
      check.getMonth() !== month - 1 ||
      check.getDate() !== day
    ) {
      return null;
    }
    return dayBounds(check, bound);
  }

  function normalizeSiteToken(raw) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) return "";
    const stripped = trimmed
      .replace(/^https?:\/\//i, "")
      .replace(/\/.*$/, "")
      .replace(/:\d+$/, "");
    return stripped.replace(/^\.+|\.+$/g, "");
  }

  function tokenizeQuery(rawQuery) {
    const tokens = [];
    const text = typeof rawQuery === "string" ? rawQuery : "";
    let i = 0;
    while (i < text.length) {
      while (i < text.length && /\s/.test(text[i])) i += 1;
      if (i >= text.length) break;

      let negated = false;
      if (text[i] === "-" && i + 1 < text.length && !/\s/.test(text[i + 1])) {
        negated = true;
        i += 1;
      }

      if (text[i] === '"') {
        i += 1;
        let phrase = "";
        while (i < text.length && text[i] !== '"') {
          phrase += text[i];
          i += 1;
        }
        if (i < text.length && text[i] === '"') i += 1;
        const cleaned = phrase.trim();
        if (cleaned) {
          tokens.push({ value: cleaned, quoted: true, negated });
        }
        continue;
      }

      let word = "";
      while (i < text.length && !/\s/.test(text[i])) {
        word += text[i];
        i += 1;
      }
      if (word) {
        tokens.push({ value: word, quoted: false, negated });
      }
    }
    return tokens;
  }

  function parseHistoryQuery(rawQuery, options) {
    const now = options.now;
    const includeTerms = [];
    const excludeTerms = [];
    const sites = [];
    const excludedSites = [];
    let startTime = null;
    let endTime = null;

    if (options.fromDate && options.fromDate.trim()) {
      const parsedFrom = parseDateValue(options.fromDate, "start", now, false);
      if (parsedFrom === null) {
        return { error: `Invalid start date "${options.fromDate}".` };
      }
      startTime = parsedFrom;
    }

    if (options.toDate && options.toDate.trim()) {
      const parsedTo = parseDateValue(options.toDate, "end", now, false);
      if (parsedTo === null) {
        return { error: `Invalid end date "${options.toDate}".` };
      }
      endTime = parsedTo;
    }

    const tokens = tokenizeQuery(rawQuery);
    for (const token of tokens) {
      if (!token.quoted) {
        const colonIdx = token.value.indexOf(":");
        if (colonIdx > 0) {
          const prefix = token.value.slice(0, colonIdx).toLowerCase();
          const arg = token.value.slice(colonIdx + 1);
          if ((prefix === "site" || prefix === "host") && arg) {
            const domain = normalizeSiteToken(arg);
            if (domain) {
              if (token.negated) {
                excludedSites.push(domain);
              } else {
                sites.push(domain);
              }
              continue;
            }
          }
          if (
            !token.negated &&
            (prefix === "after" || prefix === "from" || prefix === "since")
          ) {
            const parsed = parseDateValue(arg, "start", now, true);
            if (parsed === null) {
              return {
                error: `Invalid date "${arg}". Use YYYY-MM-DD, today, yesterday, or 7d.`,
              };
            }
            startTime =
              startTime === null ? parsed : Math.max(startTime, parsed);
            continue;
          }
          if (
            !token.negated &&
            (prefix === "before" || prefix === "to" || prefix === "until")
          ) {
            const parsed = parseDateValue(arg, "end", now, true);
            if (parsed === null) {
              return {
                error: `Invalid date "${arg}". Use YYYY-MM-DD, today, yesterday, or 7d.`,
              };
            }
            endTime = endTime === null ? parsed : Math.min(endTime, parsed);
            continue;
          }
          if (!token.negated && (prefix === "date" || prefix === "on")) {
            const parsedStart = parseDateValue(arg, "start", now, false);
            const parsedEnd = parseDateValue(arg, "end", now, false);
            if (parsedStart === null || parsedEnd === null) {
              return {
                error: `Invalid date "${arg}". Use YYYY-MM-DD, today, or yesterday.`,
              };
            }
            startTime =
              startTime === null
                ? parsedStart
                : Math.max(startTime, parsedStart);
            endTime =
              endTime === null ? parsedEnd : Math.min(endTime, parsedEnd);
            continue;
          }
          if (!token.negated && prefix === "last") {
            const parsed = parseDateValue(arg, "start", now, true);
            if (parsed === null) {
              return { error: `Invalid range "${arg}". Use 24h, 7d, or 2w.` };
            }
            startTime =
              startTime === null ? parsed : Math.max(startTime, parsed);
            continue;
          }
        }
      }

      const lower = token.value.toLowerCase();
      if (token.negated) {
        excludeTerms.push(lower);
      } else {
        includeTerms.push(lower);
      }
    }

    if (startTime !== null && endTime !== null && startTime > endTime) {
      return { error: "Start date must be on or before end date." };
    }

    let seedText = "";
    if (includeTerms.length > 0) {
      seedText = includeTerms[0];
      for (let i = 1; i < includeTerms.length; i += 1) {
        if (includeTerms[i].length > seedText.length) {
          seedText = includeTerms[i];
        }
      }
    } else if (sites.length > 0) {
      seedText = sites[0];
    }

    return {
      error: null,
      includeTerms,
      excludeTerms,
      sites,
      excludedSites,
      startTime,
      endTime,
      seedText,
    };
  }

  function hostMatches(hostname, site) {
    return hostname === site || hostname.endsWith(`.${site}`);
  }

  function filterAndRankHistory(items, parsedQuery) {
    const bestByUrl = new Map();
    for (const item of items) {
      if (!item || typeof item !== "object") continue;
      const parsedUrl = parseSafeHttpUrl(item.url);
      if (!parsedUrl) continue;

      const lastVisitTime =
        typeof item.lastVisitTime === "number" &&
        Number.isFinite(item.lastVisitTime)
          ? item.lastVisitTime
          : 0;
      if (
        parsedQuery.startTime !== null &&
        lastVisitTime < parsedQuery.startTime
      )
        continue;
      if (parsedQuery.endTime !== null && lastVisitTime > parsedQuery.endTime)
        continue;

      const host = parsedUrl.hostname.toLowerCase();
      if (parsedQuery.sites.some((site) => !hostMatches(host, site))) continue;
      if (parsedQuery.excludedSites.some((site) => hostMatches(host, site)))
        continue;

      const title =
        (typeof item.title === "string" && item.title.trim()) ||
        formatHost(item.url);
      const titleLower = title.toLowerCase();
      const urlLower = item.url.toLowerCase();
      const haystack = `${titleLower} ${urlLower}`;

      if (parsedQuery.includeTerms.some((term) => !haystack.includes(term)))
        continue;
      if (parsedQuery.excludeTerms.some((term) => haystack.includes(term)))
        continue;

      let score = 0;
      for (const term of parsedQuery.includeTerms) {
        if (titleLower.includes(term)) score += 6;
        if (titleLower.startsWith(term)) score += 4;
        if (host.includes(term)) score += 3;
        if (urlLower.includes(term)) score += 2;
      }
      const visitCount =
        typeof item.visitCount === "number" && Number.isFinite(item.visitCount)
          ? item.visitCount
          : 0;
      score += Math.min(5, Math.log1p(Math.max(0, visitCount)));

      const canonical = canonicalizeUrl(item.url) || item.url;
      const candidate = {
        url: item.url,
        title,
        host: formatHost(item.url),
        lastVisitTime,
        visitCount,
        score,
      };
      const existing = bestByUrl.get(canonical);
      if (
        !existing ||
        candidate.score > existing.score ||
        (candidate.score === existing.score &&
          candidate.lastVisitTime > existing.lastVisitTime)
      ) {
        bestByUrl.set(canonical, candidate);
      }
    }

    const ranked = Array.from(bestByUrl.values());
    ranked.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.lastVisitTime - a.lastVisitTime;
    });
    return ranked;
  }

  function history(api) {
    const browser = api && api.browser;
    const root = api && api.root;
    const doc = (root && root.ownerDocument) || document;

    let busy = false;
    let permissionChecked = false;
    let hasPermission = false;
    let queryText = "";
    let fromDate = "";
    let toDate = "";
    let results = [];
    let statusMessage = "";

    async function checkPermission() {
      try {
        if (
          browser &&
          browser.permissions &&
          typeof browser.permissions.contains === "function"
        ) {
          hasPermission = Boolean(
            await browser.permissions.contains({ permissions: ["history"] }),
          );
        } else {
          hasPermission = Boolean(
            browser &&
            browser.history &&
            typeof browser.history.search === "function",
          );
        }
      } catch {
        hasPermission = false;
      }
      if (root.isConnected === false) return;
      permissionChecked = true;
      render();
    }

    async function requestHistoryPermissionOnClick() {
      if (busy) return;
      if (typeof browser?.permissions?.request !== "function") {
        notifyFail(api, "This browser can’t grant history access.");
        return;
      }
      busy = true;
      try {
        // Firefox requires the request to start inside the click gesture.
        const request = browser.permissions.request({
          permissions: ["history"],
        });
        render();
        hasPermission = Boolean(await request);
        if (root.isConnected === false) return;
        if (hasPermission) notifyDone(api, "History search enabled");
        else notifyFail(api, "History access was declined.");
      } catch (err) {
        notifyFail(api, formatError(err, "Could not request history access."));
      } finally {
        busy = false;
        render();
      }
    }

    async function revokeHistoryPermission() {
      if (busy) return;
      if (
        !browser ||
        !browser.permissions ||
        typeof browser.permissions.remove !== "function"
      ) {
        return;
      }
      busy = true;
      render();
      try {
        const removed = await browser.permissions.remove({
          permissions: ["history"],
        });
        if (!removed) throw new Error("Could not revoke history access.");
        if (root.isConnected === false) return;
        hasPermission = false;
        results = [];
        queryText = "";
        fromDate = "";
        toDate = "";
        busy = false;
        statusMessage = "";
        render();
        notifyDone(api, "History access revoked.");
      } catch (err) {
        if (root.isConnected === false) return;
        busy = false;
        render();
        notifyFail(
          api,
          formatError(err, "Could not revoke history permission."),
        );
      }
    }

    async function runSearch() {
      if (!hasPermission || busy) return;
      if (
        !browser ||
        !browser.history ||
        typeof browser.history.search !== "function"
      ) {
        notifyFail(api, "History search is unavailable.");
        return;
      }

      notifyDone(api, "");
      const now = Date.now();
      const parsed = parseHistoryQuery(queryText, { now, fromDate, toDate });
      if (parsed.error) {
        statusMessage = "";
        results = [];
        render();
        notifyFail(api, parsed.error);
        return;
      }

      busy = true;
      results = [];
      statusMessage = "Searching…";
      render();

      try {
        // Firefox defaults omitted startTime to 24h ago; pass 0 for unbounded searches.
        const searchParams = {
          text: parsed.seedText,
          startTime: parsed.startTime === null ? 0 : parsed.startTime,
          maxResults: MAX_HISTORY_FETCH,
        };
        if (parsed.endTime !== null) {
          searchParams.endTime = parsed.endTime;
        }
        const rawItems = await browser.history.search(searchParams);
        if (root.isConnected === false) return;

        const ranked = filterAndRankHistory(
          Array.isArray(rawItems) ? rawItems : [],
          parsed,
        );
        const totalMatches = ranked.length;
        results = ranked.slice(0, MAX_HISTORY_RENDER);
        busy = false;
        if (totalMatches === 0) {
          statusMessage = "No matching history entries.";
        } else if (totalMatches > results.length) {
          statusMessage = `Showing ${results.length} of ${totalMatches} matches.`;
        } else {
          statusMessage = `${totalMatches} match${totalMatches === 1 ? "" : "es"}.`;
        }
        render();
      } catch (err) {
        if (root.isConnected === false) return;
        busy = false;
        statusMessage = "";
        render();
        notifyFail(api, formatError(err, "Could not search browser history."));
      }
    }

    async function openHistoryItem(item) {
      if (
        !browser ||
        !browser.tabs ||
        typeof browser.tabs.create !== "function"
      ) {
        notifyFail(api, "Tabs API cannot open tabs in this context.");
        return;
      }
      if (!parseSafeHttpUrl(item.url)) {
        notifyFail(api, "Refused to open non-HTTP URL.");
        return;
      }
      try {
        await browser.tabs.create({ url: item.url });
        if (root.isConnected === false) return;
        notifyDone(api, `Opened ${item.host || item.title}`);
      } catch (err) {
        if (root.isConnected === false) return;
        notifyFail(api, formatError(err, "Could not open history entry."));
      }
    }

    function render() {
      if (!root || root.isConnected === false) return;
      clearNode(root);

      const now = Date.now();
      const canRevoke = Boolean(
        hasPermission &&
        browser &&
        browser.permissions &&
        typeof browser.permissions.remove === "function",
      );

      const container = createEl(doc, "div", {
        className: "stack",
        attrs: { "data-view": "history" },
      });

      if (!permissionChecked) {
        container.appendChild(
          createEl(doc, "div", {
            className: "muted",
            text: "Checking history permission...",
          }),
        );
        root.appendChild(container);
        return;
      }

      if (!hasPermission) {
        container.appendChild(
          createEl(
            doc,
            "div",
            {
              className: "stack",
              attrs: { "data-role": "permission-gate" },
            },
            [
              createEl(doc, "div", {
                text: "Allow access to search your history on this device.",
              }),
              createEl(doc, "div", { className: "row" }, [
                createEl(doc, "button", {
                  type: "button",
                  className: "primary",
                  text: "Allow access",
                  disabled: busy,
                  attrs: { "data-action": "enable-history" },
                  on: {
                    click: requestHistoryPermissionOnClick,
                  },
                }),
              ]),
            ],
          ),
        );
        root.appendChild(container);
        return;
      }

      const rows = results.map((item, index) =>
        createEl(
          doc,
          "button",
          {
            type: "button",
            className: "command",
            attrs: { "data-history-url": item.url, title: item.url },
            on: {
              click: () => openHistoryItem(item),
              keydown: (event) => {
                if (event.key !== "ArrowUp" && event.key !== "ArrowDown")
                  return;
                event.preventDefault();
                const next = event.key === "ArrowUp" ? index - 1 : index + 1;
                (next < 0 ? queryInput : rows[next])?.focus();
              },
            },
          },
          [
            createEl(doc, "span", { text: item.title }),
            createEl(doc, "small", {
              text: [item.host, formatTimestamp(item.lastVisitTime, now)]
                .filter(Boolean)
                .join(" · "),
            }),
          ],
        ),
      );

      const queryInput = createEl(doc, "input", {
        type: "search",
        value: queryText,
        placeholder: "Search titles or site:example.com",
        disabled: busy,
        attrs: { "data-field": "query", "aria-label": "Search history" },
        on: {
          keydown: (event) => {
            if (event.key !== "ArrowDown" || event.isComposing || !rows.length)
              return;
            event.preventDefault();
            rows[0].focus();
          },
        },
      });
      function dateField(label, field, value) {
        return createEl(doc, "input", {
          type: "date",
          value,
          disabled: busy,
          attrs: { "data-field": field, "aria-label": label },
        });
      }
      const fromInput = dateField("From", "from-date", fromDate);
      const toInput = dateField("To", "to-date", toDate);
      container.appendChild(
        createEl(
          doc,
          "form",
          {
            className: "stack",
            attrs: { "data-role": "history-form" },
            on: {
              submit: (event) => {
                event.preventDefault();
                queryText = queryInput.value;
                fromDate = fromInput.value;
                toDate = toInput.value;
                void runSearch();
              },
            },
          },
          [
            createEl(doc, "div", { className: "row" }, [
              queryInput,
              createEl(doc, "button", {
                type: "submit",
                className: "primary",
                text: "Search",
                disabled: busy,
                attrs: { "data-action": "search-history" },
              }),
            ]),
            createEl(doc, "div", { className: "row history-dates" }, [
              createEl(doc, "label", { className: "row muted", text: "From" }, [
                fromInput,
              ]),
              createEl(doc, "label", { className: "row muted", text: "To" }, [
                toInput,
              ]),
            ]),
          ],
        ),
      );

      container.appendChild(
        createEl(doc, "div", { className: "row toolbar" }, [
          createEl(doc, "span", {
            className: "muted",
            text: statusMessage,
            attrs: { role: "status" },
          }),
          canRevoke
            ? createEl(doc, "button", {
                type: "button",
                text: "Revoke access",
                disabled: busy,
                attrs: { "data-action": "revoke-history" },
                on: { click: revokeHistoryPermission },
              })
            : null,
        ]),
      );
      if (rows.length) {
        container.appendChild(
          createEl(doc, "div", { className: "list history-results" }, rows),
        );
      }
      root.appendChild(container);
      if (!busy) (rows[0] ?? queryInput).focus();
    }

    render();
    return checkPermission();
  }

  const registry = (globalThis.browserTools = globalThis.browserTools || {});
  registry.cleanup = cleanup;
  registry.history = history;
})();
