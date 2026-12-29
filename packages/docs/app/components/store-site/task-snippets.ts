// i18n-raw-literal-disable-file: Literal code copied into guide examples.
export const snippets = {
  previewThemes: { lang: "bash", code: "ghostty +list-themes" },
  macThemes: {
    lang: "bash",
    code: "/Applications/Ghostty.app/Contents/MacOS/ghostty +list-themes",
  },
  themePair: {
    lang: "ini",
    code: "theme = dark:Catppuccin Frappe,light:Catppuccin Latte",
  },
  validateTheme: { lang: "bash", code: "ghostty +validate-config" },
  swatches: { lang: "bash", code: "sh color-check.sh" },
  server: { lang: "bash", code: "node server.mjs" },
  tests: { lang: "bash", code: "node --test" },
  splits: {
    lang: "ini",
    code: `keybind = ctrl+b>v=new_split:right
keybind = ctrl+b>s=new_split:down
keybind = ctrl+b>h=goto_split:left
keybind = ctrl+b>j=goto_split:down
keybind = ctrl+b>k=goto_split:up
keybind = ctrl+b>l=goto_split:right
keybind = ctrl+b>z=toggle_split_zoom
keybind = ctrl+b>x=close_surface
unfocused-split-opacity = 0.8`,
  },
  init: {
    lang: "bash",
    code: "git worktree add -b quick-fix ../quick-fix HEAD\ngit worktree list",
  },
  inspect: { lang: "bash", code: "git -C ../quick-fix status -sb" },
  commit: { lang: "bash", code: "git log -1 --oneline quick-fix" },
  check: { lang: "bash", code: "git -C ../quick-fix status --short --ignored" },
  remove: {
    lang: "bash",
    code: "git worktree remove ../quick-fix\ngit worktree list\ngit branch --list quick-fix",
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
