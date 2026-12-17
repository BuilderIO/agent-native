import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

import { agentNative } from "@agent-native/core/vite";
import { scopeHouseKitStyles } from "@agent-native/toolkit/app/house/scope-css";
import { reactRouter } from "@react-router/dev/vite";
import type { Plugin as PostcssPlugin } from "postcss";
import { defineConfig, type Plugin } from "vite";

import { devCriticalCssCachePlugin } from "./app/dev-critical-css-cache.ts";
import { stripDevSourcemapsPlugin } from "./app/dev-sourcemap-strip.ts";
import { scopeHouseCalendarStyles } from "./app/house-calendar-css.ts";
import {
  calendarTabletWidthQuery,
  calendarTabletWidthShell,
} from "./app/lib/calendar-phone-viewport.ts";
import { isMalformedPercentPath } from "./shared/malformed-url.ts";

const require = createRequire(import.meta.url);

function loadTablerIconMap(): Map<string, string> {
  const map = new Map<string, string>();
  const entry = join(
    dirname(require.resolve("@tabler/icons-react/package.json")),
    "dist",
    "esm",
    "tabler-icons-react.mjs",
  );
  const content = readFileSync(entry, "utf8");
  const lineRe =
    /^export\s*\{([^}]+)\}\s*from\s*'\.\/icons\/([^']+\.mjs)';\s*$/gm;
  let lineMatch: RegExpExecArray | null;
  while ((lineMatch = lineRe.exec(content)) !== null) {
    const exportsPart = lineMatch[1];
    const file = lineMatch[2];
    if (!exportsPart || !file) continue;
    for (const part of exportsPart.split(",")) {
      const m = part.trim().match(/^default\s+as\s+([A-Za-z0-9_$]+)$/);
      if (m?.[1]) map.set(m[1], file);
    }
  }
  return map;
}

function directTablerIconsPlugin(): Plugin {
  let iconMap: Map<string, string> | undefined;
  return {
    name: "direct-tabler-icons",
    enforce: "pre",
    transform(code, id) {
      if (!code.includes("@tabler/icons-react")) return null;
      const cleanId = id.split("?")[0] ?? id;
      if (!/\.(?:[cm]?[jt]sx?)$/.test(cleanId)) return null;
      if (cleanId.includes("@tabler/icons-react")) return null;
      iconMap ??= loadTablerIconMap();
      const map = iconMap;
      const next = code.replace(
        /\bimport\s*\{([^}]+)\}\s*from\s*["']@tabler\/icons-react["'];?/g,
        (full, rawSpecs: string) => {
          const specs = rawSpecs
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          if (specs.length === 0) return full;
          if (specs.some((s) => /^type\s+/.test(s))) return full;
          const direct: string[] = [];
          const fallback: string[] = [];
          for (const spec of specs) {
            const m = spec.match(
              /^([A-Za-z0-9_$]+)(?:\s+as\s+([A-Za-z0-9_$]+))?$/,
            );
            const exported = m?.[1];
            const local = m?.[2] ?? exported;
            const file = exported ? map.get(exported) : undefined;
            if (file && local) {
              direct.push(
                `import ${local} from "@tabler/icons-react/dist/esm/icons/${file}";`,
              );
            } else {
              fallback.push(spec);
            }
          }
          if (direct.length === 0) return full;
          if (fallback.length > 0) {
            direct.push(
              `import { ${fallback.join(", ")} } from "@tabler/icons-react";`,
            );
          }
          return direct.join("\n");
        },
      );
      return next !== code ? { code: next, map: null } : null;
    },
  };
}

export function lazyToolkitBoundariesPlugin(): Plugin {
  return {
    name: "lazy-toolkit-boundaries",
    enforce: "pre",
    transform(code, id) {
      const cleanId = (id.split("?")[0] ?? id).replace(/\\/g, "/");
      if (
        (cleanId.includes("/packages/toolkit/src/ui/base-ui/") ||
          cleanId.endsWith("/packages/toolkit/src/design-system/index.ts")) &&
        code.includes('from "@agent-native/design-system"')
      ) {
        const next = code.replace(
          /from "@agent-native\/design-system"/g,
          'from "@agent-native/design-system/catalog"',
        );
        if (next !== code) return { code: next, map: null };
      }
      if (cleanId.endsWith("/app/shared/AppShellSkeleton.tsx")) {
        const next = code
          .replace(
            'import { PromptHome } from "../../app-shell/PromptHome.js";',
            'import { Suspense as __AnSuspense, lazy as __anLazy, type ComponentProps as __AnProps } from "react";\nconst __PromptHomeLazy = __anLazy(() => import("../../app-shell/PromptHome.js").then((m) => ({ default: m.PromptHome })));\nfunction PromptHome(props: __AnProps<typeof __PromptHomeLazy>) { return <__AnSuspense fallback={null}><__PromptHomeLazy {...props} /></__AnSuspense>; }',
          )
          .replace(
            'import { AgentSuggestionBar } from "../../composer/AgentSuggestionBar.js";',
            'const __AgentSuggestionBarLazy = __anLazy(() => import("../../composer/AgentSuggestionBar.js").then((m) => ({ default: m.AgentSuggestionBar })));\nfunction AgentSuggestionBar(props: __AnProps<typeof __AgentSuggestionBarLazy>) { return <__AnSuspense fallback={null}><__AgentSuggestionBarLazy {...props} /></__AnSuspense>; }',
          );
        if (next !== code) return { code: next, map: null };
      }
      if (cleanId.endsWith("/app/chat/ConnectToYourAgent.tsx")) {
        const next = code.replace(
          'import { McpHostMark } from "../resources/McpAccessSettings.js";',
          'import { Suspense as __AnSuspense, lazy as __anLazy, type ComponentProps as __AnProps } from "react";\nconst __McpHostMarkLazy = __anLazy(() => import("../resources/McpAccessSettings.js").then((m) => ({ default: m.McpHostMark })));\nfunction McpHostMark(props: __AnProps<typeof __McpHostMarkLazy>) { return <__AnSuspense fallback={null}><__McpHostMarkLazy {...props} /></__AnSuspense>; }',
        );
        if (next !== code) return { code: next, map: null };
      }
      return null;
    },
  };
}

function malformedRequestRecoveryPlugin(): Plugin {
  return {
    name: "calendar-malformed-request-recovery",
    apply: "serve",
    enforce: "pre",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const requestUrl = req.url;
        if (typeof requestUrl !== "string" || !requestUrl.includes("%")) {
          next();
          return;
        }
        const pathname = requestUrl.split(/[?#]/, 1)[0] ?? "";
        if (!isMalformedPercentPath(pathname)) {
          next();
          return;
        }
        res.statusCode = 302;
        res.setHeader("Location", "/");
        res.end();
      });
    },
  };
}

const reactRouterPlugins = reactRouter as unknown as () => Plugin[];
const agentNativePlugins = agentNative as unknown as (
  options?: Parameters<typeof agentNative>[0],
) => Plugin[];

type BuildEnv = Record<string, string | undefined>;

function git(args: string[]): string | undefined {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return undefined;
  }
}

export function resolveCalendarSourceSha(
  env: BuildEnv = process.env,
  readHead: () => string | undefined = () => git(["rev-parse", "HEAD"]),
): string {
  const candidates = [
    readHead(),
    env.CALENDAR_SOURCE_SHA,
    env.COMMIT_REF,
    env.GITHUB_SHA,
  ];
  for (const candidate of candidates) {
    const sha = candidate?.trim().toLowerCase();
    if (sha && /^[a-f0-9]{40}$/.test(sha)) return sha;
  }
  return "0".repeat(40);
}

function seconds(value: string | undefined): number | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0
    ? Math.floor(parsed)
    : undefined;
}

export function resolveCalendarWebVersion(
  env: BuildEnv = process.env,
  readCommitSeconds: () => number | undefined = () =>
    seconds(git(["log", "-1", "--format=%ct"])),
  now: () => number = Date.now,
): number {
  return (
    seconds(env.CALENDAR_WEB_VERSION) ??
    seconds(env.SOURCE_DATE_EPOCH) ??
    readCommitSeconds() ??
    Math.floor(now() / 1000)
  );
}

function calendarTabletWidthShellStyles(): PostcssPlugin {
  return {
    postcssPlugin: "calendar-tablet-width-shell",
    AtRule: {
      media(rule) {
        if (calendarTabletWidthShell) return;
        rule.params = rule.params
          .split(calendarTabletWidthQuery)
          .join("not all");
      },
    },
  };
}

export function calendarAppConfig(command: "serve" | "build") {
  return {
    css: {
      postcss: {
        plugins: [
          scopeHouseCalendarStyles(),
          calendarTabletWidthShellStyles(),
          scopeHouseKitStyles("calendar-2", "house-v2.css"),
        ],
      },
    },
    // Tiny shared modules compete with the session request on a cold load.
    // Include shared workspace dependencies alongside installed packages.
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  {
                    name: "calendar-vendor",
                    test: /[\\/](?:node_modules|packages[\\/](?:core|toolkit)[\\/]src)[\\/]/,
                    tags: ["$initial" as const],
                    minShareCount: 2,
                    entriesAware: true,
                    entriesAwareMergeThreshold: 4 * 1024,
                  },
                ],
              },
            },
          },
        },
      },
    },
    server: {
      port: 8110,
      warmup: {
        clientFiles: [
          "app/entry.client.tsx",
          "app/root.tsx",
          "app/routes/studio-shell.tsx",
          "app/routes/home.tsx",
          "app/routes/event.$eventId.tsx",
          "app/components/LazyCalendarStudio.tsx",
          "app/components/CalendarStudio.tsx",
        ],
      },
    },
    optimizeDeps: {
      include: [
        "@agent-native/toolkit > culori",
        "@agent-native/toolkit > date-fns",
        "@agent-native/toolkit > react-day-picker",
        "@agent-native/design-system > colorjs.io",
        "@agent-native/toolkit > colorjs.io",
        "@agent-native/core > zod",
        "@agent-native/toolkit > zod",
        "colorjs.io",
        "parse5",
        "zod",
        "d3-cam02",
        "rrule",
      ],
      entries: [
        "app/entry.client.tsx",
        "app/root.tsx",
        "app/routes/studio-shell.tsx",
        "app/routes/home.tsx",
        "app/routes/event.$eventId.tsx",
      ],
    },
    define: {
      __CALENDAR_WEB_VERSION__: JSON.stringify(resolveCalendarWebVersion()),
      __CALENDAR_SOURCE_SHA__: JSON.stringify(resolveCalendarSourceSha()),
    },
    plugins: [
      directTablerIconsPlugin(),
      lazyToolkitBoundariesPlugin(),
      devCriticalCssCachePlugin(),
      stripDevSourcemapsPlugin(),
      ...reactRouterPlugins(),
      malformedRequestRecoveryPlugin(),
      ...agentNativePlugins({
        ...(command === "build" ? { routeWarmup: "marked" } : {}),
        ssrStubs: ["shiki"],
      }),
      {
        name: "lazy-toolkit-locales",
        config: () => ({
          define: { __AGENT_NATIVE_LAZY_TOOLKIT_LOCALES__: "true" },
        }),
      },
    ],
  };
}

export default defineConfig(({ command }) => calendarAppConfig(command));
