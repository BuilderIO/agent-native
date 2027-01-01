#!/usr/bin/env node
/**
 * Detects duplicate PostgreSQL table names declared in `public` across
 * `templates/*\/server/db/schema.ts` and `templates/*\/drizzle/schema.ts`.
 *
 * Only currently shared tables are allowlisted below. New collisions must use
 * a dedicated app schema (`defineAppSchema("app_<slug>")`) or distinct table
 * names.
 */
import fs from "node:fs";
import path from "node:path";

const REPO_ROOT = process.cwd();
const TEMPLATES_DIR = path.join(REPO_ROOT, "templates");

// Existing tables intentionally matching identically between design and slides.
const ALLOWLISTED_COLLISIONS = new Map([
  ["design_systems", new Set(["design", "slides"])],
  ["design_system_shares", new Set(["design", "slides"])],
]);

const TABLE_DECL_RE =
  /^\s*export\s+const\s+[A-Za-z_$][\w$]*\s*=\s*(?:table|pgTable)\s*\(\s*["']([^"']+)["']/gm;
const SHARES_DECL_RE =
  /^\s*export\s+const\s+[A-Za-z_$][\w$]*\s*=\s*createSharesTable\s*\(\s*["']([^"']+)["']/gm;

function callArgsSlice(contents, openParenIndex) {
  let depth = 0;
  for (let i = openParenIndex; i < contents.length; i++) {
    if (contents[i] === "(") depth++;
    else if (contents[i] === ")") {
      depth--;
      if (depth === 0) return contents.slice(openParenIndex + 1, i);
    }
  }
  return contents.slice(openParenIndex + 1);
}

function scanTemplateTables() {
  const ownersByTable = new Map();
  if (!fs.existsSync(TEMPLATES_DIR)) return ownersByTable;
  const entries = fs
    .readdirSync(TEMPLATES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    for (const rel of ["server/db/schema.ts", "drizzle/schema.ts"]) {
      const schemaPath = path.join(TEMPLATES_DIR, entry.name, rel);
      if (!fs.existsSync(schemaPath)) continue;
      const contents = fs.readFileSync(schemaPath, "utf8");
      for (const re of [TABLE_DECL_RE, SHARES_DECL_RE]) {
        re.lastIndex = 0;
        let match;
        while ((match = re.exec(contents)) !== null) {
          const table = match[1];
          if (!table) continue;
          if (re === SHARES_DECL_RE) {
            const openParen = contents.indexOf("(", match.index);
            if (
              openParen >= 0 &&
              /\bschema\s*:/.test(callArgsSlice(contents, openParen))
            ) {
              continue;
            }
          }
          const owners = ownersByTable.get(table) ?? new Set();
          owners.add(entry.name);
          ownersByTable.set(table, owners);
        }
      }
    }
  }
  return ownersByTable;
}

const ownersByTable = scanTemplateTables();
const collisions = [];
for (const [table, owners] of [...ownersByTable.entries()].sort((a, b) =>
  a[0].localeCompare(b[0]),
)) {
  if (owners.size < 2) continue;
  const allowed = ALLOWLISTED_COLLISIONS.get(table);
  if (
    allowed &&
    owners.size === allowed.size &&
    [...owners].every((owner) => allowed.has(owner))
  ) {
    continue;
  }
  collisions.push({ table, owners: [...owners].sort() });
}

if (collisions.length > 0) {
  console.error(
    "guard:template-table-collisions: found duplicate public table name(s) across templates:",
  );
  for (const c of collisions) {
    console.error(`  ${c.table}: ${c.owners.join(", ")}`);
  }
  process.exit(1);
}

console.log(
  `guard:template-table-collisions: clean (${ALLOWLISTED_COLLISIONS.size} allowlisted shared table(s))`,
);
