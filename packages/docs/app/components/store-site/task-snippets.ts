// i18n-raw-literal-disable-file: Literal code copied into guide examples.
export const snippets = {
  ollamaPull: { lang: "bash", code: "ollama pull bonsai-2:27b" },
  ollamaConfig: {
    lang: "json",
    code: '{\n  "$schema": "https://opencode.ai/config.json",\n  "provider": {\n    "ollama": {\n      "models": {\n        "bonsai-2:27b": {\n          "options": { "reasoningEffort": "none" }\n        }\n      }\n    }\n  }\n}',
  },
  ollamaLaunch: { lang: "bash", code: "ollama launch opencode" },
  ollamaRequest: {
    lang: "markdown",
    code: 'Add a search box between the header and the list of records. Keep the header as it is. As I type, show only the records whose title or artist matches, ignoring upper and lower case. Update the record count to the number shown. If nothing matches, show "No records found" where the list was. Read index.html, app.js and styles.css first.',
  },
  blackholeInstall: { lang: "bash", code: "brew install blackhole-2ch" },
  blackholeUninstall: { lang: "bash", code: "brew uninstall blackhole-2ch" },
  webuiRun: {
    lang: "bash",
    code: "docker run -d --name open-webui \\\n  -p 127.0.0.1:3000:8080 \\\n  --add-host=host.docker.internal:host-gateway \\\n  -e WEBUI_SECRET_KEY_FILE=/app/backend/data/.webui_secret_key \\\n  -v open-webui:/app/backend/data \\\n  --restart unless-stopped \\\n  ghcr.io/open-webui/open-webui:main",
  },
  webuiPull: { lang: "bash", code: "ollama pull llama3.2:3b" },
  webuiLogs: { lang: "bash", code: "docker logs --tail 30 open-webui" },
  askOpenCode: {
    lang: "json",
    code: '{\n  "$schema": "https://opencode.ai/config.json",\n  "permissions": [\n    { "action": "shell", "resource": "*", "effect": "ask" }\n  ]\n}',
  },
  askPi: {
    lang: "typescript",
    code: 'import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";\n\nexport default function (pi: ExtensionAPI) {\n  pi.on("tool_call", async (event, ctx) => {\n    if (event.toolName !== "bash") return;\n    if (!ctx.hasUI) return { block: true, reason: "Nobody to ask" };\n    const ok = await ctx.ui.confirm("Run this command?", String(event.input.command));\n    if (!ok) return { block: true, reason: "You said no" };\n  });\n}',
  },
  dailyDate: {
    lang: "markdown",
    code: '---\ndate: "{{date}}"\ntype: build-log\n---\n\n# Build Log {{date}}',
  },
  splitKeys: {
    lang: "ini",
    code: "keybind = ctrl+alt+r=new_split:right\nkeybind = ctrl+alt+d=new_split:down\nkeybind = ctrl+alt+l=goto_split:right",
  },
  split: { lang: "ini", code: "keybind = ctrl+b>v=new_split:right" },
  singleTheme: { lang: "ini", code: "theme = Catppuccin Mocha" },
  catppuccinPair: {
    lang: "ini",
    code: "theme = dark:Catppuccin Mocha,light:Catppuccin Latte",
  },
  rosePinePair: {
    lang: "ini",
    code: "theme = dark:Rose Pine,light:Rose Pine Dawn",
  },
  pairTheme: {
    lang: "ini",
    code: "theme = dark:Catppuccin Frappe,light:Catppuccin Latte",
  },
  themePicker: {
    lang: "bash",
    code: "/Applications/Ghostty.app/Contents/MacOS/ghostty +list-themes",
  },
  validateGhosttyConfig: {
    lang: "bash",
    code: "ghostty +validate-config",
  },
  shaderFolder: {
    lang: "bash",
    code: "mkdir -p ~/.config/ghostty/shaders\ncurl -fsSL https://raw.githubusercontent.com/sahaj-b/cursor-shaders/main/ghostty/cursor_warp.glsl \\\n  -o ~/.config/ghostty/shaders/cursor_warp.glsl",
  },
  shaderConfig: {
    lang: "ini",
    code: "custom-shader = ~/.config/ghostty/shaders/cursor_warp.glsl",
  },
  shaderChain: {
    lang: "ini",
    code: "# Shaders run in order; each feeds the next via iChannel0\ncustom-shader = ~/.config/ghostty/shaders/cursor_warp.glsl\ncustom-shader = ~/.config/ghostty/shaders/subtle-bloom.glsl",
  },
  shaderDisable: {
    lang: "ini",
    code: "# Remove or comment out custom-shader, or clear it explicitly:\ncustom-shader =",
  },
  shaderAnimation: {
    lang: "ini",
    code: "# Default: animate only while the Ghostty window is focused\ncustom-shader-animation = true\n\n# Lowest laptop battery draw (redraws only on terminal updates):\n# custom-shader-animation = false\n\n# Keep animating unfocused windows (higher GPU/battery use):\n# custom-shader-animation = always",
  },
  claudeStarter: {
    lang: "markdown",
    code: `# Billing API

## Commands
- Single test file: \`pnpm --filter @acme/api test -- --run src/routes/invoices.test.ts\`
  Do not run bare \`pnpm test\`; Vitest stays open in watch mode.
- Typecheck one package: \`pnpm --filter @acme/api typecheck\`
- Format and lint changed files: \`pnpm check:changed\`

## Conventions and legacy code
- Follow \`packages/api/src/routes/invoices.ts\` for new endpoints (Zod input schema and typed error responses).
- \`packages/api/src/legacy-v1/\` serves old webhook clients and is frozen. Do not copy its patterns or refactor it unless a task explicitly asks for v1.
- Import shared types from \`@acme/contracts\`, not relative paths across packages.

## Traps
- Production runs zero-downtime deploys against one Postgres database: keep migrations additive and never drop or rename a column in the same release as code changes.
- Store money as integer minor units (\`amountCents\`), never floats.
- Integration tests expect \`stripe-mock\` on port 12111; skip \`*.integration.test.ts\` if Docker is stopped and say so in your reply.`,
  },
  bunExcerpt: {
    lang: "markdown",
    code: `## Building and Running Bun

### Build Commands

- **Build Bun**: \`bun bd\`
  - Creates a debug build at \`./build/debug/bun-debug\`
  - **CRITICAL**: do not set a timeout when running \`bun bd\`
- **Run tests with your debug build**: \`bun bd test <test-file>\`
  - **CRITICAL**: Never use \`bun test\` directly - it won't include your changes
- **Run any command with debug build**: \`bun bd <command>\`

\`\`\`sh
bun bd test foo.test.ts                    # debug build + quiet debug logs
bun run build test foo.test.ts             # debug build
bun run build:release -p 'Bun.version'     # release build
\`\`\`

### Changes that don't require a build

Edits to **TypeScript type declarations** (\`packages/bun-types/**/*.d.ts\`) do not touch any compiled code, so \`bun bd\` is unnecessary. Run it directly with the system Bun:

\`\`\`sh
bun test test/integration/bun-types/bun-types.test.ts
\`\`\`

### Running Tests

- **Single test file**: \`bun bd test test/js/bun/http/serve.test.ts\`
- **Fuzzy match test file**: \`bun bd test http/serve.test.ts\`
- **With filter**: \`bun bd test test/js/bun/http/serve.test.ts -t "should handle"\``,
  },
  sentryExcerpt: {
    lang: "markdown",
    code: `# Sentry Development Guide for AI Agents

> AGENTS.md files are the source of truth for AI agent instructions. Always update the relevant AGENTS.md file when adding or modifying agent guidance. Do not add to CLAUDE.md.

### Python Command Execution Requirements

Run Python commands (pytest, mypy, prek, etc.) in the virtualenv, where the project's dependencies are installed:

\`\`\`bash
cd /path/to/sentry && .venv/bin/pytest tests/...
cd /path/to/sentry && source .venv/bin/activate && pytest tests/...
\`\`\`

#### Setup

\`\`\`bash
SENTRY_DEVENV_FRONTEND_ONLY=1 devenv sync
direnv allow    # activate the environment
devservices up  # bring up services
\`\`\`

For full environment setup/troubleshooting, use the **\`setup-dev\`** skill.

When the devserver runs, its full console output is teed to \`.artifacts/dev.log\`. Agents can't see the devserver terminal - \`tail\`/\`grep\` this file to inspect startup, reloads, request logs, and tracebacks.

#### Testing

\`\`\`bash
# Run a specific test file. Do not run pytest by itself; it'll take forever!
.venv/bin/pytest -n3 -svv --reuse-db tests/sentry/api/test_base.py
\`\`\``,
  },
  claudeActionExcerpt: {
    lang: "markdown",
    code: `# CLAUDE.md

## Commands

\`\`\`bash
bun test                # Run tests
bun run typecheck       # TypeScript type checking
bun run format          # Format with prettier
bun run format:check    # Check formatting
\`\`\`

## How It Runs

Single entrypoint: \`src/entrypoints/run.ts\` orchestrates everything - prepare, install Claude Code CLI, execute Claude via \`base-action/\` functions (imported directly, not subprocess), then cleanup. SSH signing cleanup and token revocation are separate \`always()\` steps in \`action.yml\`.

## Things That Will Bite You

- **Strict TypeScript**: \`noUnusedLocals\` and \`noUnusedParameters\` are enabled. Typecheck will fail on unused variables.
- **Discriminated unions for GitHub context**: call \`isEntityContext(context)\` before accessing \`context.issue\` or \`context.pullRequest\`.
- **Token lifecycle matters**: The GitHub App token is obtained early and revoked in a separate \`always()\` step in \`action.yml\`. If you move token revocation into \`run.ts\`, it won't run if the process crashes.
- **\`action.yml\` outputs reference step IDs**: If you rename the step ID, update the outputs section too.
- **Integration testing** happens in a separate repo (\`install-test\`), not here. The tests in this repo are unit tests.`,
  },
  claudePathRule: {
    lang: "markdown",
    code: `---
paths:
  - "packages/api/migrations/**/*.sql"
  - "packages/api/src/db/**/*.ts"
---

# Database migrations

- Keep schema changes additive so running containers stay compatible during deploys.
- Test new migrations locally with \`pnpm --filter @acme/api db:migrate:test\`.`,
  },
  agentsShare: {
    lang: "markdown",
    code: `@AGENTS.md

## Claude Code
- Run \`/doctor prompt-audit\` after renaming scripts or moving packages.
- Put personal sandbox URLs in \`CLAUDE.local.md\`, not in this file.`,
  },
  init: {
    lang: "bash",
    code: "git worktree add -b fix/collapse-hyphens ../slug-kit-fix main\ngit worktree list",
  },
  inspect: { lang: "bash", code: "git -C ../slug-kit-fix status -sb" },
  commit: { lang: "bash", code: "git log -1 --oneline fix/collapse-hyphens" },
  check: {
    lang: "bash",
    code: "git -C ../slug-kit-fix status --short --ignored",
  },
  remove: {
    lang: "bash",
    code: "git worktree remove ../slug-kit-fix\ngit worktree list\ngit branch --list fix/collapse-hyphens",
  },
  practice: { lang: "bash", code: "bash init-demo.sh\ncd slug-kit" },
  foreignKeys: {
    lang: "sql",
    code: `FOREIGN KEY (customer_id)
  REFERENCES customers(id)

FOREIGN KEY (order_id)
  REFERENCES orders(id)`,
  },
  base: {
    lang: "mermaid",
    code: `erDiagram
    WORKSPACE ||--o{ WEBHOOK_ENDPOINT : "registers"

    WORKSPACE {
        uuid id PK
        string slug UK "URL-safe identifier"
        timestamp created_at
    }

    WEBHOOK_ENDPOINT {
        uuid id PK
        uuid workspace_id FK
        string target_url
        boolean active
    }`,
  },
  attempts: {
    lang: "mermaid",
    code: `    WEBHOOK_ENDPOINT ||--o{ DELIVERY_ATTEMPT : "logs"

    DELIVERY_ATTEMPT {
        uuid id PK
        uuid endpoint_id FK
        int status_code "HTTP response code"
        timestamp attempted_at
    }`,
  },
  reactSnippet: {
    lang: "json",
    code: '{\n  "React TypeScript Component": {\n    "scope": "typescriptreact",\n    "prefix": "rcmp",\n    "body": [\n      "export interface ${1:StatusBadge}Props {",\n      "  ${2:label}: string;",\n      "}",\n      "",\n      "export function ${1:StatusBadge}({ ${2:label} }: ${1:StatusBadge}Props) {",\n      "  return (",\n      "    <${3:section}>",\n      "      <h2>{${2:label}}</h2>",\n      "      $0",\n      "    </${3:section}>",\n      "  );",\n      "}"\n    ],\n    "description": "Exported React component with linked props interface and wrapper tag"\n  }\n}',
  },
  vsCodeSingleTheme: {
    lang: "json",
    code: '{\n  "workbench.colorTheme": "Catppuccin Mocha"\n}',
  },
  vsCodeAutoSwitch: {
    lang: "json",
    code: '{\n  "window.autoDetectColorScheme": true,\n  "workbench.preferredDarkColorTheme": "Catppuccin Mocha",\n  "workbench.preferredLightColorTheme": "Catppuccin Latte"\n}',
  },
  vsCodeInstallTheme: {
    lang: "bash",
    code: "code --install-extension Catppuccin.catppuccin-vsc",
  },
  bugTriage: {
    lang: "mermaid",
    code: `flowchart TD
    A[New bug report] --> B{Can we reproduce it?}
    B -->|Yes| C[Assign to engineer]
    B -->|No| D[Request steps from reporter]
    C --> E[Verify fix]`,
  },
  comfyuiModelFolders: {
    lang: "bash",
    code: `ComfyUI/models/
├── diffusion_models/
│   └── wan2.2_ti2v_5B_fp16.safetensors        # 9.31 GiB
├── text_encoders/
│   └── umt5_xxl_fp8_e4m3fn_scaled.safetensors # 6.27 GiB
└── vae/
    └── wan2.2_vae.safetensors                 # 1.31 GiB`,
  },
  sequence: {
    lang: "sequence",
    code: "sequenceDiagram\n    autonumber\n    participant Customer\n    participant Store\n    participant Payment\n\n    Customer->>Store: Submit order\n    Store->>Payment: Charge card\n\n    Payment-->>Store: Payment approved\n    Store-->>Customer: Send receipt",
  },
  branch: {
    lang: "sequence",
    code: "    alt Approved\n        Payment-->>Store: Charge succeeded\n        Store-->>Customer: Send receipt\n    else Declined\n        Payment-->>Store: Card declined\n        Store-->>Customer: Ask for another card\n    end",
  },
  excelCfExact: {
    lang: "typescript",
    code: "=NOT(EXACT(A1,'Q1 Quote'!A1))",
  },
  excelDiffSheet: {
    lang: "typescript",
    code: "=IF(EXACT('Q1 Quote'!A1,'Q2 Quote'!A1),\"\",'Q1 Quote'!A1&\" -> \"&'Q2 Quote'!A1)",
  },
  excelKeyCopy: {
    lang: "typescript",
    code: "=A2",
  },
  excelCompositeKey: {
    lang: "typescript",
    code: '=A2&"|"&C2',
  },
  excelDupCheck: {
    lang: "typescript",
    code: "=COUNTIF($G$2:$G$8,G2)>1",
  },
  excelAddedMatch: {
    lang: "typescript",
    code: '=IF(ISNA(XMATCH(G2,\'Q1 Quote\'!$G$2:$G$8)),"Added","")',
  },
  excelRemovedMatch: {
    lang: "typescript",
    code: '=IF(ISNA(XMATCH(G2,\'Q2 Revised\'!$G$2:$G$8)),"Removed","")',
  },
  excelPriceXlookup: {
    lang: "typescript",
    code: '=LET(old,XLOOKUP(G2,\'Q1 Quote\'!$G$2:$G$8,\'Q1 Quote\'!$E$2:$E$8&"","#MISSING#"),IF(old="#MISSING#","Added",IF(EXACT(E2&"",old),"","Changed")))',
  },
  excelRowMatch: {
    lang: "typescript",
    code: '=LET(m,XMATCH(G2,\'Q1 Quote\'!$G$2:$G$8),IF(ISNA(m),"Added",IF(AND(EXACT(B2:F2&"",INDEX(\'Q1 Quote\'!$B$2:$F$8&"",m,0))),"","Changed")))',
  },
  opencodeCliInstall: {
    lang: "bash",
    code: "npm install -g @opencode/cli\nopencode --version",
  },
  opencodePluginInstallPlannotator: {
    lang: "bash",
    code: "opencode plugin add @plannotator/opencode",
  },
  opencodePluginInstallSlim: {
    lang: "bash",
    code: "npx oh-my-opencode-slim@latest install",
  },
  opencodeSlimPresetJson: {
    lang: "json",
    code: '{\n  "$schema": "https://unpkg.com/oh-my-opencode-slim@latest/oh-my-opencode-slim.schema.json",\n  "preset": "local",\n  "presets": {\n    "local": {\n      "orchestrator": { "model": "ollama/bonsai-2:27b" },\n      "explorer": { "model": "ollama/bonsai-2:27b" },\n      "oracle": { "model": "ollama/bonsai-2:27b" },\n      "designer": { "model": "ollama/bonsai-2:27b" },\n      "fixer": { "model": "ollama/bonsai-2:27b" }\n    }\n  }\n}',
  },
  opencodePluginInstallDcp: {
    lang: "bash",
    code: "opencode plugin add @tarquinen/opencode-dcp",
  },
  opencodePluginVerifyAndUpdate: {
    lang: "bash",
    code: "opencode plugin list\nopencode plugin check\nopencode plugin update",
  },
  opencodePluginRemove: {
    lang: "bash",
    code: "opencode plugin remove @plannotator/opencode",
  },
  opencodePluginProjectJson: {
    lang: "json",
    code: '{\n  "$schema": "https://opencode.ai/config.json",\n  "plugins": [\n    "@plannotator/opencode",\n    "@tarquinen/opencode-dcp@3.2.2"\n  ]\n}',
  },
} as const;
