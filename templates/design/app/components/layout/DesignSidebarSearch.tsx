import { useActionQuery } from "@agent-native/core/client/hooks";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  SidebarSearch,
  type SidebarSearchResult,
} from "@agent-native/toolkit/ui/base-ui/sidebar-search";
import { keepPreviousData } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";

import { DesignThumbnail } from "@/components/design/DesignThumbnail";
import { isApplePlatform } from "@/hooks/useDesignHotkeys";
import { navigateToDesignEditor } from "@/lib/design-open-prefetch";
import { formatRelativeTime } from "@/lib/format-edited";

const RESULT_LIMIT = 8;
const SEARCH_DEBOUNCE_MS = 150;
const SEARCH_MAX_LENGTH = 200;
const IDLE_PREFETCH_MS = 1500;

interface SearchDesign {
  id: string;
  title: string;
  createdAt?: string;
  updatedAt?: string;
  previewHtml?: string | null;
}

interface SearchDesignList {
  designs: SearchDesign[];
}

function isTextEntry(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest("input, textarea, select, [role='textbox']") !== null)
  );
}

export function DesignSidebarSearch() {
  const t = useT();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    const idle = window.setTimeout(() => setArmed(true), IDLE_PREFETCH_MS);
    return () => window.clearTimeout(idle);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === "") {
      setDebounced("");
      return;
    }
    const timer = window.setTimeout(
      () => setDebounced(trimmed),
      SEARCH_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.isComposing) return;
      const slash =
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey;
      const find =
        event.key.toLowerCase() === "f" &&
        !event.shiftKey &&
        (isApplePlatform()
          ? event.metaKey && !event.ctrlKey
          : event.ctrlKey && !event.metaKey);
      if (!slash && !find) return;
      if (isTextEntry(event.target)) return;
      if (
        document.querySelector(
          '[role="menu"], [role="dialog"][data-open], [role="alertdialog"], dialog[open]',
        )
      ) {
        return;
      }
      const input = inputRef.current;
      if (!input || input.getClientRects().length === 0) return;
      event.preventDefault();
      input.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const searching = debounced !== "";
  const { data, isLoading } = useActionQuery<SearchDesignList>(
    "list-designs",
    {
      page: 1,
      pageSize: RESULT_LIMIT,
      createdBy: "all",
      includePreview: "true",
      search: searching ? debounced : undefined,
    },
    {
      enabled: armed || query !== "",
      placeholderData: keepPreviousData,
      staleTime: 30_000,
    },
  );

  const results = useMemo<SidebarSearchResult[]>(
    () =>
      (data?.designs ?? []).map((design) => {
        const edited = design.updatedAt || design.createdAt;
        return {
          id: design.id,
          title: design.title,
          subtitle: edited
            ? t("home.edited", { time: formatRelativeTime(edited, locale) })
            : "",
          media: (
            <DesignThumbnail
              html={design.previewHtml ?? null}
              designId={design.id}
              className="h-full w-full"
              fit="cover"
            />
          ),
        };
      }),
    [data, locale, t],
  );

  return (
    <SidebarSearch
      aria-label={t("navigation.search")}
      shortcut={isApplePlatform() ? "⌘F" : "Ctrl+F"}
      heading={searching ? undefined : t("navigation.searchRecents")}
      results={results}
      loading={
        isLoading || (query.trim() !== debounced && results.length === 0)
      }
      empty={t("navigation.searchEmpty")}
      query={query}
      onQueryChange={setQuery}
      onSelect={(result) => {
        navigateToDesignEditor(navigate, `/design/${result.id}`);
      }}
      inputRef={inputRef}
      maxLength={SEARCH_MAX_LENGTH}
    />
  );
}
