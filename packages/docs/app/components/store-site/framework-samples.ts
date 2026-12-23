// Code shown on the Framework page. The HTTP, MCP and CLI replies came from a
// real orders app; the A2A call follows the docs and wasn't run. After a change,
// run framework-samples.test.ts with `-u` to color it again.
// i18n-raw-literal-disable-file -- code samples stay in English
export const frameworkSamples = {
  action: {
    lang: "ts",
    code: `import { defineAction } from "@agent-native/core/action";
import { z } from "zod";
import { refundOrder } from "../server/orders.js";

export default defineAction({
  description: "Refund an order",
  schema: z.object({ id: z.string(), amount: z.number() }),
  access: { resource: { type: "order", idFrom: "id", level: "editor" } },
  needsApproval: ({ amount }) => amount > 100,
  run: ({ id, amount }) => refundOrder(id, amount),
});`,
  },
  ui: {
    lang: "tsx",
    code: `const refund = useActionMutation("refund-order");

<Button onClick={() => refund.mutate({ id, amount })}>
  Refund \${amount}
</Button>`,
  },
  http: {
    lang: "bash",
    code: `curl https://orders.example.com/_agent-native/actions/refund-order \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{ "id": "1048", "amount": 95 }'`,
  },
  httpReply: {
    lang: "json",
    code: `{ "id": "1048", "customer": "Priya Shah", "total": 95, "refunded": 95 }`,
  },
  mcp: {
    lang: "bash",
    code: `npx @agent-native/core@latest connect https://orders.example.com`,
  },
  mcpCall: {
    lang: "json",
    code: `{ "name": "refund-order", "arguments": { "id": "1047", "amount": 180 } }`,
  },
  mcpReply: {
    lang: "text",
    code: `refund-order needs the user's approval before it runs, and this client cannot show an approval prompt. Ask the user to review it here: https://orders.example.com/_agent-native/mcp/approvals/…`,
  },
  a2a: {
    lang: "ts",
    code: `import { callAgent } from "@agent-native/core/a2a";

const reply = await callAgent(
  "https://orders.example.com",
  "Refund Priya's camp stove, order 1048",
  { apiKey: ${
    "process.env.ORDERS_KEY" // guard:allow-env-credential — text shown on the page, never read
  } },
);`,
  },
  cli: {
    lang: "bash",
    code: `pnpm action refund-order '{ "id": "1048", "amount": 95 }'`,
  },
  cliReply: {
    lang: "js",
    code: `{ id: '1048', customer: 'Priya Shah', total: 95, refunded: 95 }`,
  },
  existing: {
    lang: "bash",
    code: `pnpm add @agent-native/actions @tanstack/react-query zod`,
  },
} as const;

export type FrameworkSample = keyof typeof frameworkSamples;
