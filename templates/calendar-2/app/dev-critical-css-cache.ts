import type { Plugin } from "vite";

const CRITICAL_CSS_PATH = "/@react-router/critical.css";
const CRITICAL_CSS_WARM_HEADER = "x-calendar-critical-css-warm";

/**
 * The render-blocking stylesheets the document links. A cold dev server
 * transforms each one on first request (Tailwind/PostCSS over the whole source
 * tree), so the browser paints nothing until they resolve. Warming them beside
 * the critical CSS moves that transform into the ready window.
 */
export const CALENDAR_DEV_STYLESHEET_PATHS = [
  "/app/global.css",
  "/app/theme/base.css",
  "/app/house-calendar.css",
  "/app/house/house-v2.css",
] as const;

type CriticalCssRequest = {
  url?: string | undefined;
  headers: Record<string, string | string[] | undefined>;
};

type CriticalCssResponse = {
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
};

type CriticalCssNext = () => void;

export type DevCriticalCssCacheState = {
  middleware: (
    request: CriticalCssRequest,
    response: CriticalCssResponse,
    next: CriticalCssNext,
  ) => void;
  invalidate: () => void;
  warm: () => Promise<void>;
};

/**
 * React Router's dev server recomputes the critical CSS for the whole client
 * module graph on every request, synchronously, and answers with the same bytes
 * for every pathname. That computation starves the same single-threaded server
 * of the module responses hydration needs. Cache the one result and re-warm in
 * the background when a stylesheet changes.
 */
export function createDevCriticalCssCacheState(
  loadCriticalCss: () => Promise<string | undefined>,
  warmExtra?: () => Promise<unknown>,
): DevCriticalCssCacheState {
  let cached: string | undefined;
  let warming: Promise<void> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const warm = (): Promise<void> => {
    if (cached !== undefined) return Promise.resolve();
    warming ??= (async () => {
      const [css] = await Promise.allSettled([
        loadCriticalCss(),
        warmExtra?.() ?? Promise.resolve(),
      ]);
      if (css.status === "fulfilled" && css.value) cached = css.value;
    })()
      .catch(() => undefined)
      .finally(() => {
        warming = undefined;
      });
    return warming;
  };

  const invalidate = () => {
    cached = undefined;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      void warm();
    }, 250);
  };

  const middleware = (
    request: CriticalCssRequest,
    response: CriticalCssResponse,
    next: CriticalCssNext,
  ) => {
    if (cached === undefined && warming === undefined) {
      void warm();
    }
    const path = (request.url ?? "").split("?")[0];
    if (path !== CRITICAL_CSS_PATH) {
      next();
      return;
    }
    if (
      String(request.headers[CRITICAL_CSS_WARM_HEADER] ?? "") === "1" ||
      cached === undefined
    ) {
      next();
      return;
    }
    response.setHeader("Content-Type", "text/css");
    response.end(cached);
  };

  return { middleware, invalidate, warm };
}

export function devCriticalCssCachePlugin(): Plugin {
  return {
    name: "calendar-dev-critical-css-cache",
    apply: "serve",
    enforce: "pre",
    configureServer(server) {
      const warmHeader = { [CRITICAL_CSS_WARM_HEADER]: "1" };
      const resolvePort = () => {
        const address = server.httpServer?.address();
        return address && typeof address === "object"
          ? address.port
          : server.config.server.port;
      };
      const fetchFromServer = async (path: string, headers: HeadersInit) => {
        const port = resolvePort();
        if (!port) return undefined;
        return fetch(`http://127.0.0.1:${port}${path}`, {
          headers,
          signal: AbortSignal.timeout(90_000),
        });
      };
      const state = createDevCriticalCssCacheState(
        async () => {
          const response = await fetchFromServer(
            `${CRITICAL_CSS_PATH}?pathname=/`,
            warmHeader,
          );
          if (
            !response?.ok ||
            !response.headers.get("content-type")?.includes("text/css")
          ) {
            return undefined;
          }
          return response.text();
        },
        () =>
          Promise.allSettled(
            CALENDAR_DEV_STYLESHEET_PATHS.map(async (path) => {
              const response = await fetchFromServer(path, {
                accept: "text/css",
              });
              await response?.body?.cancel();
            }),
          ),
      );
      const isDocumentRequest = (path: string) =>
        path === "/" ||
        (!path.startsWith("/@") &&
          !path.startsWith("/_agent-native/") &&
          !/\.[a-z0-9]+$/i.test(path));
      server.middlewares.use((request, response, next) => {
        const path = (request.url ?? "").split("?")[0] ?? "";
        if (isDocumentRequest(path)) {
          // Readiness must not precede the stylesheet transforms, or the first
          // document paints only after the browser waits on them.
          void state.warm().finally(() => {
            state.middleware(
              request as unknown as CriticalCssRequest,
              response as unknown as CriticalCssResponse,
              next,
            );
          });
          return;
        }
        state.middleware(
          request as unknown as CriticalCssRequest,
          response as unknown as CriticalCssResponse,
          next,
        );
      });
      const httpServer = server.httpServer;
      if (httpServer?.listening) state.invalidate();
      else httpServer?.once("listening", state.invalidate);
      server.watcher.on("change", (file) => {
        if (file.endsWith(".css")) state.invalidate();
      });
    },
  };
}
