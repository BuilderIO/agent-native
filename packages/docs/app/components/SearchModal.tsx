import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  chatModelSelectionStorageKey,
  focusAgentChat,
  useAgentEngineConfigured,
  useChatModels,
} from "@agent-native/toolkit/app/chat";
import { isLocalRuntimeEngine } from "@agent-native/toolkit/app/chat/composer";
import { submitToAgent } from "@agent-native/toolkit/app/shared";
import {
  IconApps,
  IconFileText,
  IconLayoutSidebarRight,
  IconPuzzle,
  IconMessage,
  IconMoon,
  IconSun,
} from "@tabler/icons-react";
import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router";

import { useAssistantReady } from "../shell-ready";
import { buildSearchIndexAsync, type SearchEntry } from "./docs-content";
import { DOCS_HOME_SLUG, docsPathForSlug } from "./docs-locale";
import { storeApps } from "./store-site/store-content";
import { listingText } from "./store-site/store-listing-copy";
import { useModCopy } from "./store-site/store-mods-copy";
import { publicMods } from "./store-site/store-mods-data";
import { modHref } from "./store-site/store-pages";
import { useStorePath, useStoreSite } from "./store-site/store-site-flag";
import { useDocsTheme } from "./ThemeToggle";

const cachedIndexes = new Map<string, SearchEntry[]>();
const pendingIndexes = new Map<string, Promise<SearchEntry[]>>();
function getCachedSearchIndex(locale: string): SearchEntry[] | null {
  const cached = cachedIndexes.get(locale);
  return cached ?? null;
}

function loadSearchIndex(locale: string): Promise<SearchEntry[]> {
  const cached = cachedIndexes.get(locale);
  if (cached) return Promise.resolve(cached);

  const pending = pendingIndexes.get(locale);
  if (pending) return pending;

  const promise = Promise.resolve()
    .then(() => buildSearchIndexAsync(locale))
    .then((index) => {
      cachedIndexes.set(locale, index);
      pendingIndexes.delete(locale);
      return index;
    })
    .catch((error) => {
      pendingIndexes.delete(locale);
      throw error;
    });
  pendingIndexes.set(locale, promise);
  return promise;
}

function highlightMatch(text: string, query: string) {
  if (!query.trim()) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  const start = Math.max(0, idx - 40);
  const end = Math.min(text.length, idx + query.length + 60);
  const before = (start > 0 ? "..." : "") + text.slice(start, idx);
  const match = text.slice(idx, idx + query.length);
  const after =
    text.slice(idx + query.length, end) + (end < text.length ? "..." : "");
  return (
    <>
      <span className="text-[var(--fg-secondary)]">{before}</span>
      <mark className="rounded-sm bg-[var(--docs-accent)]/20 px-0.5 text-[var(--docs-accent)]">
        {match}
      </mark>
      <span className="text-[var(--fg-secondary)]">{after}</span>
    </>
  );
}

type SearchResult = SearchEntry & { kind?: "app" | "mod" };

function resultHref(entry: SearchEntry) {
  return entry.sectionId ? `${entry.path}#${entry.sectionId}` : entry.path;
}

export function search(query: string, index: SearchResult[]): SearchResult[] {
  if (!query.trim()) return [];
  const q = query.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);

  const scored = index
    .map((entry) => {
      const textLower = entry.text.toLowerCase();
      const sectionLower = entry.section.toLowerCase();
      const pageLower = entry.page.toLowerCase();
      const keywordsLower = entry.keywords.toLowerCase();
      const isPageEntry = entry.sectionId === "";

      let score = 0;
      for (const word of words) {
        if (sectionLower.includes(word)) score += 10;
        if (keywordsLower.includes(word)) score += 8;
        if (pageLower.includes(word)) score += isPageEntry ? 5 : 2;
        if (textLower.includes(word)) score += 3;
      }
      if (keywordsLower.includes(q)) score += 35;
      // A page that names the query as a whole keyword is the answer to it.
      if (keywordsLower.split(",").some((k) => k.trim() === q)) score += 200;
      if (pageLower.includes(q)) score += isPageEntry ? 25 : 5;
      if (textLower.includes(q)) score += 20;
      if (sectionLower.includes(q)) score += 30;
      if (sectionLower === q) score += 100;

      return { entry, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12);

  return scored.map((r) => r.entry);
}

export function SearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const searchGeneration = useRef(0);
  const ensureAssistantReady = useAssistantReady();
  const [activeIdx, setActiveIdx] = useState(0);
  const [docsIndex, setDocsIndex] = useState<{
    locale: string;
    entries: SearchEntry[];
  } | null>(null);
  const [indexError, setIndexError] = useState<unknown>(null);
  const [retryCount, setRetryCount] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const activeItemRef = useRef<HTMLButtonElement | HTMLAnchorElement | null>(
    null,
  );
  const previousFocusRef = useRef<Element | null>(null);
  const navigate = useNavigate();
  const { locale } = useLocale();
  const t = useT();
  const models = useChatModels({
    enabled: false,
    storageKey: chatModelSelectionStorageKey("docs"),
  });
  const shouldCheckProviderStatus = !isLocalRuntimeEngine(
    models.selectedEngine,
  );
  const providerStatusCheck = useAgentEngineConfigured(
    shouldCheckProviderStatus,
  );
  const chatReady =
    !shouldCheckProviderStatus || providerStatusCheck.state === "configured";
  const { theme, toggleTheme } = useDocsTheme();
  const store = useStoreSite();
  const storePath = useStorePath();
  const modCopy = useModCopy();
  const docs = docsIndex?.locale === locale ? docsIndex.entries : null;
  const catalog: SearchResult[] =
    store && query.trim()
      ? [
          ...storeApps.map(
            (app): SearchResult => ({
              kind: "app",
              page: t("store.apps"),
              path: storePath("/apps/store/" + app.id),
              section: app.name,
              sectionId: "",
              text: listingText(app.id, t).description,
              keywords: app.id + " " + app.category,
            }),
          ),
          ...publicMods.map(
            (mod): SearchResult => ({
              kind: "mod",
              page: t("guides.mods"),
              path: modHref(storePath, mod),
              section: modCopy.name(mod.id),
              sectionId: "",
              text: modCopy.summary(mod.id),
              keywords:
                mod.id +
                " " +
                (mod.app === "t3" ? "T3 Code" : modCopy.appName(mod.app)),
            }),
          ),
        ]
      : [];
  const results = search(query, [...catalog, ...(docs ?? [])]);
  const themeSearchTerms = [
    t("theme.toggle"),
    t("theme.light"),
    t("theme.dark"),
    "theme",
    "light",
    "dark",
    "mode",
  ]
    .join(" ")
    .toLowerCase();
  const sidebarSearchTerms = [
    t("search.toggleChatSidebar"),
    "chat",
    "sidebar",
    "assistant",
  ]
    .join(" ")
    .toLowerCase();
  const queryWords = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const showThemeAction =
    queryWords.length === 0 ||
    queryWords.every(
      (word) => word.length > 2 && themeSearchTerms.includes(word),
    );
  const showSidebarAction =
    queryWords.length === 0 ||
    queryWords.every((word) => sidebarSearchTerms.includes(word));
  const actionItems = [
    showThemeAction ? "theme" : null,
    showSidebarAction ? "sidebar" : null,
  ].filter((action): action is "theme" | "sidebar" => action !== null);
  const resultIndexOffset = actionItems.length;
  const askAiIndex = resultIndexOffset + results.length;

  const toggleChatSidebar = useCallback(() => {
    window.dispatchEvent(new Event("agent-panel:toggle"));
  }, []);

  const submitAskAi = useCallback(async () => {
    if (!chatReady || submitting) return;
    const message = query.trim();
    const generation = searchGeneration.current;
    setSubmitting(true);
    await ensureAssistantReady();
    if (searchGeneration.current !== generation) return;
    onClose();
    setSubmitting(false);
    if (!message) {
      focusAgentChat();
      return;
    }
    submitToAgent(message);
  }, [chatReady, submitting, ensureAssistantReady, onClose, query]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const cached = getCachedSearchIndex(locale);
    if (cached) {
      setDocsIndex({ locale, entries: cached });
      setIndexError(null);
      return;
    }
    setIndexError(null);
    void loadSearchIndex(locale)
      .then((loaded) => {
        if (cancelled) return;
        setDocsIndex({ locale, entries: loaded });
        setIndexError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error("Docs search index failed to load", error);
        setIndexError(error);
      });
    return () => {
      cancelled = true;
    };
  }, [locale, open, retryCount]);

  useEffect(() => {
    searchGeneration.current += 1;
    setSubmitting(false);
    if (open) {
      previousFocusRef.current = document.activeElement;
      setQuery("");
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    } else if (previousFocusRef.current instanceof HTMLElement) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
    return () => {
      searchGeneration.current += 1;
    };
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeIdx, results, showSidebarAction, showThemeAction]);

  const go = useCallback(
    (entry: SearchEntry) => {
      void navigate(resultHref(entry));
      onClose();
    },
    [navigate, onClose],
  );

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        const maxIndex = Math.max(0, askAiIndex - (chatReady ? 0 : 1));
        setActiveIdx((i) => Math.min(i + 1, maxIndex));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => Math.max(i - 1, 0));
      } else if (
        e.key === "Enter" &&
        e.target === inputRef.current &&
        !e.isComposing
      ) {
        e.preventDefault();
        if (showThemeAction && activeIdx === 0) {
          toggleTheme();
          onClose();
          return;
        }
        const sidebarActionIndex = showThemeAction ? 1 : 0;
        if (showSidebarAction && activeIdx === sidebarActionIndex) {
          toggleChatSidebar();
          onClose();
          return;
        }
        if (chatReady && activeIdx === askAiIndex) {
          submitAskAi();
          return;
        }
        const result = results[activeIdx - resultIndexOffset];
        if (result) go(result);
      } else if (e.key === "Tab") {
        const modal = modalRef.current;
        if (!modal) return;
        const focusable = Array.from(
          modal.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [
    open,
    results,
    activeIdx,
    askAiIndex,
    chatReady,
    go,
    onClose,
    resultIndexOffset,
    showSidebarAction,
    showThemeAction,
    submitAskAi,
    toggleChatSidebar,
    toggleTheme,
  ]);

  const actionButtons = actionItems.map((action, i) => (
    <button
      key={action}
      ref={
        i === activeIdx
          ? (node) => {
              activeItemRef.current = node;
            }
          : undefined
      }
      type="button"
      onClick={() => {
        if (action === "theme") toggleTheme();
        else toggleChatSidebar();
        onClose();
      }}
      onMouseEnter={() => setActiveIdx(i)}
      className={`flex w-full items-center gap-3 px-4 py-3 text-start text-sm transition-colors ${
        i === activeIdx
          ? "bg-[var(--docs-accent)]/10"
          : "hover:bg-[var(--bg-secondary)]"
      }`}
    >
      {action === "theme" ? (
        theme === "dark" ? (
          <IconSun
            size={16}
            stroke={1.5}
            className="shrink-0 text-[var(--docs-accent)]"
            aria-hidden="true"
          />
        ) : (
          <IconMoon
            size={16}
            stroke={1.5}
            className="shrink-0 text-[var(--docs-accent)]"
            aria-hidden="true"
          />
        )
      ) : (
        <IconLayoutSidebarRight
          size={16}
          stroke={1.5}
          className="shrink-0 text-[var(--docs-accent)]"
          aria-hidden="true"
        />
      )}
      <span className="font-medium text-[var(--fg)]">
        {action === "theme" ? t("theme.toggle") : t("search.toggleChatSidebar")}
      </span>
    </button>
  ));

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh]"
      onClick={onClose}
    >
      {/* backdrop */}
      <div className="absolute inset-0 bg-black/40" />

      {/* modal */}
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("search.dialogLabel")}
        className="relative w-full max-w-[600px] mx-4 overflow-hidden rounded-xl border border-[var(--docs-border)] bg-[var(--bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* search input */}
        <div className="flex items-center gap-3 border-b border-[var(--docs-border)] px-4 py-3">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--fg-secondary)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            placeholder={t("search.placeholder")}
            value={query}
            onChange={(e) => {
              searchGeneration.current += 1;
              setSubmitting(false);
              setQuery(e.target.value);
            }}
            className="flex-1 border-0 bg-transparent text-base text-[var(--fg)] outline-none placeholder:text-[var(--fg-secondary)]"
            aria-label={t("search.dialogLabel")}
          />
          <kbd className="rounded border border-[var(--docs-border)] px-1.5 py-0.5 text-[10px] text-[var(--fg-secondary)]">
            Esc
          </kbd>
        </div>

        {/* results */}
        <div className="max-h-[400px] overflow-y-auto">
          {query.trim() ? actionButtons : null}
          {query.trim() === "" ? (
            <div className="px-4 pt-8 text-center text-sm text-[var(--fg-secondary)]">
              {t("search.empty")}
              <div className="-mx-4 mt-6 border-t border-[var(--docs-border)] py-2">
                {actionButtons}
              </div>
            </div>
          ) : docs && results.length === 0 && actionItems.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[var(--fg-secondary)]">
              <p className="mb-3">{t("search.noResults", { query })}</p>
              <Link
                to={docsPathForSlug(DOCS_HOME_SLUG, locale)}
                onClick={onClose}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--docs-border)] px-3 py-1.5 text-xs text-[var(--fg)] no-underline transition hover:border-[var(--fg-secondary)]"
              >
                {t("search.browseAllDocs")}
              </Link>
            </div>
          ) : (
            <div className={results.length > 0 ? "py-2" : undefined}>
              {results.map((entry, i) => {
                const Icon =
                  entry.kind === "app"
                    ? IconApps
                    : entry.kind === "mod"
                      ? IconPuzzle
                      : IconFileText;
                return (
                  <Link
                    to={resultHref(entry)}
                    data-an-prefetch="viewport"
                    key={`${entry.path}-${entry.sectionId}`}
                    ref={
                      i + resultIndexOffset === activeIdx
                        ? (node) => {
                            activeItemRef.current = node;
                          }
                        : undefined
                    }
                    onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                      if (
                        !event.metaKey &&
                        !event.ctrlKey &&
                        !event.shiftKey &&
                        !event.altKey
                      )
                        onClose();
                    }}
                    onMouseEnter={() => setActiveIdx(i + resultIndexOffset)}
                    className={`flex w-full flex-col gap-1 px-4 py-3 text-start no-underline transition ${
                      i + resultIndexOffset === activeIdx
                        ? "bg-[var(--docs-accent)]/10"
                        : "hover:bg-[var(--bg-secondary)]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon
                        size={14}
                        stroke={1.5}
                        className="shrink-0 text-[var(--fg-secondary)]"
                        aria-hidden="true"
                      />
                      {entry.section !== entry.page && (
                        <>
                          <span className="text-xs text-[var(--fg-secondary)]">
                            {entry.page}
                          </span>
                          <span className="text-xs text-[var(--fg-secondary)]">
                            ›
                          </span>
                        </>
                      )}
                      <span
                        className={`text-sm font-medium ${i + resultIndexOffset === activeIdx ? "text-[var(--docs-accent)]" : "text-[var(--fg)]"}`}
                      >
                        {entry.section}
                      </span>
                      {i + resultIndexOffset === activeIdx && (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="var(--fg-secondary)"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="ms-auto shrink-0 rtl:-scale-x-100"
                          aria-hidden="true"
                        >
                          <polyline points="9 10 4 15 9 20" />
                          <path d="M20 4v7a4 4 0 0 1-4 4H4" />
                        </svg>
                      )}
                    </div>
                    <div className="ps-[22px] text-xs leading-relaxed">
                      {highlightMatch(entry.text, query)}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
          {query.trim() && !docs && (
            <div
              className="px-4 py-3 text-sm text-[var(--fg-secondary)]"
              role="status"
            >
              {indexError ? (
                <>
                  {t("search.loadError")}{" "}
                  <button
                    type="button"
                    onClick={() => setRetryCount((count) => count + 1)}
                    className="underline"
                  >
                    {t("search.retry")}
                  </button>
                </>
              ) : (
                t("search.loading")
              )}
            </div>
          )}
        </div>

        {chatReady && (
          <div className="border-t border-[var(--docs-border)] py-2">
            <button
              ref={
                activeIdx === askAiIndex
                  ? (node) => {
                      activeItemRef.current = node;
                    }
                  : undefined
              }
              type="button"
              onClick={() => void submitAskAi()}
              onMouseEnter={() => setActiveIdx(askAiIndex)}
              disabled={submitting}
              aria-busy={submitting}
              className={`flex w-full items-center gap-3 px-4 py-3 text-start text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                activeIdx === askAiIndex
                  ? "bg-[var(--docs-accent)]/10"
                  : "hover:bg-[var(--bg-secondary)]"
              }`}
            >
              <IconMessage
                size={16}
                stroke={1.5}
                className="shrink-0 text-[var(--docs-accent)]"
                aria-hidden="true"
              />
              <span className="min-w-0 truncate font-medium text-[var(--fg)]">
                {t("header.askAssistant")}
                {query.trim() ? (
                  <span className="font-normal text-[var(--fg-secondary)]">
                    : "{query}"
                  </span>
                ) : null}
              </span>
              {query.trim() ? (
                <kbd className="ms-auto shrink-0 text-[10px] text-[var(--fg-secondary)]">
                  ↵
                </kbd>
              ) : null}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
