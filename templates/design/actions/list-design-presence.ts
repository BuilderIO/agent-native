import { defineAction } from "@agent-native/core/action";
import { loadAwarenessRows } from "@agent-native/core/collab";
import { accessFilter } from "@agent-native/core/sharing";
import { and, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";

const MAX_DESIGNS = 24;
const MAX_FILES = 200;
const AGENT_EMAIL = "agent@system";

const personSchema = z.object({
  email: z.string(),
  name: z.string().optional(),
  avatarUrl: z.string().optional(),
  color: z.string().optional(),
});

type ParsedPerson =
  | { status: "person"; person: z.infer<typeof personSchema> }
  | { status: "skipped" }
  | { status: "unreadable" };

function parsePerson(state: string): ParsedPerson {
  let parsed: { user?: Record<string, unknown> };
  try {
    parsed = JSON.parse(state) as { user?: Record<string, unknown> };
  } catch {
    return { status: "unreadable" };
  }
  const user = parsed.user;
  const email = typeof user?.email === "string" ? user.email : "";
  if (!email || email === AGENT_EMAIL) return { status: "skipped" };
  return {
    status: "person",
    person: {
      email,
      ...(typeof user?.name === "string" ? { name: user.name } : {}),
      ...(typeof user?.avatarUrl === "string"
        ? { avatarUrl: user.avatarUrl }
        : {}),
      ...(typeof user?.color === "string" ? { color: user.color } : {}),
    },
  };
}

export default defineAction({
  description:
    "List the people currently active in each of up to 24 designs the caller can open. " +
    "Reads live collaboration presence for every file of those designs; the agent is never listed.",
  schema: z.object({
    designIds: z.string().describe("Comma-separated design IDs, at most 24."),
  }),
  outputSchema: z.object({
    presence: z.record(z.string(), z.array(personSchema)),
    unreadableRows: z.number(),
  }),
  readOnly: true,
  mcpTool: false, // live presence only matters to the open editor
  http: { method: "GET" },
  run: async ({ designIds }) => {
    const requested = designIds
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
      .slice(0, MAX_DESIGNS);
    if (requested.length === 0) return { presence: {}, unreadableRows: 0 };
    const db = getDb();
    const accessible = await db
      .select({ id: schema.designs.id })
      .from(schema.designs)
      .where(
        and(
          accessFilter(schema.designs, schema.designShares),
          inArray(schema.designs.id, requested),
        ),
      );
    if (accessible.length === 0) return { presence: {}, unreadableRows: 0 };
    const files = await db
      .select({
        id: schema.designFiles.id,
        designId: schema.designFiles.designId,
      })
      .from(schema.designFiles)
      .where(
        inArray(
          schema.designFiles.designId,
          accessible.map((row) => row.id),
        ),
      )
      .limit(MAX_FILES);
    const rowsByFile = await Promise.all(
      files.map((file) => loadAwarenessRows(file.id)),
    );
    const byDesign = new Map<
      string,
      Map<string, z.infer<typeof personSchema>>
    >();
    let unreadableRows = 0;
    files.forEach((file, index) => {
      for (const row of rowsByFile[index] ?? []) {
        if (row.cleared) continue;
        const parsed = parsePerson(row.state);
        if (parsed.status === "unreadable") unreadableRows += 1;
        if (parsed.status !== "person") continue;
        const { person } = parsed;
        const people = byDesign.get(file.designId) ?? new Map();
        people.set(person.email.trim().toLowerCase(), person);
        byDesign.set(file.designId, people);
      }
    });
    return {
      presence: Object.fromEntries(
        [...byDesign].map(([designId, people]) => [
          designId,
          [...people.values()],
        ]),
      ),
      unreadableRows,
    };
  },
});
