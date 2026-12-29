// i18n-raw-literal-disable-file: Literal code copied into guide examples.
export const snippets = {
  init: {
    lang: "bash",
    code: `bash init-demo.sh
cd slug-kit
git status -sb
git worktree add -b fix/collapse-hyphens ../slug-kit-fix main
git worktree list`,
  },
  edit: {
    lang: "bash",
    code: `echo "// WIP on main: trying a docs prefix idea" >> src/slug.mjs
git status -sb
cd ../slug-kit-fix`,
  },
  test: {
    lang: "bash",
    code: `git status -sb
node --test`,
  },
  commit: {
    lang: "bash",
    code: `git add src/slug.mjs test/slug.test.mjs
git commit -m "Collapse repeated hyphens"
cd ../slug-kit
git log --oneline --all --graph -n 5`,
  },
  remove: {
    lang: "bash",
    code: `git worktree remove ../slug-kit-fix
git worktree list
git branch --list fix/collapse-hyphens
git status -sb`,
  },
  refusal: {
    lang: "bash",
    code: `git worktree add -b wip/note ../slug-kit-wip main
cd ../slug-kit-wip
echo "draft: compare prefix styles" > draft.txt
cd ../slug-kit
git worktree remove ../slug-kit-wip`,
  },
  inspect: {
    lang: "bash",
    code: `cd ../slug-kit-wip
git status -sb
cat draft.txt`,
  },
  recover: {
    lang: "bash",
    code: `git add draft.txt
git commit -m "Save draft note"
cd ../slug-kit
git worktree remove ../slug-kit-wip
git show wip/note:draft.txt`,
  },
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
} as const;
