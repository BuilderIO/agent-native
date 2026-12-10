import fs from "node:fs";
import path from "node:path";

export const AGENT_NATIVE_ACTIONS_SKILL_NAME = "agent-native-actions";

export const AGENT_NATIVE_ACTIONS_SKILL_RELATIVE_PATH = path.join(
  ".agents",
  "skills",
  AGENT_NATIVE_ACTIONS_SKILL_NAME,
  "SKILL.md",
);

export const AGENT_NATIVE_ACTIONS_SKILL_MD = `---
name: agent-native-actions
description: Build and maintain backend operations with @agent-native/actions. Use whenever adding a new feature, endpoint, mutation, data fetch, CLI command, or AI tool in this app so UI, HTTP, CLI, MCP, and AI SDKs always share one typed action.
---

# Agent-Native Actions

This repository uses \`@agent-native/actions\` as the single source of truth for application operations.

## Core Rule: Always Build New Capabilities as Actions

When adding any new backend feature, query, mutation, or integration:

1. **Create one file per operation in \`actions/<verb-noun>.ts\`** (for example \`actions/list-deals.ts\`, \`actions/create-invoice.ts\`, \`actions/refund-charge.ts\`).
2. **Do not create parallel ad-hoc \`/api/*\` REST routes, Next.js Server Actions, tRPC procedures, or standalone database scripts** for normal app operations. Put the operation in \`actions/\` so your UI hooks, HTTP API, CLI, MCP server, and AI SDK tools automatically stay in parity.
3. Reserve custom routes only for streaming responses, binary/file uploads, inbound third-party webhooks, OAuth callbacks, or non-JSON endpoints.

## Defining an Action

Use the app's typed \`defineAppAction\` helper from \`actions/context.ts\` if present (otherwise import \`defineAction\` from \`@agent-native/actions\`):

\`\`\`ts
// actions/list-todos.ts
import { z } from "zod";
import { db } from "../lib/db";
import { defineAppAction } from "./context"; // or defineAction from "@agent-native/actions"

export default defineAppAction({
  description: "List todos for the current user",
  schema: z.object({
    done: z.boolean().optional().describe("Filter by completion status"),
  }),
  http: { method: "GET" },
  readOnly: true,
  authorize: (_input, ctx) => Boolean(ctx.user),
  run: async ({ done }, ctx) => {
    return db.todos.findMany({ where: { userId: ctx.user.id, done } });
  },
});
\`\`\`

### Action Authoring Checklist

- **Filename = action name:** \`actions/create-todo.ts\` becomes \`create-todo\`. Subfolders join with hyphens (\`actions/billing/refund.ts\` -> \`billing-refund\`). Prefix shared helpers with \`_\` (\`actions/_shared/db.ts\`) so they are not registered as actions.
- **Describe every field:** Always provide a concise one-line \`description\` and \`.describe(...)\` on schema fields so the CLI \`--help\`, MCP clients, and AI agents know how to call the action. Anyone can read descriptions (see Before Deploying), so keep secrets and internal details out of them.
- **Mark reads with both flags:** Set \`http: { method: "GET" }\` and \`readOnly: true\` on read-only queries. The UI query hooks always fetch with GET, so a \`readOnly\` action left on the default \`POST\` answers every query with a 405 and the UI quietly shows nothing. Leave mutations on default \`POST\` (or \`PUT\` / \`DELETE\`).
- **Use relative imports in actions:** The CLI and the stdio MCP server load actions with Node, outside the framework, and don't resolve tsconfig path aliases such as \`@/\`. That covers every file an action imports, not only the action file. If the app already uses aliases throughout, call actions through the HTTP endpoint (or the CLI's \`--remote\`) instead of the local CLI.
- **Use the context's builder everywhere:** Once \`actions/context.ts\` exists, define every action with the builder it exports (\`defineAppAction\`). An action defined with plain \`defineAction\` drops the typed client back to untyped and can fail the type check of \`.generated/actions.ts\` (\`Property 'user' is missing in type 'DefaultActionContext'\`). Move \`init\`'s \`actions/hello.ts\` to the builder or delete it; never make \`user\` optional to quiet the error.
- **Enforce auth in \`authorize(input, ctx)\`:** Never trust UI hiding. Check \`ctx\` (resolved once in \`actions/context.ts\`) inside \`authorize(input, ctx)\` so HTTP, CLI, MCP, and AI callers all go through the same check. In \`createContext\`, read the session from \`headers\`, not \`request\` (Server Components and form actions have no request), and let only a caller with no request (\`cli\`, or \`mcp\` over stdio) through as \`DEV_USER_ID\`, and only outside production.
- **Tell the user how to connect once auth exists:** After you add \`actions/context.ts\`, an MCP client with no key gets \`forbidden\`. Say so, and say what works: an \`Authorization: Bearer <key>\` header (the docs' "API keys for your own sign-in" if the app has its own session), or, on their own machine, the stdio server (\`claude mcp add my-app -- npx @agent-native/actions mcp\`) with \`DEV_USER_ID\` in \`.env.local\`, which the CLI and stdio server read.
- **Gate sensitive writes with \`needsApproval\`:** For destructive, irreversible, or high-value mutations (deleting data, issuing refunds, sending external emails), set \`needsApproval: true\` or \`needsApproval: (input, ctx) => ...\` and \`destructive: true\`. Without a \`verifyApproval\` on the registry, only the local CLI (\`--approved\`) can approve, so a UI button for that action always gets 403 \`approval_required\`. To let a person approve in the UI, add a \`verifyApproval\` that accepts the UI's \`approvalToken\` only from a browser session, never an API key (see the docs' "Approving actions"). A registry with a verifier ignores \`--approved\`, so leave the CLI on its default scan of \`actions/\`. Say in the action's \`description\` where a person approves it (for example, "a person approves refunds with the Refund button on /admin/orders"), so an agent that gets \`approval_required\` can tell the user where to go instead of inventing an approval flow.
- **When you get \`approval_required\` yourself:** Over MCP there's no way to approve. Tell the user what you wanted to run, with which input, and where a person approves it. Only add \`--approved\` to a CLI call after the user says yes to that exact call.
- **Numbers in GET query strings:** Plain query values arrive as strings (only \`true\`/\`false\` are converted), so \`?limit=5\` fails \`z.number()\`. The UI hooks send \`?input=<JSON>\` and keep types; for hand-written URLs, use \`z.coerce.number()\` or the \`input\` parameter.
- **Throw structured errors with \`fail()\` or \`defineActionErrors()\`:** Never throw bare strings or swallow errors into fake empty results. Use \`fail("Invoice not found", { statusCode: 404, errorCode: "not_found" })\`.
- **Hide internal-only actions from external agents when needed:** Set \`mcpTool: false\` (or \`agentTool: false\`) on UI-only or internal admin operations.

## Wiring the Framework

Make the change \`init\`'s \`Next step:\` names (the Vite plugin, the Next.js \`withAgentNativeActions()\` wrapper, or the Nuxt module) in the config file the app already has; it names the change but doesn't print the code, so take the import and exact form from the framework's docs page. Never replace the config file with an example from the docs: starters keep adapters and options there that the examples leave out.

## Calling Actions from UI Code

Create one typed hooks module and import hooks from it, never straight from the package. The package's default hook exports aren't typed per action, so a misspelled action name would still type-check. Never hand-write \`fetch("/api/...")\` calls for actions.

\`\`\`ts
// lib/actions-client.ts
import { createActionHooks } from "@agent-native/actions/react";
import type { AppActions } from "../.generated/actions";

export const { useActionQuery, useActionMutation } =
  createActionHooks<AppActions>();
\`\`\`

- **React / Next.js:** \`createActionHooks\` from \`@agent-native/actions/react\`. The hooks run on TanStack Query: install \`@tanstack/react-query\` and wrap the app in a \`QueryClientProvider\`, or the page throws "No QueryClient set". In Next.js, start the hooks module with \`"use client"\`.
- **SolidJS:** \`createSolidActionHooks\` from \`@agent-native/actions/solid\` (Solid 1.9; Solid 2 isn't supported yet).
- **Vue / Nuxt:** \`createVueActionHooks\` from \`@agent-native/actions/vue\`
- **Svelte 5 / SvelteKit:** \`createSvelteActionHooks\` from \`@agent-native/actions/svelte\`
- **Plain TypeScript:** \`createActionClient()\` from \`@agent-native/actions/client\`

Mutations automatically invalidate related queries so views stay fresh without manual query-key plumbing.

## Before Deploying

Until each action has an \`authorize\` check and the route has an MCP \`authenticate\` hook, every action and the MCP endpoint answer anyone who can reach the server, production builds included.

- Give every action \`authorize\`, and pass \`mcp: { authenticate }\` to the catch-all route's handler (\`createNextHandler\`, \`createSvelteKitHandler\`, \`createNitroHandler\`, or \`actions.createHandler\`).
- Delete \`actions/hello.ts\`, the sample \`init\` writes, or give it a check. It has none, and MCP clients list it as a tool.
- \`GET /api/agent-native/actions\` lists every action's name, description and flags without credentials.
- Input is validated before \`authorize\`, so a signed-out request with invalid input gets a 400, not a 403. Test auth with valid input.
- Check from outside: an action URL with no credentials should get a 403, and an MCP \`initialize\` POST to \`/api/agent-native/mcp\` a 401.

## Regenerating Types & Verifying via CLI

After adding or changing actions:

1. Regenerate \`.generated/actions.ts\` and \`.generated/action-types.d.ts\` if the dev server is not running (and always in Nuxt and plain Node):
   \`\`\`bash
   npx @agent-native/actions generate
   \`\`\`
2. Verify discovery and execution through the CLI:
   \`\`\`bash
   pnpm action --list
   pnpm action <action-name> --help
   pnpm action <action-name> '{"key":"value"}'
   \`\`\`
   With \`--remote … --token\`, run \`pnpm --silent action\`, spelled out: pnpm prints the command line, key included, and pnpm 12's \`-s\` doesn't stop it.
3. If \`pnpm action --list\` or \`npx @agent-native/actions generate\` exits 0 and prints nothing, the package manager's bin link is hiding the CLI. Don't read that as success: add \`scripts/actions-cli.mjs\` that calls \`runActionCli(process.argv.slice(2))\` from \`@agent-native/actions/cli\` and exits with its code, and set \`"action": "node scripts/actions-cli.mjs"\`.
`;

export interface InstallActionsSkillOptions {
  projectRoot: string;
  dryRun?: boolean;
  overwrite?: boolean;
}

export interface InstallActionsSkillResult {
  filePath: string;
  relativePath: string;
  status: "created" | "updated" | "skipped" | "would-create" | "would-update";
}

export function installActionsSkill(
  options: InstallActionsSkillOptions,
): InstallActionsSkillResult {
  const filePath = path.join(
    options.projectRoot,
    AGENT_NATIVE_ACTIONS_SKILL_RELATIVE_PATH,
  );
  const exists = fs.existsSync(filePath);

  if (exists && !options.overwrite) {
    return {
      filePath,
      relativePath: AGENT_NATIVE_ACTIONS_SKILL_RELATIVE_PATH,
      status: "skipped",
    };
  }

  if (options.dryRun) {
    return {
      filePath,
      relativePath: AGENT_NATIVE_ACTIONS_SKILL_RELATIVE_PATH,
      status: exists ? "would-update" : "would-create",
    };
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, AGENT_NATIVE_ACTIONS_SKILL_MD, "utf8");
  return {
    filePath,
    relativePath: AGENT_NATIVE_ACTIONS_SKILL_RELATIVE_PATH,
    status: exists ? "updated" : "created",
  };
}
