import { useLocale, useT } from "@agent-native/core/client/i18n";
import { IconDownload } from "@tabler/icons-react";
import { useEffect, useState } from "react";

export const DEFAULT_STORE_INSTALLS_URL =
  "https://labs.agent-native.com/dispatch/_agent-native/store-installs";

const PUBLIC_LISTING_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;
const CACHE_TTL_MS = 5 * 60_000;

export type StoreInstallKind = "app" | "mod";

interface CacheEntry {
  readonly count: number | null;
  readonly expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<number | null>>();

export function storeInstallsBase(): string {
  const configured = (
    import.meta.env.VITE_STORE_INSTALLS_URL as string | undefined
  )?.trim();
  return (configured || DEFAULT_STORE_INSTALLS_URL).replace(/\/+$/, "");
}

export function officialStoreInstallItem(
  slug: string | undefined,
): string | undefined {
  if (!slug) return undefined;
  const trimmed = slug.trim();
  return PUBLIC_SLUG.test(trimmed) ? `official/${trimmed}` : undefined;
}

export function communityStoreInstallItem(
  uuid: string | undefined,
): string | undefined {
  if (!uuid) return undefined;
  const trimmed = uuid.trim();
  return PUBLIC_LISTING_UUID.test(trimmed)
    ? `community/${trimmed.toLowerCase()}`
    : undefined;
}

export function isValidStoreInstallItem(
  item: string | undefined,
): item is string {
  if (!item) return false;
  if (item.startsWith("official/")) {
    return PUBLIC_SLUG.test(item.slice("official/".length));
  }
  if (item.startsWith("community/")) {
    return PUBLIC_LISTING_UUID.test(item.slice("community/".length));
  }
  return false;
}

export function parseStoreInstallCount(value: unknown): number | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const raw = (value as { installs?: unknown }).installs;
  return typeof raw === "number" && Number.isSafeInteger(raw) && raw > 0
    ? raw
    : null;
}

export async function fetchStoreInstallCount(
  kind: StoreInstallKind,
  item: string,
  options?: {
    readonly base?: string;
    readonly fetchImpl?: typeof fetch;
    readonly signal?: AbortSignal;
  },
): Promise<number | null> {
  if (!isValidStoreInstallItem(item)) return null;
  const base = (options?.base ?? storeInstallsBase()).replace(/\/+$/, "");
  const key = `${base}\0${kind}\0${item}`;
  const now = Date.now();
  const cached = cache.get(key);
  if (cached && cached.expiresAt > now) return cached.count;

  const existing = inflight.get(key);
  if (existing) return existing;

  const fetcher = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetcher !== "function") return null;

  const url = `${base}?kind=${encodeURIComponent(kind)}&item=${encodeURIComponent(item)}`;
  const timeoutSignal =
    typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
      ? AbortSignal.timeout(8_000)
      : undefined;
  const promise = Promise.resolve()
    .then(async () => {
      const response = await fetcher(url, {
        method: "GET",
        credentials: "omit",
        headers: { Accept: "application/json" },
        ...(options?.signal
          ? { signal: options.signal }
          : timeoutSignal
            ? { signal: timeoutSignal }
            : {}),
      });
      if (!response.ok) return null;
      const body: unknown = await response.json().catch(() => {
        // coercion-ok: non-JSON response means the optional install counter is hidden
        return null;
      });
      return parseStoreInstallCount(body);
    })
    .catch(() => {
      // coercion-ok: install count is optional and stays hidden on network/abort failures
      return null;
    })
    .then((count) => {
      if (!options?.signal?.aborted) {
        cache.set(key, { count, expiresAt: Date.now() + CACHE_TTL_MS });
      }
      return count;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}

export function resetStoreInstallCountCacheForTest(): void {
  cache.clear();
  inflight.clear();
}

export function StoreInstallCount({
  kind,
  item,
  className,
  prefix,
}: {
  readonly kind: StoreInstallKind;
  readonly item: string | undefined;
  readonly className?: string;
  readonly prefix?: string;
}) {
  const t = useT();
  const { locale } = useLocale();
  const validItem = isValidStoreInstallItem(item) ? item : undefined;
  const [result, setResult] = useState<{
    readonly key: string;
    readonly count: number;
  } | null>(null);
  const requestKey = validItem ? `${kind}\0${validItem}` : "";

  useEffect(() => {
    if (!validItem) return;
    let active = true;
    void fetchStoreInstallCount(kind, validItem).then((count) => {
      if (active && count !== null) {
        setResult({ key: requestKey, count });
      }
    });
    return () => {
      active = false;
    };
  }, [kind, validItem, requestKey]);

  const count = result && result.key === requestKey ? result.count : null;
  if (count === null) return null;

  const compact = new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(count);
  const exact = new Intl.NumberFormat(locale).format(count);
  const compactLabel = t("store.installCount", {
    count,
    formatted: compact,
    defaultValue:
      count === 1 ? "{{formatted}} install" : "{{formatted}} installs",
  });
  const exactLabel = t("store.installCount", {
    count,
    formatted: exact,
    defaultValue:
      count === 1 ? "{{formatted}} install" : "{{formatted}} installs",
  });

  return (
    <span
      className={
        "inline-flex shrink-0 items-center gap-x-2 text-sm text-[var(--b-text-secondary)]" +
        (className ? ` ${className}` : "")
      }
    >
      {prefix ? <span aria-hidden="true">{prefix}</span> : null}
      <span
        data-store-install-count=""
        title={exactLabel}
        aria-label={exactLabel}
        className="inline-flex shrink-0 items-center gap-1 tabular-nums"
      >
        <IconDownload size={14} aria-hidden="true" className="shrink-0" />
        <span aria-hidden="true">{compactLabel}</span>
      </span>
    </span>
  );
}
