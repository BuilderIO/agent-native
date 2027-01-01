import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ALL_GUARD_NAMES,
  checkDisk,
  LOW_DISK_FREE_BYTES,
  parseDoctorArgs,
  runDoctor,
  runDoctorBuildHook,
  runDoctorScan,
  shouldFailBuild,
  type DoctorIo,
} from "./doctor.js";

const AGENTKIT_CHAT_MIGRATION_GUIDE_URL = new URL(
  "../../docs/migrations/agentkit-chat.md",
  import.meta.url,
).href;

const tmpRoots: string[] = [];
const doctorEnvironmentKeys = [
  "APP_NAME",
  "AGENT_NATIVE_WORKSPACE_APP_ID",
  "VITE_AGENT_NATIVE_WORKSPACE_APP_ID",
  "DATABASE_URL",
  "SENTRY_SERVER_DSN",
  "SENTRY_CLIENT_DSN",
  "SENTRY_DSN",
  "VITE_SENTRY_CLIENT_DSN",
  "VITE_SENTRY_DSN",
  "SENTRY_CLIENT_KEY",
  "VITE_SENTRY_CLIENT_KEY",
  "SENTRY_PROJECT_ID",
  "VITE_SENTRY_PROJECT_ID",
  "SENTRY_INGEST_HOST",
  "VITE_SENTRY_INGEST_HOST",
  "SENTRY_AUTH_TOKEN",
  "SENTRY_ORG",
  "SENTRY_ORG_SLUG",
  "SENTRY_PROJECT",
  "SENTRY_CLIENT_PROJECT",
  "AUTH_SSO",
  "AUTH_SCIM",
  "VITE_AMPLITUDE_API_KEY",
  "MICROSOFT_TEAMS_APP_ID",
  "MICROSOFT_TEAMS_APP_PASSWORD",
] as const;

beforeEach(() => {
  for (const key of doctorEnvironmentKeys) {
    vi.stubEnv(key, key === "DATABASE_URL" ? "postgres://doctor-test" : "");
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  for (const root of tmpRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function makeTempAppRoot(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "an-doctor-cli-"));
  tmpRoots.push(root);
  if (files[".env"] === undefined) {
    fs.writeFileSync(
      path.join(root, ".env"),
      "DATABASE_URL=postgres://localhost/doctor-test\n",
    );
  }
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return root;
}

function captureIo(): { io: DoctorIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  return { out, err, io: { log: (m) => out.push(m), err: (m) => err.push(m) } };
}

const VIOLATION_FILES = {
  "package.json": JSON.stringify({
    name: "app",
    scripts: { build: "drizzle-kit push --force" },
  }),
};

const CLEAN_FILES = {
  "package.json": JSON.stringify({
    name: "app",
    dependencies: { "@agent-native/core": "^0.198.0" },
    scripts: { build: "vite build" },
  }),
};

describe("parseDoctorArgs", () => {
  it("parses all flags", () => {
    expect(
      parseDoctorArgs([
        "--json",
        "--strict",
        "--only",
        "no-drizzle-push,no-env-mutation",
        "--cwd",
        "/tmp/app",
      ]),
    ).toEqual({
      json: true,
      strict: true,
      only: ["no-drizzle-push", "no-env-mutation"],
      cwd: "/tmp/app",
    });
  });

  it("parses --help, --fix and --disk", () => {
    expect(parseDoctorArgs(["--help"])).toEqual({ help: true });
    expect(parseDoctorArgs(["--fix"])).toEqual({ fix: true });
    expect(parseDoctorArgs(["--disk"])).toEqual({ disk: true });
  });
});

describe("runDoctorScan", () => {
  it("finds no violations in a clean app root", () => {
    const root = makeTempAppRoot(CLEAN_FILES);
    const report = runDoctorScan({ root });
    expect(report.ok).toBe(true);
    expect(report.findings).toHaveLength(0);
    expect(report.warnings).toHaveLength(0);
    expect(report.guardsRun.sort()).toEqual([...ALL_GUARD_NAMES].sort());
  });

  it("reports violations from a bad app root", () => {
    const root = makeTempAppRoot(VIOLATION_FILES);
    const report = runDoctorScan({ root });
    expect(report.ok).toBe(false);
    expect(report.findings.some((f) => f.guard === "no-drizzle-push")).toBe(
      true,
    );
  });

  it("lets tests read the configuration keys agent-native.json names, and nothing else", () => {
    const testRead = "export const base = process.env.FLOWS_BASE;\n";
    const files = {
      ...CLEAN_FILES,
      "tests/flows.spec.ts": testRead,
      "server/lib/base.ts": testRead,
    };
    const flagged = (root: string) =>
      runDoctorScan({ root, only: ["no-env-credentials"] }).findings.map(
        (finding) => finding.file,
      );

    expect(flagged(makeTempAppRoot(files)).sort()).toEqual([
      "server/lib/base.ts",
      "tests/flows.spec.ts",
    ]);
    expect(
      flagged(
        makeTempAppRoot({
          ...files,
          "agent-native.json": JSON.stringify({
            doctor: { testEnvKeys: ["FLOWS_BASE"] },
          }),
        }),
      ),
    ).toEqual(["server/lib/base.ts"]);
  });

  it("refuses a malformed or credential-like doctor.testEnvKeys", () => {
    for (const testEnvKeys of ["FLOWS_BASE", ["flows-base"], ["STRIPE_KEY"]]) {
      const root = makeTempAppRoot({
        ...CLEAN_FILES,
        "agent-native.json": JSON.stringify({ doctor: { testEnvKeys } }),
      });
      expect(() => runDoctorScan({ root })).toThrow(/testEnvKeys/);
    }
  });

  it("reports empty migration plugins before they reach a generated app build", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/db.ts":
        'export default runMigrations([], { table: "app_migrations" });\n',
    });
    const report = runDoctorScan({ root });

    expect(report.ok).toBe(false);
    expect(report.findings).toEqual([
      expect.objectContaining({
        guard: "no-empty-migrations",
        file: "server/plugins/db.ts",
      }),
    ]);
  });

  it("reports server plugins without a default export", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/side-effect.ts":
        'import { registerThing } from "../thing";\nregisterThing();\n',
      "server/plugins/named.js": "export const plugin = () => {};\n",
      "server/plugins/commented.ts":
        '// export default defineNitroPlugin(() => {});\nconst s = "export default x";\n',
      "server/plugins/nested/helper.ts": "registerThing();\n",
      "server/plugins/module.mjs": "registerThing();\n",
      "server/plugins/view.tsx": "registerThing();\n",
      "server/plugins/types.d.ts": "export type Foo = string;\n",
      "server/plugins/declared.d.ts": "export default function init(): void;\n",
    });
    const report = runDoctorScan({
      root,
      only: ["server-plugin-default-export"],
    });

    expect(report.ok).toBe(false);
    expect(report.findings.map((f) => f.file)).toEqual([
      "server/plugins/commented.ts",
      "server/plugins/declared.d.ts",
      "server/plugins/module.mjs",
      "server/plugins/named.js",
      "server/plugins/nested/helper.ts",
      "server/plugins/side-effect.ts",
      "server/plugins/types.d.ts",
      "server/plugins/view.tsx",
    ]);
    expect(report.findings[0]).toEqual(
      expect.objectContaining({
        guard: "server-plugin-default-export",
        line: 1,
      }),
    );
    expect(report.findings[0]?.message).toContain(
      "export default defineNitroPlugin(...)",
    );
    expect(report.findings[0]?.message).toContain(
      "move registration-only code to `server/`",
    );
  });

  it("accepts every runtime default-export form and skips ignored files", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/direct.ts":
        "export default defineNitroPlugin(() => {});\n",
      "server/plugins/aliased.ts":
        "const plugin = defineNitroPlugin(() => {});\nexport { plugin as default };\n",
      "server/plugins/reexport.ts": 'export { default } from "../auth";\n',
      "server/plugins/reexport-named.js":
        'export { authPlugin as default } from "../auth";\n',
      "server/plugins/namespace.ts": 'export * as default from "../auth";\n',
      "server/plugins/mixed.ts":
        "const plugin = defineNitroPlugin(() => {});\nexport { type Foo, plugin as default };\n",
      "server/plugins/no-space.ts": "export default(nitroApp) => {};\n",
      "server/plugins/merged.ts":
        "interface Plugin {}\nconst Plugin = defineNitroPlugin(() => {});\nexport default Plugin;\n",
      "server/plugins/reexport-shadowed.ts":
        'interface plugin {\n  name: string;\n}\nexport { plugin as default } from "../shared/plugin";\n',
      "server/plugins/dollar.ts":
        "interface plugin$ {}\nconst plugin$ = defineNitroPlugin(() => {});\nexport default plugin$;\n",
      "server/plugins/brace-division.ts":
        "const half = { valueOf: () => 4 } / 2; export default defineNitroPlugin(() => half);\n",
      "server/plugins/brace-newline-division.ts":
        "const ratio = {}\n/ 2; export default defineNitroPlugin(() => ratio);\n",
      "server/plugins/return-property.ts":
        "const ratio = object.return / 2; export default defineNitroPlugin(() => ratio);\n",
      "server/plugins/postfix.ts":
        "let i = 0; const r = i++ / 2 + i-- / 2; export { r as default };\n",
      "server/plugins/commonjs.cjs": "module.exports = () => {};\n",
      "server/plugins/commonjs-default.cjs": "exports.default = () => {};\n",
      "server/plugins/view.tsx": [
        "const note = <p>Don't panic</p>;",
        "const view = <span>Ready</span>; export default () => view;",
        "",
      ].join("\n"),
      "server/plugins/jsx-text.tsx": [
        "const el = <p>Don't</p>; export default () => <p>It's fine</p>;",
        "const link = <a>https://example.com</a>; export const x = 1;",
        "",
      ].join("\n"),
      "server/plugins/jsx-url.jsx":
        "const el = <p>https://example.com</p>; export default () => el;\n",
      "server/plugins/crlf.ts":
        'const s = "a\\\r\nb"; export default () => s;\r\n',
      "server/plugins/same-line.tsx": [
        "const Panel = () => <p>Don't worry, it's \"fine\"</p>; export default Panel;",
        "",
      ].join("\n"),
      "server/plugins/side-effect.spec.ts": "registerThing();\n",
      "server/plugins/side-effect.test.js": "registerThing();\n",
      "server/plugins/nested/side-effect.spec.tsx": "registerThing();\n",
      "server/plugins/side-effect.test.mjs": "registerThing();\n",
      "server/plugins/README.md": "notes\n",
    });
    const report = runDoctorScan({
      root,
      only: ["server-plugin-default-export"],
    });

    expect(report.findings).toEqual([]);
    expect(report.ok).toBe(true);
  });

  it("finds the default export after regex literals and nested templates", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/tricky.ts": [
        'const strip = (v: string) => v.replace(/^("|\')|(("|\')$)/g, "");',
        "const half = total / 2 / count;",
        "if (ready) /it's/.test(value);",
        "function noop() {}",
        "/it's/.test(value);",
        "const ratio = (a + b) / 2 / (c || 1);",
        'const n = "8" / 2; const m = `${n}` / 4;',
        'const msg = `a ${list.map((x) => `b ${x} \'`).join("`")} c`;',
        "export default defineNitroPlugin(() => {});",
        "",
      ].join("\n"),
    });
    const report = runDoctorScan({
      root,
      only: ["server-plugin-default-export"],
    });

    expect(report.findings).toEqual([]);
  });

  it("does not count a type-only default export", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/types-only.ts":
        "type Plugin = () => void;\nexport type { Plugin as default };\n",
      "server/plugins/inline-type.ts":
        "type Plugin = () => void;\nexport { type Plugin as default };\n",
      "server/plugins/interface.ts":
        "export default interface Plugin {\n  run(): void;\n}\n",
      "server/plugins/interface-named.ts":
        "interface Plugin {\n  run(): void;\n}\nexport { Plugin as default };\n",
      "server/plugins/alias-default.ts":
        "type Plugin<T = void> = () => T;\nexport default Plugin;\n",
    });
    const report = runDoctorScan({
      root,
      only: ["server-plugin-default-export"],
    });

    expect(report.findings.map((f) => f.file)).toEqual([
      "server/plugins/alias-default.ts",
      "server/plugins/inline-type.ts",
      "server/plugins/interface-named.ts",
      "server/plugins/interface.ts",
      "server/plugins/types-only.ts",
    ]);
  });

  it("does not let strings, comments, JSX text or regexes stand in for a default export", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/jsx-text-only.tsx":
        "const el = <p>export default is shown here</p>;\nregisterThing(el);\n",
      "server/plugins/jsx-string-only.tsx":
        'const note = "export default x";\nregisterThing(<p>{note}</p>);\n',
      "server/plugins/jsx-comment-only.jsx":
        "registerThing(<p />); // export default later\n",
      "server/plugins/semicolon-string.ts":
        'const note = "; export default fake";\nregisterThing(note);\n',
      "server/plugins/semicolon-jsx.tsx":
        "const el = <div>;export default fake</div>;\nregisterThing(el);\n",
      "server/plugins/regex-after-block.ts":
        "if (ready) {} /export default/.test(value);\n",
      "server/plugins/type-import.ts":
        'import type { Plugin } from "../plugin";\nexport { Plugin as default };\n',
    });
    const report = runDoctorScan({
      root,
      only: ["server-plugin-default-export"],
    });

    expect(report.findings.map((f) => f.file)).toEqual([
      "server/plugins/jsx-comment-only.jsx",
      "server/plugins/jsx-string-only.tsx",
      "server/plugins/jsx-text-only.tsx",
      "server/plugins/regex-after-block.ts",
      "server/plugins/semicolon-jsx.tsx",
      "server/plugins/semicolon-string.ts",
      "server/plugins/type-import.ts",
    ]);
  });

  it("follows symlinked plugin files and directories like Nitro does", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "shared/register.ts": "registerThing();\n",
      "shared/linked-dir/inner.ts": "registerThing();\n",
      "server/plugins/ok.ts": "export default defineNitroPlugin(() => {});\n",
    });
    const pluginsDir = path.join(root, "server/plugins");
    fs.symlinkSync(
      path.join(root, "shared/register.ts"),
      path.join(pluginsDir, "linked.ts"),
    );
    fs.symlinkSync(
      path.join(root, "shared/linked-dir"),
      path.join(pluginsDir, "linked-dir"),
    );
    fs.symlinkSync(pluginsDir, path.join(pluginsDir, "loop"));
    fs.symlinkSync(
      path.join(root, "missing.ts"),
      path.join(pluginsDir, "dangling.ts"),
    );

    const report = runDoctorScan({
      root,
      only: ["server-plugin-default-export"],
    });

    expect(report.findings.map((f) => f.file)).toEqual([
      "server/plugins/linked-dir/inner.ts",
      "server/plugins/linked.ts",
    ]);
  });

  it("treats a server/plugins file as having no plugins, like Nitro", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins": "not a directory\n",
    });
    const report = runDoctorScan({
      root,
      only: ["server-plugin-default-export"],
    });

    expect(report.findings).toEqual([]);
  });

  it.skipIf(process.getuid?.() === 0)(
    "fails the scan instead of passing a plugin it cannot read",
    () => {
      const root = makeTempAppRoot({
        ...CLEAN_FILES,
        "server/plugins/secret.ts": "registerThing();\n",
      });
      const file = path.join(root, "server/plugins/secret.ts");
      fs.chmodSync(file, 0o000);
      try {
        expect(() =>
          runDoctorScan({ root, only: ["server-plugin-default-export"] }),
        ).toThrow(/EACCES/);
      } finally {
        fs.chmodSync(file, 0o644);
      }
    },
  );

  it("checks plugins that use legacy parameter decorators", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/decorated.ts":
        "class Service {\n  constructor(@Inject() token: string) {}\n}\nregisterThing(Service);\n",
      "server/plugins/decorated-ok.ts":
        'class Service {\n  constructor(@Inject() token: string) {}\n}\nexport default defineNitroPlugin(() => new Service("x"));\n',
    });
    const report = runDoctorScan({
      root,
      only: ["server-plugin-default-export"],
    });

    expect(report.findings.map((f) => f.file)).toEqual([
      "server/plugins/decorated.ts",
    ]);
  });

  it("leaves files esbuild cannot parse to the real build", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/broken.ts": "this is not valid {{{\n",
    });
    const report = runDoctorScan({
      root,
      only: ["server-plugin-default-export"],
    });

    expect(report.findings).toEqual([]);
  });

  it("finds empty migrations after division by an object literal", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/db.ts":
        "const ratio = {} / 2; export default runMigrations([]);\n",
    });
    const report = runDoctorScan({ root, only: ["no-empty-migrations"] });

    expect(report.findings).toEqual([
      expect.objectContaining({
        guard: "no-empty-migrations",
        file: "server/plugins/db.ts",
      }),
    ]);
  });

  it("respects disabledGuards from agent-native.json", () => {
    const root = makeTempAppRoot({
      ...VIOLATION_FILES,
      "agent-native.json": JSON.stringify({
        doctor: { disabledGuards: ["no-drizzle-push"] },
      }),
    });
    const report = runDoctorScan({ root });
    expect(report.guardsRun).not.toContain("no-drizzle-push");
    expect(report.findings.some((f) => f.guard === "no-drizzle-push")).toBe(
      false,
    );
  });

  it("always runs the migration manifest check when disabledGuards includes it", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "agent-native.json": JSON.stringify({
        doctor: { disabledGuards: ["migration-manifest"] },
      }),
      "app/root.tsx":
        'import { PromptComposer } from "@agent-native/core/client";\nvoid PromptComposer;\n',
    });
    const report = runDoctorScan({
      root,
      migrationManifests: [
        {
          sinceVersion: "0.110.0",
          moves: {
            "@agent-native/core/client": {
              to: "@agent-native/core/client/agent-chat",
              symbols: {
                PromptComposer: { to: "@agent-native/toolkit/app/chat" },
              },
            },
          },
        },
      ],
    });

    expect(report.guardsRun).toContain("migration-manifest");
    expect(report.findings).toContainEqual(
      expect.objectContaining({ guard: "migration-manifest" }),
    );
  });

  it("--only restricts the guard set", () => {
    const root = makeTempAppRoot(VIOLATION_FILES);
    const report = runDoctorScan({ root, only: ["no-env-mutation"] });
    expect(report.guardsRun).toEqual(["no-env-mutation"]);
    expect(report.findings.some((f) => f.guard === "no-drizzle-push")).toBe(
      false,
    );
  });

  it("reports implicit collab access while accepting legacy resourceType", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/implicit.ts":
        'export default createCollabPlugin({ table: "todos" });\n',
      "server/plugins/legacy.ts":
        'export default createCollabPlugin({ table: "docs", resourceType: "document" });\n',
    });
    const report = runDoctorScan({
      root,
      only: ["explicit-collab-access"],
    });

    expect(report.guardsRun).toEqual(["explicit-collab-access"]);
    expect(report.findings).toEqual([
      expect.objectContaining({
        guard: "explicit-collab-access",
        file: "server/plugins/implicit.ts",
      }),
    ]);
  });

  it("warns before an import listed in the migration manifest breaks", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "app/root.tsx":
        'import { PromptComposer } from "@agent-native/core/client";\nvoid PromptComposer;\n',
    });
    const report = runDoctorScan({
      root,
      only: ["migration-manifest"],
      migrationManifests: [
        {
          sinceVersion: "0.110.0",
          moves: {
            "@agent-native/core/client": {
              to: "@agent-native/core/client/agent-chat",
              symbols: {
                PromptComposer: { to: "@agent-native/toolkit/app/chat" },
              },
            },
          },
        },
      ],
    });
    expect(report.ok).toBe(false);
    expect(report.findings).toEqual([
      expect.objectContaining({
        guard: "migration-manifest",
        file: "app/root.tsx",
        message:
          "@agent-native/core/client (PromptComposer) moves to PromptComposer → @agent-native/toolkit/app/chat. Run: npx agent-native upgrade --codemods. Migration guide: https://github.com/BuilderIO/agent-native/blob/main/packages/core/docs/content/upgrading-core-ui.mdx",
      }),
    ]);
  });

  it("pairs symbols with their destinations for mixed imports", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "app/root.tsx": [
        'import { AgentChatHome, GuidedQuestion } from "@agent-native/core/client/agent-chat";',
        "void AgentChatHome; void GuidedQuestion;",
        "",
      ].join("\n"),
    });
    const report = runDoctorScan({
      root,
      only: ["migration-manifest"],
      migrationManifests: [
        {
          sinceVersion: "0.110.0",
          moves: {
            "@agent-native/core/client/agent-chat": {
              to: "@agent-native/toolkit/app/chat",
              symbols: {
                AgentChatHome: { to: "@agent-native/toolkit/app/chat" },
                GuidedQuestion: {
                  to: "@agent-native/toolkit/app/chat/agentkit-chat",
                },
              },
            },
          },
        },
      ],
    });

    expect(report.findings[0]?.message).toContain(
      "AgentChatHome → @agent-native/toolkit/app/chat",
    );
    expect(report.findings[0]?.message).toContain(
      "GuidedQuestion → @agent-native/toolkit/app/chat/agentkit-chat",
    );
  });

  it("scans moved mixed-subpath imports from the bundled migration manifest", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "app/root.tsx": [
        'import { AgentChatHome, GuidedQuestion } from "@agent-native/core/client/agent-chat";',
        'import { useSendToAgentChat as fromClient } from "@agent-native/core/client";',
        'import { useSendToAgentChat as fromChat } from "@agent-native/core/client/chat";',
        'import { useSendToAgentChat as fromAgentChat } from "@agent-native/core/client/agent-chat";',
        "void AgentChatHome; void GuidedQuestion; void fromClient; void fromChat; void fromAgentChat;",
        "",
      ].join("\n"),
    });
    const report = runDoctorScan({ root, only: ["migration-manifest"] });

    expect(report.findings).toHaveLength(4);
    const messages = report.findings.map((finding) => finding.message);
    expect(messages[0]).toContain(
      "AgentChatHome → @agent-native/toolkit/app/chat",
    );
    expect(messages[0]).toContain(
      "GuidedQuestion → @agent-native/toolkit/app/chat/agentkit-chat",
    );
    for (const specifier of [
      "@agent-native/core/client",
      "@agent-native/core/client/chat",
      "@agent-native/core/client/agent-chat",
    ]) {
      const message = messages.find(
        (value) =>
          value.includes(specifier) && value.includes("useSendToAgentChat"),
      );
      expect(message).toContain(
        "useSendToAgentChat → @agent-native/toolkit/app/chat",
      );
      expect(message).toContain("npx agent-native upgrade --codemods");
      expect(message).toContain("upgrading-core-ui.mdx");
    }
  });

  it("reports a missing optional peer when its feature is configured", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      ".env": "DATABASE_URL=postgres://localhost/app\nAUTH_SSO=true\n",
    });
    const report = runDoctorScan({
      root,
      only: ["feature-dependencies"],
      shellEnvironment: {},
      migrationManifests: [
        {
          sinceVersion: "0.110.0",
          moves: {},
          dependencies: [
            { name: "@better-auth/sso", version: "1.7.6", when: "sso" },
          ],
        },
      ],
    });

    expect(report.findings).toEqual([
      expect.objectContaining({
        guard: "feature-dependencies",
        file: "package.json",
        message: expect.stringContaining("@better-auth/sso@1.7.6"),
      }),
    ]);
    expect(report.findings[0]?.message).toContain(
      "https://github.com/BuilderIO/agent-native/blob/main/packages/core/docs/content/upgrading-core-ui.mdx",
    );
  });

  it("does not report optional peers for an unconfigured feature", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      ".env": "DATABASE_URL=postgres://localhost/app\n",
    });
    const report = runDoctorScan({
      root,
      only: ["feature-dependencies"],
      shellEnvironment: {},
      migrationManifests: [
        {
          sinceVersion: "0.110.0",
          moves: {},
          dependencies: [
            { name: "@better-auth/sso", version: "1.7.6", when: "sso" },
          ],
        },
      ],
    });

    expect(report.findings).toEqual([]);
    expect(report.ok).toBe(true);
  });

  it("only checks configured migration peers for packages using Core", () => {
    const migrationManifests = [
      {
        sinceVersion: "0.110.0",
        moves: {},
        dependencies: [
          {
            name: "@electric-sql/pglite",
            version: "^0.5.8",
            when: "pglite-database" as const,
          },
        ],
      },
    ];
    const shellEnvironment = { DATABASE_URL: "" };
    const sharedRoot = makeTempAppRoot({
      "package.json": JSON.stringify({ name: "@workspace/shared" }),
    });
    const appRoot = makeTempAppRoot({
      "package.json": JSON.stringify({
        name: "app",
        dependencies: { "@agent-native/core": "^0.198.0" },
      }),
    });

    const sharedReport = runDoctorScan({
      root: sharedRoot,
      only: ["feature-dependencies"],
      shellEnvironment,
      migrationManifests,
    });
    const appReport = runDoctorScan({
      root: appRoot,
      only: ["feature-dependencies"],
      shellEnvironment,
      migrationManifests,
    });

    expect(sharedReport.findings).toEqual([]);
    expect(appReport.findings).toEqual([
      expect.objectContaining({
        guard: "feature-dependencies",
        message: expect.stringContaining("@electric-sql/pglite@^0.5.8"),
      }),
    ]);
  });

  it("skips feature dependency checks when package.json is absent", () => {
    const root = makeTempAppRoot({});
    const report = runDoctorScan({
      root,
      only: ["feature-dependencies"],
      shellEnvironment: { DATABASE_URL: "" },
      migrationManifests: [
        {
          sinceVersion: "0.110.0",
          moves: {},
          dependencies: [
            {
              name: "@electric-sql/pglite",
              version: "^0.5.8",
              when: "pglite-database",
            },
          ],
        },
      ],
    });

    expect(report.findings).toEqual([]);
  });

  it("rejects non-object package manifests before resolving peers", () => {
    const root = makeTempAppRoot({ "package.json": "null" });

    expect(() =>
      runDoctorScan({
        root,
        only: ["feature-dependencies"],
        shellEnvironment: { DATABASE_URL: "" },
      }),
    ).toThrow(/Invalid .*package\.json: expected a JSON object/);
  });

  it.each([
    {
      when: "pglite-database",
      environment: "DATABASE_URL=\n",
      name: "@electric-sql/pglite",
    },
    {
      when: "server-sentry",
      environment: "SENTRY_SERVER_DSN=https://example.test/1\n",
      name: "@sentry/node",
    },
    {
      when: "browser-sentry",
      environment: "VITE_SENTRY_CLIENT_DSN=https://example.test/1\n",
      name: "@sentry/browser",
    },
    {
      when: "sentry-source-map-upload",
      environment:
        "SENTRY_AUTH_TOKEN=token\nSENTRY_ORG=org\nSENTRY_PROJECT=project\n",
      name: "@sentry/vite-plugin",
    },
    { when: "sso", environment: "AUTH_SSO=true\n", name: "@better-auth/sso" },
    {
      when: "scim",
      environment: "AUTH_SCIM=true\n",
      name: "@better-auth/scim",
    },
    {
      when: "amplitude",
      environment: "VITE_AMPLITUDE_API_KEY=key\n",
      name: "@amplitude/analytics-browser",
    },
    {
      when: "microsoft-teams",
      environment:
        "MICROSOFT_TEAMS_APP_ID=app\nMICROSOFT_TEAMS_APP_PASSWORD=password\n",
      name: "botframework-connector",
    },
  ] as const)(
    "reports missing $name only for configured $when",
    ({ when, environment, name }) => {
      const root = makeTempAppRoot({
        ...CLEAN_FILES,
        ".env": environment,
      });
      const report = runDoctorScan({
        root,
        only: ["feature-dependencies"],
        shellEnvironment: {},
        migrationManifests: [
          {
            sinceVersion: "0.110.0",
            moves: {},
            dependencies: [{ name, version: "1.0.0", when }],
          },
        ],
      });

      expect(report.findings).toEqual([
        expect.objectContaining({
          guard: "feature-dependencies",
          message: expect.stringContaining(`${name}@1.0.0`),
        }),
      ]);
    },
  );

  it("reports planned imports as non-blocking warnings", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "app/root.tsx":
        'import { PromptComposer } from "@agent-native/core/client/composer";\nvoid PromptComposer;\n',
    });
    const report = runDoctorScan({
      root,
      only: ["migration-manifest"],
      migrationManifests: [
        {
          sinceVersion: "0.111.0",
          moves: {
            "@agent-native/core/client/composer": {
              to: "@agent-native/toolkit/composer",
              status: "planned",
            },
          },
        },
      ],
    });

    expect(report.ok).toBe(true);
    expect(report.findings).toEqual([]);
    expect(report.warnings).toEqual([
      expect.objectContaining({
        guard: "migration-manifest",
        file: "app/root.tsx",
        message: expect.stringContaining("planned to move"),
      }),
    ]);
  });

  it("reports AgentKit and UI removals with their symbol-specific guides", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "app/root.tsx": [
        'import { createAgentChatAdapter } from "@agent-native/core/client/agent-chat";',
        'import { AgentNative } from "@agent-native/core/client";',
        "",
      ].join("\n"),
    });
    const report = runDoctorScan({
      root,
      only: ["migration-manifest"],
      migrationManifests: [
        {
          sinceVersion: "0.110.0",
          moves: {},
          removedExports: {
            "@agent-native/core/client/agent-chat": {
              symbols: ["createAgentChatAdapter"],
              migrationGuide: "https://example.test/agentkit-chat.md",
            },
            "@agent-native/core/client": {
              symbols: ["AgentNative"],
              migrationGuide: "https://example.test/agentkit-chat.md",
              symbolGuides: {
                AgentNative: "https://example.test/upgrading-core-ui.mdx",
              },
            },
          },
        },
      ],
    });

    expect(report.ok).toBe(false);
    expect(report.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          guard: "migration-manifest",
          file: "app/root.tsx",
          message: expect.stringContaining(
            "createAgentChatAdapter was removed",
          ),
        }),
        expect.objectContaining({
          guard: "migration-manifest",
          file: "app/root.tsx",
          message: expect.stringContaining("AgentNative was removed"),
        }),
      ]),
    );
    expect(
      report.findings.find((finding) =>
        finding.message.includes("createAgentChatAdapter was removed"),
      )?.message,
    ).toContain("https://example.test/agentkit-chat.md");
    expect(
      report.findings.find((finding) =>
        finding.message.includes("AgentNative was removed"),
      )?.message,
    ).toContain("https://example.test/upgrading-core-ui.mdx");
  });

  it("uses the installed Core package's matching chat migration guide", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "app/root.tsx":
        'import { createAgentChatAdapter } from "@agent-native/core/client/agent-chat";\n',
    });
    const report = runDoctorScan({
      root,
      only: ["migration-manifest"],
      migrationManifests: [
        {
          sinceVersion: "0.110.0",
          moves: {},
          removedExports: {
            "@agent-native/core/client/agent-chat": {
              symbols: ["createAgentChatAdapter"],
              migrationGuide:
                "https://github.com/BuilderIO/agent-native/blob/main/packages/core/docs/migrations/agentkit-chat.md",
            },
          },
        },
      ],
    });

    expect(report.findings[0]?.message).toContain(
      AGENTKIT_CHAT_MIGRATION_GUIDE_URL,
    );
    expect(report.findings[0]?.message).not.toContain("blob/main");
    expect(
      fs.existsSync(fileURLToPath(AGENTKIT_CHAT_MIGRATION_GUIDE_URL)),
    ).toBe(true);
  });
});

describe("runDoctor (CLI)", () => {
  it("--help exits 0 and prints usage", async () => {
    const { io, out } = captureIo();
    const code = await runDoctor(["--help"], io);
    expect(code).toBe(0);
    expect(out.join("\n")).toMatch(/Usage:/);
  });

  it("--fix exits 2 with a 'not implemented' message", async () => {
    const { io, err } = captureIo();
    const code = await runDoctor(["--fix"], io);
    expect(code).toBe(2);
    expect(err.join("\n")).toMatch(/not implemented/i);
  });

  it("a bad --cwd exits 2", async () => {
    const { io, err } = captureIo();
    const code = await runDoctor(
      ["--cwd", "/definitely/not/a/real/path/xyz"],
      io,
    );
    expect(code).toBe(2);
    expect(err.join("\n")).toMatch(/does not exist/);
  });

  it("an unknown --only guard name exits 2", async () => {
    const root = makeTempAppRoot(CLEAN_FILES);
    const { io, err } = captureIo();
    const code = await runDoctor(
      ["--cwd", root, "--only", "not-a-real-guard"],
      io,
    );
    expect(code).toBe(2);
    expect(err.join("\n")).toMatch(/Unknown guard name/);
  });

  it("exits 0 for a clean app root", async () => {
    const root = makeTempAppRoot(CLEAN_FILES);
    const { io, out } = captureIo();
    const code = await runDoctor(["--cwd", root], io);
    expect(code).toBe(0);
    expect(out.join("\n")).toMatch(/Clean/);
  });

  it("exits 1 for a bad app root, findings printed", async () => {
    const root = makeTempAppRoot(VIOLATION_FILES);
    const { io, out } = captureIo();
    const code = await runDoctor(["--cwd", root], io);
    expect(code).toBe(1);
    expect(out.join("\n")).toMatch(/no-drizzle-push/);
  });

  it("scans every app from a workspace root and prefixes findings with its app path", async () => {
    const root = makeTempAppRoot({
      "package.json": JSON.stringify({
        name: "workspace",
        "agent-native": { workspaceCore: "@workspace/shared" },
      }),
      "apps/clean/package.json": JSON.stringify({ name: "clean" }),
      "apps/bad/package.json": JSON.stringify({
        name: "bad",
        scripts: { build: "drizzle-kit push" },
      }),
    });
    const { io, out } = captureIo();

    const code = await runDoctor(["--cwd", root], io);

    expect(code).toBe(1);
    expect(out.join("\n")).toContain(
      "Workspace apps scanned: apps/bad, apps/clean",
    );
    expect(out.join("\n")).toContain("apps/bad/package.json");
    expect(out.join("\n")).toContain("no-drizzle-push");
  });

  it("scans the empty migration guard across workspace apps", async () => {
    const root = makeTempAppRoot({
      "package.json": JSON.stringify({
        name: "workspace",
        "agent-native": { workspaceCore: "@workspace/shared" },
      }),
      "apps/docs/package.json": JSON.stringify({ name: "docs" }),
      "apps/docs/server/plugins/db.ts":
        'export default runMigrations([], { table: "docs_migrations" });\n',
    });
    const { io, out } = captureIo();

    const code = await runDoctor(["--cwd", root], io);

    expect(code).toBe(1);
    expect(out.join("\n")).toContain("apps/docs/server/plugins/db.ts");
    expect(out.join("\n")).toContain("no-empty-migrations");
  });

  it("reports workspace app findings in machine-readable output", async () => {
    const root = makeTempAppRoot({
      "package.json": JSON.stringify({
        name: "workspace",
        "agent-native": { workspaceCore: "@workspace/shared" },
      }),
      "apps/bad/package.json": JSON.stringify({
        name: "bad",
        scripts: { build: "drizzle-kit push" },
      }),
    });
    const { io, out } = captureIo();

    const code = await runDoctor(["--cwd", root, "--json"], io);

    expect(code).toBe(1);
    const report = JSON.parse(out.join(""));
    expect(report.workspaceApps).toEqual(["apps/bad"]);
    expect(report.findings).toEqual([
      expect.objectContaining({
        file: "apps/bad/package.json",
        guard: "no-drizzle-push",
      }),
    ]);
  });

  it("does not treat unreadable workspace metadata as a clean standalone app", async () => {
    const root = makeTempAppRoot({
      "package.json": "{",
      "apps/bad/package.json": JSON.stringify({ name: "bad" }),
    });
    const { io } = captureIo();

    await expect(runDoctor(["--cwd", root], io)).rejects.toThrow(
      "Could not read workspace metadata",
    );
  });

  it("does not treat an unreadable Doctor manifest as a clean scan", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "agent-native.json": "{",
    });

    expect(() => runDoctorScan({ root })).toThrow(
      "Could not read Doctor configuration",
    );
  });

  it("--json emits { ok, findings, warnings, guardsRun, strict } shape", async () => {
    const root = makeTempAppRoot(VIOLATION_FILES);
    const { io, out } = captureIo();
    const code = await runDoctor(["--cwd", root, "--json"], io);
    expect(code).toBe(1);
    const parsed = JSON.parse(out.join(""));
    expect(parsed.ok).toBe(false);
    expect(Array.isArray(parsed.findings)).toBe(true);
    expect(Array.isArray(parsed.warnings)).toBe(true);
    expect(Array.isArray(parsed.guardsRun)).toBe(true);
    expect(parsed.strict).toBe(false);
  });

  it("--json delivers the report via stdout (io.log), never stderr, even with findings present (regression: report used to route to io.err when findings existed, silently breaking `doctor --json > report.json` CI capture)", async () => {
    const root = makeTempAppRoot(VIOLATION_FILES);
    const { io, out, err } = captureIo();
    const code = await runDoctor(["--cwd", root, "--json"], io);
    expect(code).toBe(1);
    expect(err.join("\n")).toBe("");
    const parsed = JSON.parse(out.join(""));
    expect(parsed.ok).toBe(false);
    expect(parsed.findings.length).toBeGreaterThan(0);
  });

  it("--only filters which guards run end-to-end via the CLI", async () => {
    const root = makeTempAppRoot(VIOLATION_FILES);
    const { io, out } = captureIo();
    const code = await runDoctor(
      ["--cwd", root, "--json", "--only", "no-env-mutation"],
      io,
    );
    expect(code).toBe(0);
    const parsed = JSON.parse(out.join(""));
    expect(parsed.ok).toBe(true);
    expect(parsed.guardsRun).toEqual(["no-env-mutation"]);
  });

  it("supports explicit-collab-access through --only", async () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/collab.ts":
        'export default createCollabPlugin({ table: "todos" });\n',
    });
    const { io, out } = captureIo();
    const code = await runDoctor(
      ["--cwd", root, "--json", "--only", "explicit-collab-access"],
      io,
    );

    expect(code).toBe(1);
    const parsed = JSON.parse(out.join(""));
    expect(parsed.guardsRun).toEqual(["explicit-collab-access"]);
    expect(parsed.findings).toEqual([
      expect.objectContaining({ guard: "explicit-collab-access" }),
    ]);
  });
});

describe("--strict escalation (shouldFailBuild / runDoctorBuildHook)", () => {
  it("shouldFailBuild only escalates when strict or failOnBuild is set", () => {
    expect(shouldFailBuild(true, {})).toBe(false);
    expect(shouldFailBuild(true, { strict: true })).toBe(true);
    expect(shouldFailBuild(true, { failOnBuild: true })).toBe(true);
    expect(shouldFailBuild(false, { strict: true })).toBe(false);
    expect(shouldFailBuild(false, { failOnBuild: true })).toBe(false);
  });

  it("build hook fails by default when findings exist", async () => {
    const root = makeTempAppRoot(VIOLATION_FILES);
    const { io, err } = captureIo();
    const result = await runDoctorBuildHook({ cwd: root }, io);
    expect(result.report.ok).toBe(false);
    expect(result.ok).toBe(false);
    expect(err.join("\n")).toMatch(/fix them before the build can continue/);
  });

  it("build hook fails before bundling when a server plugin has no default export", async () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "server/plugins/register.ts": "registerThing();\n",
    });
    const { io, err } = captureIo();
    const result = await runDoctorBuildHook({ cwd: root }, io);
    expect(result.ok).toBe(false);
    expect(err.join("\n")).toContain(
      "[server-plugin-default-export] server/plugins/register.ts:1",
    );
  });

  it("build hook fails when --strict (build) is passed and findings exist", async () => {
    const root = makeTempAppRoot(VIOLATION_FILES);
    const { io } = captureIo();
    const result = await runDoctorBuildHook({ cwd: root, strict: true }, io);
    expect(result.ok).toBe(false);
  });

  it("build hook fails when agent-native.json sets doctor.failOnBuild without --strict", async () => {
    const root = makeTempAppRoot({
      ...VIOLATION_FILES,
      "agent-native.json": JSON.stringify({ doctor: { failOnBuild: true } }),
    });
    const { io } = captureIo();
    const result = await runDoctorBuildHook({ cwd: root }, io);
    expect(result.ok).toBe(false);
  });

  it("build hook scans workspace apps instead of missing nested queries", async () => {
    const root = makeTempAppRoot({
      "package.json": JSON.stringify({
        name: "workspace",
        "agent-native": { workspaceCore: "@workspace/shared" },
      }),
      "apps/bad/package.json": JSON.stringify({ name: "bad" }),
      "packages/shared/package.json": JSON.stringify({
        name: "@workspace/shared",
        scripts: { build: "drizzle-kit push" },
      }),
      "apps/bad/server/db/schema.ts":
        'export const todos = table("todos", {});\n',
    });
    const { io } = captureIo();

    const result = await runDoctorBuildHook({ cwd: root }, io);

    expect(result.ok).toBe(false);
    expect(result.report.findings).toEqual([
      expect.objectContaining({
        file: "apps/bad/server/db/schema.ts",
        guard: "db-tool-scoping",
      }),
      expect.objectContaining({
        file: "packages/shared/package.json",
        guard: "no-drizzle-push",
      }),
    ]);
  });

  it("build hook stays ok on a clean app root even with --strict", async () => {
    const root = makeTempAppRoot(CLEAN_FILES);
    const { io } = captureIo();
    const result = await runDoctorBuildHook({ cwd: root, strict: true }, io);
    expect(result.ok).toBe(true);
  });

  it("allows an explicit non-strict opt-out while preserving --strict", async () => {
    const root = makeTempAppRoot({
      ...VIOLATION_FILES,
      "agent-native.json": JSON.stringify({
        doctor: { failOnBuild: false },
      }),
    });
    const { io } = captureIo();

    const warnOnly = await runDoctorBuildHook({ cwd: root }, io);
    const strict = await runDoctorBuildHook({ cwd: root, strict: true }, io);

    expect(warnOnly.ok).toBe(true);
    expect(strict.ok).toBe(false);
  });
});

describe("disk check", () => {
  it("reports free space plus what `agent-native clean` would reclaim", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "node_modules/.vite/deps/dep.js": "x".repeat(4096),
    });
    const disk = checkDisk(root, { measureReclaimable: true });
    if ("error" in disk) throw new Error(disk.error);

    expect(disk.totalBytes).toBeGreaterThan(0);
    expect(disk.freeBytes).toBeGreaterThan(0);
    expect(disk.reclaimableBytes).toBe(4096);
    expect(disk.scanFailures).toBe(0);
    expect(disk.low).toBe(disk.freeBytes < LOW_DISK_FREE_BYTES);
  });

  it("skips the cache scan by default, leaving reclaimable unmeasured (not 0)", () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "node_modules/.vite/deps/dep.js": "x".repeat(4096),
    });
    const spy = vi.spyOn(fs, "readdirSync");

    try {
      const disk = checkDisk(root);
      if ("error" in disk) throw new Error(disk.error);

      expect(disk.freeBytes).toBeGreaterThan(0);
      expect(disk.reclaimableBytes).toBeUndefined();
      expect(disk.scanFailures).toBeUndefined();
      expect(spy).not.toHaveBeenCalled();
      checkDisk(root, { measureReclaimable: true });
      expect(spy).toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it("returns an error rather than a zero reading when the volume is unreadable", () => {
    const disk = checkDisk("/definitely/not/a/real/path/xyz");
    expect(disk).toEqual({ error: expect.stringContaining("free space") });
  });

  it("the CLI prints free space, and only `--disk` prices the caches", async () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "node_modules/.vite/deps/dep.js": "x".repeat(2048),
    });

    const plain = captureIo();
    expect(await runDoctor(["--cwd", root], plain.io)).toBe(0);
    expect(plain.out.join("\n")).toMatch(/Disk: .* free of [^\n]*\.$/m);
    expect(plain.out.join("\n")).not.toContain("can reclaim");

    const scanned = captureIo();
    expect(await runDoctor(["--cwd", root, "--disk"], scanned.io)).toBe(0);
    expect(scanned.out.join("\n")).toMatch(
      /Disk: .* free of .*`agent-native clean` can reclaim 2\.0 KB/,
    );
  });

  it("calls out LOW and the clean command when free space is short", async () => {
    const root = makeTempAppRoot({
      ...CLEAN_FILES,
      "node_modules/.vite/deps/dep.js": "x".repeat(2048),
    });
    const real = fs.statfsSync(root);
    const spy = vi.spyOn(fs, "statfsSync").mockReturnValue({
      ...real,
      bsize: 1024,
      bavail: 1024,
      blocks: 4_960_000,
    });

    try {
      const { io, out } = captureIo();
      const code = await runDoctor(["--cwd", root], io);
      expect(code).toBe(0);
      expect(out.join("\n")).toMatch(
        /Disk: 1\.0 MB free of 4\.7 GB — LOW\. `agent-native clean` frees build caches/,
      );

      const scanned = captureIo();
      expect(await runDoctor(["--cwd", root, "--disk"], scanned.io)).toBe(0);
      expect(scanned.out.join("\n")).toMatch(
        /Disk: 1\.0 MB free of 4\.7 GB — LOW\. `agent-native clean` can reclaim 2\.0 KB/,
      );
    } finally {
      spy.mockRestore();
    }
  });

  it("--json carries the disk reading and disk never changes the exit code", async () => {
    const root = makeTempAppRoot(CLEAN_FILES);
    const { io, out } = captureIo();
    const code = await runDoctor(["--cwd", root, "--json"], io);
    expect(code).toBe(0);
    const parsed = JSON.parse(out.join(""));
    expect(parsed.disk.freeBytes).toBeGreaterThan(0);
    expect(parsed.disk).not.toHaveProperty("reclaimableBytes");
    expect(parsed.ok).toBe(true);
  });
});

describe("end-to-end: scaffold template is clean", () => {
  it("the default scaffold has zero doctor findings", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const scaffoldRoot = path.resolve(here, "../templates/default");
    expect(fs.existsSync(scaffoldRoot)).toBe(true);
    const report = runDoctorScan({ root: scaffoldRoot });
    expect(report.findings).toEqual([]);
    expect(report.ok).toBe(true);
  });
});

describe("native manifest validation", () => {
  it("reports invalid capabilities even when the guard is disabled", () => {
    const root = makeTempAppRoot({
      "agent-native.json": JSON.stringify({
        doctor: { disabledGuards: ["native-manifest"] },
        native: { uses: ["capture.screen@2"] },
      }),
    });
    const report = runDoctorScan({ root });
    expect(report.guardsRun).toContain("native-manifest");
    expect(report.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          file: "agent-native.json",
          message: expect.stringContaining("native.uses.0"),
        }),
      ]),
    );
  });
});

describe("workspace database schema uniqueness", () => {
  it("fails when two workspace apps claim the same dedicated schema", async () => {
    const root = makeTempAppRoot({
      "package.json": JSON.stringify({
        name: "workspace",
        "agent-native": { workspaceCore: "packages/shared" },
      }),
      "apps/alpha/package.json": JSON.stringify({ name: "alpha" }),
      "apps/alpha/server/db/schema.ts":
        'import { defineAppSchema } from "@agent-native/core/db/schema";\nexport const appSchema = defineAppSchema("app_shared");\n',
      "apps/beta/package.json": JSON.stringify({ name: "beta" }),
      "apps/beta/server/db/schema.ts":
        'import { defineAppSchema } from "@agent-native/core/db/schema";\nexport const appSchema = defineAppSchema("app_shared");\n',
    });
    const { io, out } = captureIo();
    const code = await runDoctor(["--cwd", root, "--json"], io);
    expect(code).toBe(1);
    const parsed = JSON.parse(out.join(""));
    expect(parsed.ok).toBe(false);
    expect(parsed.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          guard: "database-schema",
          message: expect.stringContaining(
            'Duplicate PostgreSQL schema "app_shared"',
          ),
        }),
      ]),
    );
  });

  it("respects doctor.disabledGuards for workspace duplicate schema checks", async () => {
    const root = makeTempAppRoot({
      "package.json": JSON.stringify({
        name: "workspace",
        "agent-native": { workspaceCore: "packages/shared" },
      }),
      "agent-native.json": JSON.stringify({
        doctor: { disabledGuards: ["database-schema"] },
      }),
      "apps/alpha/package.json": JSON.stringify({ name: "alpha" }),
      "apps/alpha/server/db/schema.ts":
        'import { defineAppSchema } from "@agent-native/core/db/schema";\nexport const appSchema = defineAppSchema("app_shared");\n',
      "apps/alpha/server/plugins/config.ts":
        "export default defineAppConfig({ database: { schema: appSchema.schemaName } });\n",
      "apps/beta/package.json": JSON.stringify({ name: "beta" }),
      "apps/beta/server/db/schema.ts":
        'import { defineAppSchema } from "@agent-native/core/db/schema";\nexport const appSchema = defineAppSchema("app_shared");\n',
      "apps/beta/server/plugins/config.ts":
        "export default defineAppConfig({ database: { schema: appSchema.schemaName } });\n",
    });
    const { io, out } = captureIo();
    const code = await runDoctor(["--cwd", root, "--json"], io);
    expect(code).toBe(0);
    const parsed = JSON.parse(out.join(""));
    expect(parsed.findings).toEqual([]);
  });

  it("discovers sibling apps from deployment.workspace.appsDirectory", async () => {
    const root = makeTempAppRoot({
      "package.json": JSON.stringify({
        name: "workspace",
        "agent-native": { workspaceCore: "packages/shared" },
      }),
      "agent-native.json": JSON.stringify({
        deployment: {
          workspace: { appsDirectory: "services", appInclude: ["svc-*"] },
        },
      }),
      "services/svc-alpha/package.json": JSON.stringify({ name: "svc-alpha" }),
      "services/svc-alpha/server/db/schema.ts":
        'import { defineAppSchema } from "@agent-native/core/db/schema";\nexport const appSchema = defineAppSchema("app_shared");\n',
      "services/svc-beta/package.json": JSON.stringify({ name: "svc-beta" }),
      "services/svc-beta/server/db/schema.ts":
        'import { defineAppSchema } from "@agent-native/core/db/schema";\nexport const appSchema = defineAppSchema("app_shared");\n',
      "services/ignored/package.json": JSON.stringify({ name: "ignored" }),
      "services/ignored/server/db/schema.ts":
        'import { defineAppSchema } from "@agent-native/core/db/schema";\nexport const appSchema = defineAppSchema("app_shared");\n',
    });
    const { io, out } = captureIo();
    const code = await runDoctor(["--cwd", root, "--json"], io);
    expect(code).toBe(1);
    const parsed = JSON.parse(out.join(""));
    const duplicateMessages = parsed.findings
      .filter((f: { message: string }) =>
        f.message.includes('Duplicate PostgreSQL schema "app_shared"'),
      )
      .map((f: { file: string }) => f.file)
      .sort();
    expect(duplicateMessages).toEqual([
      "services/svc-alpha/server/db/schema.ts",
      "services/svc-beta/server/db/schema.ts",
    ]);
  });
});
