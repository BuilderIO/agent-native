import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { readTemplateScope } from "../../vitest.template-scope.js";
import { workspaceRoot as ROOT } from "../../vitest.workspace-root.js";

// oracle-change: Design consumes @agent-native/toolkit base-ui directly and has no app/components/ui copies
const ALLOW_LIST: Array<[string, string, string]> = [
  [
    "context-menu.tsx",
    "slides",
    "Slides menus disable animation and transition for instant opening",
  ],
  [
    "popover.tsx",
    "forms",
    "viewport-safe collision padding for form-editor controls",
  ],

  [
    "dropdown-menu.tsx",
    "brain",
    "newer shadcn data-slot dropdown implementation",
  ],

  ["input.tsx", "factory", "app-specific input sizing and layout behavior"],

  [
    "scroll-area.tsx",
    "content",
    "content editor needs horizontal scrollbar and viewport block override",
  ],

  [
    "sonner.tsx",
    "mail",
    "heavily custom-styled toasts (bg-card, 13px, custom action styles)",
  ],

  [
    "tabs.tsx",
    "plan",
    "border border-transparent on trigger for layout stability",
  ],

  [
    "tabs.tsx",
    "clips",
    "line-variant tabs with underline active state for Clips surfaces",
  ],
  ["tabs.tsx", "slides", "line-variant tabs for the Slides home library"],

  [
    "tabs.tsx",
    "slides",
    "line-variant tabs with underline active state for Slides home filters",
  ],

  ["textarea.tsx", "assets", "autoGrow behavior for asset forms"],
  [
    "textarea.tsx",
    "factory",
    "app-specific textarea behavior for factory forms",
  ],
  [
    "alert-dialog.tsx",
    "mail-2",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "button.tsx",
    "mail-2",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "dialog.tsx",
    "mail-2",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "dropdown-menu.tsx",
    "mail-2",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "popover.tsx",
    "mail-2",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "select.tsx",
    "mail-2",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "sheet.tsx",
    "mail-2",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "toolkit-provider.tsx",
    "mail-2",
    "registers the House design system and its dialog parts",
  ],
  [
    "tooltip.tsx",
    "mail-2",
    "wraps the Toolkit primitive with the House surface parts",
  ],
];

// oracle-change: Design has no local UI implementations after the Base UI rebuild
const LOCAL_IMPLEMENTATION_ALLOW_LIST: Array<
  [template: string, primitive: string, reason: string]
> = [
  [
    "slides",
    "context-menu.tsx",
    "disables animation and transition so custom menus open instantly",
  ],
  ["assets", "textarea.tsx", "adds auto-grow behavior for asset forms"],
  [
    "brain",
    "dropdown-menu.tsx",
    "uses the newer shadcn data-slot implementation",
  ],
  [
    "content",
    "scroll-area.tsx",
    "supports the editor's horizontal scrollbar and viewport override",
  ],
  [
    "forms",
    "popover.tsx",
    "uses wider collision padding for form-editor controls",
  ],
  ["factory", "input.tsx", "factory-specific input implementation"],
  ["factory", "textarea.tsx", "factory-specific textarea implementation"],
  ["mail", "sonner.tsx", "uses Mail-specific toast visuals and actions"],
  [
    "plan",
    "tabs.tsx",
    "adds a transparent border to preserve Plan trigger layout",
  ],
  [
    "clips",
    "tabs.tsx",
    "uses the shadcn line variant with an underline active state",
  ],
  [
    "slides",
    "tabs.tsx",
    "uses the shadcn line variant with an underline active state for Slides home filters and library tabs",
  ],
  ["slides", "tabs.tsx", "uses line-variant tabs in the Slides home library"],
  [
    "mail-2",
    "alert-dialog.tsx",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "mail-2",
    "button.tsx",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  ["mail-2", "dialog-title-row.tsx", "lays out the House dialog title row"],
  [
    "mail-2",
    "dialog.tsx",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "mail-2",
    "dropdown-menu.tsx",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "mail-2",
    "house-button.tsx",
    "adapts the House button to Mail's button variants",
  ],
  [
    "mail-2",
    "mail-toolkit-provider.tsx",
    "mounts the Toolkit and House providers for Mail",
  ],
  [
    "mail-2",
    "popover.tsx",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "mail-2",
    "select.tsx",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "mail-2",
    "settings-part-renderer.tsx",
    "supplies the House settings sections renderer",
  ],
  [
    "mail-2",
    "sheet.tsx",
    "wraps the Toolkit primitive with the House surface parts",
  ],
  [
    "mail-2",
    "tooltip.tsx",
    "wraps the Toolkit primitive with the House surface parts",
  ],
];

const scope = readTemplateScope();
const DIRECT_TOOLKIT_TEMPLATES = new Set(["design"]);
const EXPECTED_ACTIVE_TEMPLATES = [
  "analytics",
  "assets",
  "brain",
  "calendar",
  "chat",
  "clips",
  "content",
  "crm",
  "design",
  "dispatch",
  "factory",
  "forms",
  "mail",
  "mail-2",
  "plan",
  "slides",
  "tasks",
] as const;

function md5(content: string): string {
  return crypto.createHash("md5").update(content).digest("hex");
}

function readUiFile(template: string, filename: string): string {
  return fs.readFileSync(
    path.join(ROOT, "templates", template, "app", "components", "ui", filename),
    "utf-8",
  );
}

function getTemplates(): string[] {
  return getActiveSourceTemplates();
}

function getActiveSourceTemplates(): string[] {
  return scope
    .list((template) => {
      const templateRoot = path.join(ROOT, "templates", template);
      return (
        !template.startsWith(".") &&
        fs.existsSync(path.join(templateRoot, "package.json")) &&
        fs.existsSync(path.join(templateRoot, "app", "root.tsx"))
      );
    })
    .sort();
}

function walkTypeScriptFiles(directory: string): string[] {
  if (!fs.existsSync(directory)) return [];

  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return walkTypeScriptFiles(entryPath);
    return /\.tsx?$/.test(entry.name) ? [entryPath] : [];
  });
}

function isToolkitPrimitiveReExport(content: string): boolean {
  return /^export\s+\*\s+from\s+["']@agent-native\/toolkit\/ui\/[^"']+["'];?\s*$/.test(
    content.trim(),
  );
}

function getPrimitives(template: string): string[] {
  const dir = path.join(ROOT, "templates", template, "app", "components", "ui");
  if (DIRECT_TOOLKIT_TEMPLATES.has(template)) return [];
  return fs
    .readdirSync(dir)
    .filter(
      (f) =>
        f.endsWith(".tsx") &&
        !f.endsWith(".test.tsx") &&
        !f.endsWith(".spec.tsx"),
    );
}

describe("ui-primitives sync guard", () => {
  it("tracks every active source template explicitly", () => {
    expect(getActiveSourceTemplates()).toEqual(
      EXPECTED_ACTIVE_TEMPLATES.filter(scope.includes),
    );
  });

  it("keeps the design-system seam wired in every active source template", () => {
    const violations: string[] = [];

    for (const template of getActiveSourceTemplates()) {
      const appRoot = path.join(ROOT, "templates", template, "app");
      const designSystemPath = path.join(appRoot, "design-system.ts");
      const providerPath = path.join(
        appRoot,
        "components",
        "ui",
        "toolkit-provider.tsx",
      );
      const rootPath = path.join(appRoot, "root.tsx");
      const packagePath = path.join(
        ROOT,
        "templates",
        template,
        "package.json",
      );

      if (!fs.existsSync(designSystemPath)) {
        violations.push(`${template}: missing app/design-system.ts`);
      }
      const direct = DIRECT_TOOLKIT_TEMPLATES.has(template);
      if (!direct && !fs.existsSync(providerPath)) {
        violations.push(
          `${template}: missing app/components/ui/toolkit-provider.tsx`,
        );
      }

      if (fs.existsSync(designSystemPath)) {
        const designSystem = fs.readFileSync(designSystemPath, "utf-8");
        if (!designSystem.includes("defineDesignSystem")) {
          violations.push(
            `${template}: app/design-system.ts does not define the design system`,
          );
        }
      }
      if (!direct && fs.existsSync(providerPath)) {
        const provider = fs.readFileSync(providerPath, "utf-8");
        if (!provider.includes("designSystem={designSystem}")) {
          violations.push(
            `${template}: toolkit-provider does not register designSystem`,
          );
        }
      }

      const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf-8"));
      if (!packageJson.dependencies?.["@agent-native/toolkit"]) {
        violations.push(
          `${template}: missing @agent-native/toolkit dependency`,
        );
      }

      const root = fs.readFileSync(rootPath, "utf-8");
      if (direct) {
        if (
          !/<ToolkitProvider\s[^>]*designSystem=\{designSystem\}/.test(root)
        ) {
          violations.push(
            `${template}: root.tsx does not register designSystem on ToolkitProvider`,
          );
        }
        continue;
      }
      if (!/from\s+["'][^"']*components\/ui\/toolkit-provider["']/.test(root)) {
        violations.push(
          `${template}: root.tsx does not import toolkit-provider`,
        );
      }
      if (!/<AppToolkitProvider(?:\s|>)/.test(root)) {
        violations.push(
          `${template}: root.tsx does not render AppToolkitProvider`,
        );
      }
    }

    expect(
      violations,
      [
        "Active source templates must expose the app design-system seam.",
        ...violations,
      ].join("\n"),
    ).toEqual([]);
  });

  it("routes app UI imports through local adapters", () => {
    const violations: string[] = [];

    for (const template of getActiveSourceTemplates()) {
      if (DIRECT_TOOLKIT_TEMPLATES.has(template)) continue;
      const appRoot = path.join(ROOT, "templates", template, "app");
      const uiRoot = path.join(appRoot, "components", "ui");

      for (const file of walkTypeScriptFiles(appRoot)) {
        if (file.startsWith(`${uiRoot}${path.sep}`)) continue;
        const content = fs.readFileSync(file, "utf-8");
        if (!content.includes("@agent-native/toolkit/ui/")) continue;
        violations.push(path.relative(ROOT, file));
      }
    }

    expect(
      violations,
      [
        "App code must import UI through app/components/ui adapters.",
        "Direct @agent-native/toolkit/ui imports found in:",
        ...violations,
      ].join("\n"),
    ).toEqual([]);
  });

  it("keeps local primitive implementations explicit and documented", () => {
    const allowed = new Map(
      LOCAL_IMPLEMENTATION_ALLOW_LIST.map(([template, primitive, reason]) => [
        `${template}:${primitive}`,
        reason,
      ]),
    );
    const violations: string[] = [];

    for (const template of getActiveSourceTemplates()) {
      const uiRoot = path.join(
        ROOT,
        "templates",
        template,
        "app",
        "components",
        "ui",
      );
      if (!fs.existsSync(uiRoot)) continue;

      for (const primitive of fs
        .readdirSync(uiRoot)
        .filter(
          (file) =>
            file.endsWith(".tsx") &&
            !file.endsWith(".test.tsx") &&
            !file.endsWith(".spec.tsx") &&
            file !== "toolkit-provider.tsx",
        )) {
        const content = fs.readFileSync(path.join(uiRoot, primitive), "utf-8");
        if (isToolkitPrimitiveReExport(content)) continue;
        if (allowed.has(`${template}:${primitive}`)) continue;
        violations.push(
          `${template}/${primitive}: use a Toolkit re-export or document the app-specific behavior`,
        );
      }
    }

    expect(
      violations,
      [
        "Undocumented local UI implementations bypass the shared adapter path.",
        ...violations,
      ].join("\n"),
    ).toEqual([]);
  });

  it("keeps local-implementation allow-list entries valid", () => {
    for (const [
      template,
      primitive,
      reason,
    ] of LOCAL_IMPLEMENTATION_ALLOW_LIST) {
      if (!scope.includes(template)) continue;
      const file = path.join(
        ROOT,
        "templates",
        template,
        "app",
        "components",
        "ui",
        primitive,
      );
      expect(
        reason,
        `LOCAL_IMPLEMENTATION_ALLOW_LIST entry ${template}:${primitive} has no reason`,
      ).toBeTruthy();
      expect(
        fs.existsSync(file),
        `LOCAL_IMPLEMENTATION_ALLOW_LIST entry ${template}:${primitive} does not exist`,
      ).toBe(true);
      if (fs.existsSync(file)) {
        expect(
          // source-read-ok: This architecture check verifies the UI adapter form.
          isToolkitPrimitiveReExport(fs.readFileSync(file, "utf-8")),
          `LOCAL_IMPLEMENTATION_ALLOW_LIST entry ${template}:${primitive} is now a Toolkit re-export; remove it`,
        ).toBe(false);
      }
    }
  });

  it("keeps shared ui primitives byte-identical across templates, except documented allow-list", () => {
    const templates = getTemplates();

    const hashes = new Map<string, Map<string, string[]>>();
    const allowed = new Set(ALLOW_LIST.map(([p, t]) => `${p}:${t}`));

    for (const template of templates) {
      for (const primitive of getPrimitives(template)) {
        if (scope.isScoped && allowed.has(`${primitive}:${template}`)) continue;
        const content = readUiFile(template, primitive);
        const h = md5(content);

        if (!hashes.has(primitive)) hashes.set(primitive, new Map());
        const byHash = hashes.get(primitive)!;
        if (!byHash.has(h)) byHash.set(h, []);
        byHash.get(h)!.push(template);
      }
    }

    const violations: string[] = [];

    for (const [primitive, byHash] of hashes) {
      if (byHash.size <= 1) continue;

      let canonicalHash = "";
      let canonicalCount = 0;
      for (const [h, templates] of byHash) {
        if (templates.length > canonicalCount) {
          canonicalCount = templates.length;
          canonicalHash = h;
        }
      }

      for (const [h, templates] of byHash) {
        if (h === canonicalHash) continue;
        for (const template of templates) {
          const key = `${primitive}:${template}`;
          if (!allowed.has(key)) {
            violations.push(
              `${primitive} in "${template}" differs from canonical (held by ${canonicalCount} templates) and is not in ALLOW_LIST`,
            );
          }
        }
      }
    }

    expect(
      violations,
      [
        "Some ui primitives have drifted from the canonical version.",
        "Either update the drifted template(s) to match the canonical,",
        "or add an entry to ALLOW_LIST in ui-primitives-sync.spec.ts",
        "with a comment explaining why the deviation is intentional.",
        "",
        ...violations,
      ].join("\n"),
    ).toEqual([]);
  });

  it("every allow-list entry references an existing template+primitive pair", () => {
    const templates = getTemplates();
    const templateSet = new Set(templates);

    for (const [primitive, template, reason] of ALLOW_LIST) {
      if (!scope.includes(template)) continue;
      expect(
        reason,
        `ALLOW_LIST entry ${primitive}:${template} has no reason`,
      ).toBeTruthy();
      expect(
        templateSet.has(template),
        `ALLOW_LIST entry ${primitive}:${template} — template "${template}" does not exist`,
      ).toBe(true);

      const primitiveExists = fs.existsSync(
        path.join(
          ROOT,
          "templates",
          template,
          "app",
          "components",
          "ui",
          primitive,
        ),
      );
      expect(
        primitiveExists,
        `ALLOW_LIST entry ${primitive}:${template} — file does not exist; remove stale entry`,
      ).toBe(true);
    }
  });

  it("every allow-listed template actually diverges from canonical (no stale allow-list entries)", () => {
    const templates = getTemplates();

    const hashes = new Map<string, Map<string, string[]>>();
    for (const template of templates) {
      for (const primitive of getPrimitives(template)) {
        const content = readUiFile(template, primitive);
        const h = md5(content);
        if (!hashes.has(primitive)) hashes.set(primitive, new Map());
        const byHash = hashes.get(primitive)!;
        if (!byHash.has(h)) byHash.set(h, []);
        byHash.get(h)!.push(template);
      }
    }

    const stale: string[] = [];
    const allowed = new Set(ALLOW_LIST.map(([p, t]) => `${p}:${t}`));
    for (const [primitive, template] of ALLOW_LIST) {
      if (!scope.includes(template)) continue;
      const byHash = hashes.get(primitive);
      if (!byHash) continue;

      let canonicalHash = "";
      let canonicalCount = 0;
      for (const [h, ts] of byHash) {
        const count = scope.isScoped
          ? ts.filter((name) => !allowed.has(`${primitive}:${name}`)).length
          : ts.length;
        if (count > canonicalCount) {
          canonicalCount = count;
          canonicalHash = h;
        }
      }

      let templateHash = "";
      for (const [h, ts] of byHash) {
        if (ts.includes(template)) {
          templateHash = h;
          break;
        }
      }

      if (templateHash === canonicalHash) {
        stale.push(
          `${primitive}:${template} is in ALLOW_LIST but is now identical to canonical; remove the stale entry`,
        );
      }
    }

    expect(
      stale,
      [
        "Stale ALLOW_LIST entries detected (template now matches canonical).",
        "Remove them from ui-primitives-sync.spec.ts:",
        ...stale,
      ].join("\n"),
    ).toEqual([]);
  });
});
