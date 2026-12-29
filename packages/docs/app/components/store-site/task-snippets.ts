// i18n-raw-literal-disable-file: Literal code copied into guide examples.
export const snippets = {
  webuiCompose: {
    lang: "yaml",
    code: 'services:\n  open-webui:\n    image: ghcr.io/open-webui/open-webui:main\n    ports:\n      # Bound strictly to localhost (loopback only, never 0.0.0.0).\n      - "127.0.0.1:${OPEN_WEBUI_PORT:-3000}:8080"\n    extra_hosts:\n      - "host.docker.internal:host-gateway"\n    environment:\n      - WEBUI_SECRET_KEY=${WEBUI_SECRET_KEY:?Set WEBUI_SECRET_KEY in .env}\n      - OLLAMA_BASE_URL=${OLLAMA_BASE_URL:-http://host.docker.internal:11434}\n    volumes:\n      - open-webui-data:/app/backend/data\n    restart: unless-stopped\n\nvolumes:\n  open-webui-data:',
  },
  webuiKey: {
    lang: "bash",
    code: "(umask 077 && set -C && key=$(openssl rand -hex 32) && printf 'WEBUI_SECRET_KEY=%s\\n' \"$key\" > .env)",
  },
  webuiUp: {
    lang: "bash",
    code: "docker compose up -d open-webui\ndocker compose ps open-webui",
  },
  webuiLogs: { lang: "bash", code: "docker compose logs --tail 30 open-webui" },
  webuiPull: { lang: "bash", code: "ollama pull llama3.2:3b" },
  webuiModels: { lang: "bash", code: "ollama list" },
  webuiRestart: {
    lang: "bash",
    code: "docker compose restart open-webui\ndocker compose ps open-webui",
  },
  webuiStop: { lang: "bash", code: "docker compose stop open-webui" },
  webuiStart: { lang: "bash", code: "docker compose start open-webui" },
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
  pairTheme: {
    lang: "ini",
    code: "theme = dark:Catppuccin Frappe,light:Catppuccin Latte",
  },
  themePicker: {
    lang: "bash",
    code: "/Applications/Ghostty.app/Contents/MacOS/ghostty +list-themes",
  },
  bugRules: {
    lang: "markdown",
    code: "# Project rules\n\n## Fixing a bug\n- Reproduce the bug with a failing test before changing the implementation.\n- Run `node --test` from the project root after the fix. If it fails, report the failing test and first error. If you couldn't run it, say why.\n- Report the failing case and the result after the change.",
  },
  uiRules: {
    lang: "markdown",
    code: "## UI changes\n- Reuse the nearest existing component and its spacing tokens.\n- Check the changed screen at 390px and 1440px. Test a long label and an empty list. Report clipping or horizontal scroll. If you can't open a browser, say which checks remain.",
  },
  dbRules: {
    lang: "markdown",
    code: "## Database changes\n- Before changing a schema, list the affected reads and writes.\n- Include a rollback plan and call out data that can't be recovered.",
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
  sequence: {
    lang: "sequence",
    code: "sequenceDiagram\n    autonumber\n    participant Customer\n    participant Store\n    participant Payment\n\n    Customer->>Store: Submit order\n    Store->>Payment: Charge card\n\n    Payment-->>Store: Payment approved\n    Store-->>Customer: Send receipt",
  },
  branch: {
    lang: "sequence",
    code: "    alt Approved\n        Payment-->>Store: Charge succeeded\n        Store-->>Customer: Send receipt\n    else Declined\n        Payment-->>Store: Card declined\n        Store-->>Customer: Ask for another card\n    end",
  },
} as const;
