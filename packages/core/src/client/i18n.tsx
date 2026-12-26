import i18next, { type i18n as I18nInstance } from "i18next";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  getI18n,
  I18nextProvider,
  initReactI18next,
  useTranslation,
} from "react-i18next";

import {
  coreMessagesForLocale,
  loadCoreMessagesForLocale,
  normalizeCoreMessageOverrides,
} from "../localization/core-messages.js";
import defaultEnglishMessages from "../localization/default-messages.js";
import {
  DEFAULT_LOCALE,
  LOCALE_HYDRATION_GLOBAL,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  isValidLocaleCode,
  localeDirection,
  localeMetadataFor,
  normalizeLocaleCode,
  normalizeLocalizationPreference,
  resolveLocaleFromCandidates,
  resolveLocaleFromPreference,
  type LocaleCode,
  type LocaleMetadata,
  type LocaleMetadataMap,
  type LocalePreference,
  type LocalizationPreference,
} from "../localization/shared.js";
import { injectedAgentNativeConfig } from "./app-config.js";
import { setClientAppState } from "./application-state.js";
import { browserLanguageCandidates, publishUiLocale } from "./ui-locale.js";
import { callAction } from "./use-action.js";
import { useSession } from "./use-session.js";

export {
  DEFAULT_LOCALE,
  LOCALE_HYDRATION_GLOBAL,
  LOCALE_METADATA,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  isLocaleCode,
  isValidLocaleCode,
  localeDirection,
  localeMetadataFor,
  type BuiltinLocaleCode,
  normalizeLocaleCode,
  normalizeLocalePreference,
  normalizeLocalizationPreference,
  resolveLocaleFromCandidates,
  resolveLocaleFromPreference,
  type LocaleCode,
  type LocaleMetadata,
  type LocalePreference,
  type LocalizationPreference,
} from "../localization/shared.js";
export { getLocaleInitScript } from "../localization/server.js";

export type LocaleMessages = Record<string, unknown>;

export type AgentNativeI18nLocaleLoader = () => Promise<
  LocaleMessages | { default: LocaleMessages }
>;

function isAgentNativeI18nModuleNamespace(
  value: LocaleMessages | { default: LocaleMessages },
): value is { default: LocaleMessages } {
  return Object.prototype.toString.call(value) === "[object Module]";
}

async function loadAgentNativeI18nLocale(
  loader: AgentNativeI18nLocaleLoader | undefined,
): Promise<LocaleMessages | null> {
  if (!loader) return null;
  const loaded = await loader();
  return isAgentNativeI18nModuleNamespace(loaded) ? loaded.default : loaded;
}

export interface LocaleHydrationPayload {
  locale?: LocaleCode;
  preference?: LocalizationPreference;
  dir?: "ltr" | "rtl";
  messages?: LocaleMessages;
}

export interface AgentNativeI18nCatalog {
  namespace?: string;
  sourceLocale?: LocaleCode;
  messages?: LocaleMessages;
  loadMessages?: (locale: LocaleCode) => Promise<LocaleMessages | null>;
  locales?: readonly LocaleMetadata[];
  coreMessageOverrides?: Partial<
    Record<LocaleCode, AgentNativeI18nLocaleLoader>
  >;
  supportedLocales?: readonly LocaleCode[];
  restrictToCatalogLocales?: boolean;
}

export function createAgentNativeI18nCatalog(args: {
  messages: LocaleMessages;
  localeLoaders: Partial<Record<LocaleCode, AgentNativeI18nLocaleLoader>>;
  locales?: readonly LocaleMetadata[];
  coreMessageOverrides?: Partial<
    Record<LocaleCode, AgentNativeI18nLocaleLoader>
  >;
  namespace?: string;
  sourceLocale?: LocaleCode;
  supportedLocales?: readonly LocaleCode[];
  restrictToCatalogLocales?: boolean;
}): AgentNativeI18nCatalog & {
  messages: LocaleMessages;
  sourceLocale: LocaleCode;
  loadMessages: (locale: LocaleCode) => Promise<LocaleMessages | null>;
} {
  return {
    namespace: args.namespace,
    sourceLocale: args.sourceLocale ?? DEFAULT_LOCALE,
    messages: args.messages,
    locales: args.locales,
    coreMessageOverrides: args.coreMessageOverrides,
    supportedLocales: args.supportedLocales,
    restrictToCatalogLocales: args.restrictToCatalogLocales,
    loadMessages: async (locale) => {
      return loadAgentNativeI18nLocale(args.localeLoaders[locale]);
    },
  };
}

export interface AgentNativeI18nProviderProps {
  children: React.ReactNode;
  catalog?: AgentNativeI18nCatalog;
  initialLocale?: LocaleCode;
  initialPreference?: LocalizationPreference | LocalePreference;
  initialMessages?: LocaleMessages | null;
  persistPreference?: boolean;
}

function catalogLocaleMetadata(
  locales: readonly LocaleMetadata[] | undefined,
): LocaleMetadataMap {
  return Object.fromEntries(
    (locales ?? []).flatMap((metadata) => {
      if (!isValidLocaleCode(metadata.code)) return [];
      const code = normalizeLocaleCode(metadata.code, [metadata.code]);
      return code ? [[code, { ...metadata, code }] as const] : [];
    }),
  );
}

interface LocaleContextValue {
  locale: LocaleCode;
  sourceLocale: LocaleCode;
  preference: LocalePreference;
  dir: "ltr" | "rtl";
  metadata: LocaleMetadata;
  localeMetadata: LocaleMetadataMap;
  setPreference: (preference: LocalePreference) => Promise<void>;
  loading: boolean;
  supportedLocales: readonly LocaleCode[];
}

declare global {
  var __AGENT_NATIVE_LOCALE_CONTEXT__:
    | React.Context<LocaleContextValue | null>
    | undefined;
  interface Window {
    __AGENT_NATIVE_LOCALE__?: LocaleHydrationPayload;
  }
}

const LocaleContext =
  globalThis.__AGENT_NATIVE_LOCALE_CONTEXT__ ??
  (globalThis.__AGENT_NATIVE_LOCALE_CONTEXT__ =
    createContext<LocaleContextValue | null>(null));

function readStoredPreference(
  supportedLocales?: readonly LocaleCode[],
): LocalePreference | null {
  if (typeof window === "undefined") return null;
  try {
    return normalizeLocalizationPreference(
      window.localStorage.getItem(LOCALE_STORAGE_KEY),
      supportedLocales,
    ).locale;
  } catch {
    return null;
  }
}

function writeStoredPreference(preference: LocalePreference) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, preference);
  } catch {
    // Ignore storage-denied browsers; the in-memory provider state still works.
  }
}

function readHydrationPayload(): LocaleHydrationPayload {
  if (typeof window === "undefined") return {};
  return window[LOCALE_HYDRATION_GLOBAL] ?? {};
}

function resolveInitialState(args: {
  initialLocale?: LocaleCode;
  initialPreference?: LocalizationPreference | LocalePreference;
  sourceLocale: LocaleCode;
  supportedLocales: readonly LocaleCode[];
}): { locale: LocaleCode; preference: LocalePreference } {
  const hydration = readHydrationPayload();
  // An explicit locale is a request, not a hint: a surface that renders in a language
  // other than the interface's (a published form, a shared page) passes initialLocale
  // alone. Without pinning the preference too, the mount effect below re-resolves the
  // locale from the stored/browser preference and silently replaces it.
  const explicitLocale = args.initialLocale
    ? normalizeLocaleCode(args.initialLocale, args.supportedLocales)
    : null;
  const preference = normalizeLocalizationPreference(
    args.initialPreference ??
      explicitLocale ??
      hydration.preference ??
      readStoredPreference(args.supportedLocales),
    args.supportedLocales,
  ).locale;
  const requestedLocale =
    args.initialLocale ??
    hydration.locale ??
    resolveLocaleFromPreference(
      preference,
      browserLanguageCandidates(),
      args.supportedLocales,
    );
  const locale =
    normalizeLocaleCode(requestedLocale, args.supportedLocales) ??
    args.sourceLocale;
  return { locale, preference };
}

function resolveSupportedLocales(args: {
  catalog?: AgentNativeI18nCatalog;
  sourceLocale: LocaleCode;
}): readonly LocaleCode[] {
  const configured = injectedAgentNativeConfig().translations?.locales;
  const catalogLocales = args.catalog?.locales?.map(({ code }) => code) ?? [];
  const candidates = configured ?? [
    ...(args.catalog?.supportedLocales ?? SUPPORTED_LOCALES),
    ...catalogLocales,
  ];
  const candidatesWithinCatalog = args.catalog?.restrictToCatalogLocales
    ? candidates.flatMap((locale) => {
        const normalized = normalizeLocaleCode(
          locale,
          args.catalog?.supportedLocales ?? [],
        );
        return normalized ? [normalized] : [];
      })
    : candidates;
  const sourceCandidates = [...candidatesWithinCatalog, args.sourceLocale];
  const supported = sourceCandidates
    .map((locale) => normalizeLocaleCode(locale, sourceCandidates))
    .filter((locale): locale is LocaleCode => locale !== null);
  const sourceLocale =
    normalizeLocaleCode(args.sourceLocale, sourceCandidates) ?? DEFAULT_LOCALE;
  return [
    sourceLocale,
    ...supported.filter((locale) => locale !== sourceLocale),
  ].filter((locale, index, all) => all.indexOf(locale) === index);
}

function resolveSupportedLocale(
  locale: LocaleCode,
  supportedLocales: readonly LocaleCode[],
  sourceLocale: LocaleCode,
): LocaleCode {
  return supportedLocales.includes(locale) ? locale : sourceLocale;
}

function normalizeLoadedMessages(value: unknown): LocaleMessages | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const maybeDefault = (value as { default?: unknown }).default;
  if (
    maybeDefault &&
    typeof maybeDefault === "object" &&
    !Array.isArray(maybeDefault)
  ) {
    return maybeDefault as LocaleMessages;
  }
  return value as LocaleMessages;
}

function mergeLocaleMessages(
  base: LocaleMessages,
  overrides?: LocaleMessages | null,
): LocaleMessages {
  if (!overrides) return base;
  const merged: LocaleMessages = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    const current = merged[key];
    if (
      current &&
      value &&
      typeof current === "object" &&
      typeof value === "object" &&
      !Array.isArray(current) &&
      !Array.isArray(value)
    ) {
      merged[key] = mergeLocaleMessages(
        current as LocaleMessages,
        value as LocaleMessages,
      );
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

function composeLocaleMessages(
  coreMessages: LocaleMessages,
  appMessages?: LocaleMessages | null,
): LocaleMessages {
  return mergeLocaleMessages(
    mergeLocaleMessages(defaultEnglishMessages, coreMessages),
    appMessages ? normalizeCoreMessageOverrides(appMessages) : null,
  );
}

/**
 * i18next's default delimiters are double braces, so a catalog string written as
 * `Delete the {team} team?` reaches the page literally with its braces. Four app catalogs shipped
 * that way (the team-delete dialog, the event-type note, the data-connections count, and the
 * template-search empty line), which reads as broken copy to a user.
 *
 * This post-processor resolves a single-brace token only when the caller actually passed that
 * value, so real literal braces stay untouched: `\frac{a}{b}` has no `a` in the options and is
 * returned unchanged, and `{{name}}` has already been interpolated before this runs (the
 * lookarounds keep the double-brace form out of reach). Nothing is invented for a missing value;
 * an unmatched `{team}` stays visible exactly as it does today, so the fix cannot blank a label.
 */
export const SINGLE_BRACE_POST_PROCESSOR = "singleBracePlaceholders";

/** i18next's own option keys, so a template `{key}` is never replaced by the translation key. */
const I18NEXT_OPTION_KEYS = new Set([
  "key",
  "lng",
  "ns",
  "defaultValue",
  "returnObjects",
  "returnDetails",
  "joinArrays",
  "postProcess",
  "interpolation",
  "nest",
  "replace",
]);

const singleBracePostProcessor = {
  type: "postProcessor" as const,
  name: SINGLE_BRACE_POST_PROCESSOR,
  process(
    value: string,
    _key: string,
    options: Record<string, unknown> | undefined,
  ) {
    if (!value || !options || value.indexOf("{") === -1) return value;
    return value.replace(
      /(?<!\{)\{([A-Za-z_][A-Za-z0-9_]*)\}(?!\})/g,
      (match, name: string) => {
        if (I18NEXT_OPTION_KEYS.has(name)) return match;
        const provided = options[name];
        if (provided === undefined || provided === null) return match;
        if (typeof provided !== "string" && typeof provided !== "number")
          return match;
        return String(provided);
      },
    );
  },
};

function createI18nInstance(args: {
  namespace: string;
  sourceLocale: LocaleCode;
  messages: LocaleMessages;
  initialLocale: LocaleCode;
  initialMessages?: LocaleMessages | null;
}): I18nInstance {
  const instance = i18next.createInstance();
  const resources: Record<string, Record<string, LocaleMessages>> = {
    [args.sourceLocale]: {
      [args.namespace]: composeLocaleMessages(
        coreMessagesForLocale(args.sourceLocale),
        args.messages,
      ),
    },
  };
  if (args.initialLocale !== args.sourceLocale) {
    resources[args.initialLocale] = {
      [args.namespace]: composeLocaleMessages(
        coreMessagesForLocale(args.initialLocale),
        args.initialMessages,
      ),
    };
  }
  instance.use(singleBracePostProcessor);
  void instance.use(initReactI18next).init({
    resources,
    lng: args.initialLocale,
    fallbackLng: args.sourceLocale,
    defaultNS: args.namespace,
    ns: [args.namespace],
    interpolation: { escapeValue: false },
    postProcess: [SINGLE_BRACE_POST_PROCESSOR],
    react: { useSuspense: false },
    returnNull: false,
    initAsync: false,
  });
  return instance;
}

function I18nRuntime({
  children,
  catalog,
  initialLocale,
  initialPreference,
  initialMessages,
  persistPreference = true,
  sessionAuthenticated,
}: AgentNativeI18nProviderProps & { sessionAuthenticated: boolean }) {
  const namespace = catalog?.namespace ?? "translation";
  const sourceLocale = catalog?.sourceLocale ?? DEFAULT_LOCALE;
  const sourceMessages = catalog?.messages ?? {};
  const loadMessages = catalog?.loadMessages;
  const coreMessageOverrides = catalog?.coreMessageOverrides;
  const localeMetadata = useMemo(
    () => catalogLocaleMetadata(catalog?.locales),
    [catalog?.locales],
  );
  const supportedLocales = useMemo(
    () => resolveSupportedLocales({ catalog, sourceLocale }),
    [catalog, sourceLocale],
  );
  const hydration = readHydrationPayload();
  const initialState = useMemo(
    () =>
      resolveInitialState({
        initialLocale,
        initialPreference,
        sourceLocale,
        supportedLocales,
      }),
    [initialLocale, initialPreference, sourceLocale, supportedLocales],
  );
  const [preference, setPreferenceState] = useState<LocalePreference>(
    initialState.preference,
  );
  const [locale, setLocale] = useState<LocaleCode>(() => {
    publishUiLocale(initialState.locale);
    return initialState.locale;
  });
  useEffect(() => {
    publishUiLocale(locale);
  }, [locale]);
  const [loading, setLoading] = useState(false);
  const i18nRef = useRef<I18nInstance | null>(null);
  const appMessagesLoadedRef = useRef<Set<LocaleCode> | null>(null);
  const appMessagesRef = useRef<Map<LocaleCode, LocaleMessages> | null>(null);
  const coreMessagesLoadedRef = useRef<Set<LocaleCode> | null>(null);

  if (!i18nRef.current) {
    const preloadedMessages = normalizeLoadedMessages(
      hydration.locale === initialState.locale && hydration.messages
        ? hydration.messages
        : initialMessages,
    );
    const resolvedSourceMessages = normalizeCoreMessageOverrides(
      hydration.locale === sourceLocale && hydration.messages
        ? hydration.messages
        : sourceMessages,
    );
    i18nRef.current = createI18nInstance({
      namespace,
      sourceLocale,
      messages: resolvedSourceMessages,
      initialLocale: initialState.locale,
      initialMessages: preloadedMessages,
    });
    appMessagesRef.current = new Map([[sourceLocale, resolvedSourceMessages]]);
    appMessagesLoadedRef.current = new Set([sourceLocale]);
    if (initialState.locale !== sourceLocale && preloadedMessages) {
      appMessagesRef.current.set(
        initialState.locale,
        normalizeCoreMessageOverrides(preloadedMessages),
      );
      appMessagesLoadedRef.current.add(initialState.locale);
    }
    coreMessagesLoadedRef.current = new Set(
      [sourceLocale, initialState.locale].filter(
        (candidate) => candidate === DEFAULT_LOCALE,
      ),
    );
  }

  const i18n = i18nRef.current;

  useEffect(() => {
    if (i18n.hasResourceBundle(sourceLocale, namespace)) {
      const normalizedSourceMessages =
        normalizeCoreMessageOverrides(sourceMessages);
      appMessagesRef.current?.set(sourceLocale, normalizedSourceMessages);
      i18n.addResourceBundle(
        sourceLocale,
        namespace,
        normalizedSourceMessages,
        true,
        true,
      );
    }
  }, [i18n, namespace, sourceLocale, sourceMessages]);

  useEffect(() => {
    const nextLocale =
      preference === "system"
        ? resolveLocaleFromCandidates(
            browserLanguageCandidates(),
            supportedLocales,
          )
        : preference;
    setLocale(
      resolveSupportedLocale(nextLocale, supportedLocales, sourceLocale),
    );
  }, [preference, sourceLocale, supportedLocales]);

  useEffect(() => {
    let cancelled = false;

    async function applyLocale() {
      setLoading(true);
      try {
        const shouldLoadAppMessages =
          locale !== sourceLocale && !appMessagesLoadedRef.current?.has(locale);
        const shouldLoadCoreMessages =
          !coreMessagesLoadedRef.current?.has(locale);

        if (shouldLoadAppMessages || shouldLoadCoreMessages) {
          const preloaded =
            hydration.locale === locale && hydration.messages
              ? hydration.messages
              : initialLocale === locale && initialMessages
                ? initialMessages
                : null;
          const [coreMessages, loadedAppMessages, loadedCoreOverrides] =
            await Promise.all([
              shouldLoadCoreMessages
                ? loadCoreMessagesForLocale(locale)
                : Promise.resolve<LocaleMessages>({}),
              shouldLoadAppMessages
                ? Promise.resolve(preloaded ?? loadMessages?.(locale))
                : Promise.resolve(null),
              shouldLoadCoreMessages
                ? loadAgentNativeI18nLocale(coreMessageOverrides?.[locale])
                : Promise.resolve(null),
            ]);
          const existingMessages = normalizeLoadedMessages(
            i18n.getResourceBundle(locale, namespace),
          );
          const loadedMessages = normalizeLoadedMessages(loadedAppMessages);
          if (loadedMessages) {
            appMessagesRef.current?.set(
              locale,
              normalizeCoreMessageOverrides(loadedMessages),
            );
          }
          const appMessages = appMessagesRef.current?.get(locale) ?? null;
          const resolvedCoreMessages = mergeLocaleMessages(
            coreMessages,
            loadedCoreOverrides
              ? normalizeCoreMessageOverrides(loadedCoreOverrides)
              : null,
          );
          const nextMessages = shouldLoadCoreMessages
            ? composeLocaleMessages(resolvedCoreMessages, appMessages)
            : mergeLocaleMessages(existingMessages ?? {}, appMessages);
          i18n.addResourceBundle(locale, namespace, nextMessages, true, true);
          if (shouldLoadCoreMessages) {
            coreMessagesLoadedRef.current?.add(locale);
          }
          if (shouldLoadAppMessages) {
            appMessagesLoadedRef.current?.add(locale);
          }
        }
        if (!cancelled) {
          await i18n.changeLanguage(locale);
        }
      } catch (error) {
        if (!cancelled) {
          console.error(
            `[agent-native] Failed to load ${locale} messages; falling back to ${sourceLocale}`,
            error,
          );
          setLocale(sourceLocale);
          await i18n.changeLanguage(sourceLocale).catch((fallbackError) => {
            console.error(
              `[agent-native] Failed to switch to source locale ${sourceLocale}`,
              fallbackError,
            );
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void applyLocale();
    return () => {
      cancelled = true;
    };
  }, [
    hydration.locale,
    hydration.messages,
    i18n,
    initialLocale,
    initialMessages,
    coreMessageOverrides,
    loadMessages,
    localeMetadata,
    locale,
    namespace,
    sourceLocale,
    supportedLocales,
  ]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const dir = localeDirection(locale, localeMetadata);
    const root = document.documentElement;
    root.setAttribute("lang", locale);
    root.setAttribute("dir", dir);
    root.setAttribute("data-locale", locale);
  }, [locale, localeMetadata]);

  useEffect(() => {
    if (!persistPreference || !sessionAuthenticated) return;
    let cancelled = false;
    callAction<LocalizationPreference>(
      "get-localization-preference",
      undefined,
      { method: "GET" },
    )
      .then((value) => {
        if (cancelled) return;
        const normalized = normalizeLocalizationPreference(
          value,
          supportedLocales,
        ).locale;
        setPreferenceState(normalized);
        writeStoredPreference(normalized);
      })
      .catch(() => {
        // Anonymous/public routes use localStorage/browser language only.
      });
    return () => {
      cancelled = true;
    };
  }, [persistPreference, sessionAuthenticated, supportedLocales]);

  // A page that sets its own language and saves no preference keeps it, even
  // when another tab stores a different one.
  const followsOtherTabs = persistPreference || !initialLocale;
  useEffect(() => {
    if (typeof window === "undefined" || !followsOtherTabs) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== LOCALE_STORAGE_KEY || event.newValue == null) return;
      setPreferenceState(
        normalizeLocalizationPreference(event.newValue, supportedLocales)
          .locale,
      );
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [followsOtherTabs, supportedLocales]);

  useEffect(() => {
    if (!persistPreference || !sessionAuthenticated) return;
    void setClientAppState(
      "localization",
      {
        locale,
        preference,
        dir: localeDirection(locale, localeMetadata),
      },
      { requestSource: "localization" },
    ).catch(() => {
      // Public/anonymous pages cannot write app-state; localization still works.
    });
  }, [
    locale,
    localeMetadata,
    persistPreference,
    preference,
    sessionAuthenticated,
  ]);

  const setPreference = useCallback(
    async (next: LocalePreference) => {
      const normalized = normalizeLocalizationPreference(
        next,
        supportedLocales,
      ).locale;
      setPreferenceState(normalized);
      writeStoredPreference(normalized);
      if (!persistPreference) return;
      try {
        await callAction<LocalizationPreference>(
          "set-localization-preference",
          {
            locale: normalized,
          },
        );
      } catch (error) {
        const status = (error as { status?: unknown })?.status;
        if (status !== 401 && status !== 403) {
          throw error;
        }
      }
    },
    [persistPreference, supportedLocales],
  );

  const context = useMemo<LocaleContextValue>(
    () => ({
      locale,
      sourceLocale,
      preference,
      dir: localeDirection(locale, localeMetadata),
      metadata: localeMetadataFor(locale, localeMetadata),
      localeMetadata,
      setPreference,
      loading,
      supportedLocales,
    }),
    [
      loading,
      locale,
      preference,
      setPreference,
      sourceLocale,
      supportedLocales,
      localeMetadata,
    ],
  );

  return (
    <LocaleContext.Provider value={context}>
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </LocaleContext.Provider>
  );
}

function SessionAwareI18nRuntime(
  props: Omit<AgentNativeI18nProviderProps, "persistPreference"> & {
    persistPreference: true;
  },
) {
  const { status } = useSession();
  return (
    <I18nRuntime {...props} sessionAuthenticated={status === "authenticated"} />
  );
}

export function AgentNativeI18nProvider(props: AgentNativeI18nProviderProps) {
  if (props.persistPreference === false) {
    return <I18nRuntime {...props} sessionAuthenticated />;
  }
  return <SessionAwareI18nRuntime {...props} persistPreference />;
}

export function useLocale(): LocaleContextValue {
  const value = useContext(LocaleContext);
  if (!value) {
    throw new Error("useLocale must be used within AgentNativeI18nProvider");
  }
  return value;
}

export function useOptionalLocale(): LocaleContextValue | null {
  return useContext(LocaleContext);
}

function flattenMessages(
  value: unknown,
  prefix = "",
  out: Record<string, string> = {},
) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [key, child] of Object.entries(value)) {
    const nextKey = prefix ? `${prefix}.${key}` : key;
    if (typeof child === "string") {
      out[nextKey] = child;
    } else {
      flattenMessages(child, nextKey, out);
    }
  }
  return out;
}

const DEFAULT_ENGLISH_MESSAGES = flattenMessages(defaultEnglishMessages);

function interpolateFallbackMessage(
  template: string,
  options?: Record<string, unknown>,
) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const value = options?.[name];
    return value == null ? "" : String(value);
  });
}

function humanizeFallbackKey(key: string) {
  const lastSegment = key.split(".").filter(Boolean).pop() ?? key;
  const words = lastSegment
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key;
}

function fallbackMessage(key: string, options?: Record<string, unknown>) {
  const count = Number(options?.count);
  const pluralKey =
    Number.isFinite(count) && count === 1 ? `${key}_one` : `${key}_other`;
  const template =
    DEFAULT_ENGLISH_MESSAGES[pluralKey] ?? DEFAULT_ENGLISH_MESSAGES[key];
  return template
    ? interpolateFallbackMessage(template, options)
    : humanizeFallbackKey(key);
}

function preserveTranslatedUserValues(
  translated: string,
  options?: Record<string, unknown>,
) {
  const defaultValue = options?.defaultValue;
  return typeof defaultValue === "string" && translated === defaultValue
    ? interpolateFallbackMessage(defaultValue, options)
    : translated;
}

const readGlobalI18n: () => I18nInstance | undefined = getI18n;
let standaloneTranslationOptions: { i18n: I18nInstance } | undefined;

function standaloneSourceTranslation() {
  return (standaloneTranslationOptions ??= {
    i18n: createI18nInstance({
      namespace: "translation",
      sourceLocale: DEFAULT_LOCALE,
      messages: {},
      initialLocale: DEFAULT_LOCALE,
    }),
  });
}

export function useT() {
  const context = useContext(LocaleContext);
  const { i18n, t } = useTranslation(
    undefined,
    readGlobalI18n() ? undefined : standaloneSourceTranslation(),
  );
  const sourceLocale = context?.sourceLocale ?? DEFAULT_LOCALE;
  return useCallback(
    (key: string, options?: Record<string, unknown>) => {
      const translated = t(key, options);
      if (translated !== key)
        return preserveTranslatedUserValues(translated, options);
      const getFixedT = (
        i18n as { getFixedT?: (locale: LocaleCode) => typeof t }
      ).getFixedT;
      const sourceFallback = getFixedT?.(sourceLocale)(key, options);
      if (sourceFallback && sourceFallback !== key)
        return preserveTranslatedUserValues(sourceFallback, options);
      return fallbackMessage(key, options);
    },
    [i18n, sourceLocale, t],
  );
}

export function useIconPickerLabels() {
  const t = useT();
  return {
    allCategories: t("iconPicker.allCategories"),
    loadError: t("iconPicker.loadError"),
    saveError: t("iconPicker.saveError"),
    uploadFailed: t("iconPicker.uploadFailed"),
    uploadTooLarge: t("iconPicker.uploadTooLarge"),
    uploadUnsupportedType: t("iconPicker.uploadUnsupportedType"),
    retry: t("iconPicker.retry"),
    uploadHint: t("iconPicker.uploadHint"),
    colorNames: Object.fromEntries(
      Object.keys(defaultEnglishMessages.iconPicker.colorNames).map((color) => [
        color,
        t(`iconPicker.colorNames.${color}`),
      ]),
    ),
    categoryNames: Object.fromEntries(
      Object.keys(defaultEnglishMessages.iconPicker.categoryNames).map(
        (category) => [category, t(`iconPicker.categoryNames.${category}`)],
      ),
    ),
    groupNames: Object.fromEntries(
      Object.keys(defaultEnglishMessages.iconPicker.groupNames).map((group) => [
        group,
        t(`iconPicker.groupNames.${group}`),
      ]),
    ),
  };
}

export function useFormatters() {
  const context = useContext(LocaleContext);
  const locale = context?.locale ?? DEFAULT_LOCALE;
  return useMemo(
    () => ({
      formatDate(
        value: Date | number | string,
        options?: Intl.DateTimeFormatOptions,
      ) {
        return new Intl.DateTimeFormat(locale, options).format(
          value instanceof Date ? value : new Date(value),
        );
      },
      formatNumber(value: number, options?: Intl.NumberFormatOptions) {
        return new Intl.NumberFormat(locale, options).format(value);
      },
      formatRelativeTime(
        value: number,
        unit: Intl.RelativeTimeFormatUnit,
        options?: Intl.RelativeTimeFormatOptions,
      ) {
        return new Intl.RelativeTimeFormat(locale, options).format(value, unit);
      },
      formatList(value: string[], options?: Intl.ListFormatOptions) {
        return new Intl.ListFormat(locale, options).format(value);
      },
      /** When a limit resets, in local time: "4:00 PM", "Thu 1:00 AM", or "December 31 at 4:00 PM". */
      formatResetTime(value: Date | number | string, now = new Date()) {
        const at = value instanceof Date ? value : new Date(value);
        const options: Intl.DateTimeFormatOptions =
          at.toDateString() === now.toDateString()
            ? { timeStyle: "short" }
            : at.getTime() - now.getTime() < 6 * 24 * 60 * 60 * 1000
              ? { weekday: "short", hour: "numeric", minute: "2-digit" }
              : {
                  month: "long",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                };
        return new Intl.DateTimeFormat(locale, options).format(at);
      },
    }),
    [locale],
  );
}
