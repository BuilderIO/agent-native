import fs from "node:fs";
import path from "node:path";

import {
  assertValidAppDbSchemaName,
  isDedicatedAppDbSchema,
} from "../db/schema-name.js";
import { readFileSafe, relPosix } from "./scan-utils.js";
import type { GuardFinding, GuardResult, GuardScanOptions } from "./types.js";

const SCHEMA_FILES = ["server/db/schema.ts", "drizzle/schema.ts"] as const;
const DEFINE_APP_SCHEMA_RE =
  /\b(?:defineAppSchema|pgSchema)\s*\(\s*["']([^"']+)["']/;
const CONFIG_SCHEMA_RE =
  /\bdatabase\s*:\s*\{[\s\S]*?\bschema\s*:\s*["']([^"']+)["']/;
const TABLE_DEF_RE =
  /\b(?:(?:[A-Za-z_$][\w$]*\.)?table|[A-Za-z_$][\w$]*Table)\s*\(\s*["']([^"']+)["']\s*,\s*\{/;
const RUN_MIGRATIONS_RE = /\brunMigrations\s*\(/;

export interface DetectedAppDatabaseSchema {
  schema: string | null;
  schemaFile: string | null;
  configSchema: string | null;
  configFile: string | null;
  hasAppTables: boolean;
  findings: GuardFinding[];
}

function lineNumberOf(contents: string, index: number): number {
  return contents.slice(0, Math.max(0, index)).split("\n").length;
}

function listServerPluginFiles(root: string): string[] {
  const dir = path.join(root, "server", "plugins");
  if (!fs.existsSync(dir)) return [];
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter(
        (entry) => entry.isFile() && /\.(?:ts|tsx|mts|cts)$/.test(entry.name),
      )
      .map((entry) => path.join(dir, entry.name))
      .sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

function validateDeclaredSchema(
  schema: string,
  file: string,
  line: number,
  source: string,
): GuardFinding | null {
  try {
    assertValidAppDbSchemaName(schema);
    return null;
  } catch (error) {
    return {
      file,
      line,
      message: `Invalid database schema "${schema}" in ${source}: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export function detectAppDatabaseSchema(
  root: string,
): DetectedAppDatabaseSchema {
  const findings: GuardFinding[] = [];
  let schema: string | null = null;
  let schemaFile: string | null = null;
  let configSchema: string | null = null;
  let configFile: string | null = null;
  let hasAppTables = false;

  for (const rel of SCHEMA_FILES) {
    const full = path.join(root, rel);
    const contents = readFileSafe(full);
    if (contents === null) continue;
    schemaFile ??= rel;
    if (TABLE_DEF_RE.test(contents)) {
      hasAppTables = true;
    }
    const match = DEFINE_APP_SCHEMA_RE.exec(contents);
    const declaredSchema = match?.[1];
    if (match && declaredSchema && schema === null) {
      schema = declaredSchema;
      schemaFile = rel;
      const finding = validateDeclaredSchema(
        declaredSchema,
        rel,
        lineNumberOf(contents, match.index),
        "schema declaration",
      );
      if (finding) findings.push(finding);
    }
  }

  for (const full of listServerPluginFiles(root)) {
    const contents = readFileSafe(full);
    if (contents === null) continue;
    const rel = relPosix(root, full);
    if (path.basename(full) === "db.ts" && RUN_MIGRATIONS_RE.test(contents)) {
      hasAppTables = true;
    }
    if (!contents.includes("defineAppConfig")) continue;
    const match = CONFIG_SCHEMA_RE.exec(contents);
    const configuredSchema = match?.[1];
    if (match && configuredSchema && configSchema === null) {
      configSchema = configuredSchema;
      configFile = rel;
      const finding = validateDeclaredSchema(
        configuredSchema,
        rel,
        lineNumberOf(contents, match.index),
        "defineAppConfig({ database: { schema } })",
      );
      if (finding) findings.push(finding);
    }
  }

  if (
    schema !== null &&
    configSchema !== null &&
    schema !== configSchema &&
    findings.length === 0
  ) {
    findings.push({
      file: configFile ?? "server/plugins/config.ts",
      line: 1,
      message: `Configured database.schema "${configSchema}" does not match schema declaration "${schema}" in ${schemaFile ?? "server/db/schema.ts"}. Pass appSchema.schemaName to defineAppConfig({ database: { schema } }).`,
    });
  }

  return {
    schema: schema ?? configSchema,
    schemaFile,
    configSchema,
    configFile,
    hasAppTables,
    findings,
  };
}

export function scanDatabaseSchema(
  options: GuardScanOptions,
): GuardResult & { warnings: GuardFinding[] } {
  const detected = detectAppDatabaseSchema(options.root);
  const warnings: GuardFinding[] = [];
  if (
    detected.hasAppTables &&
    (detected.schema === null || !isDedicatedAppDbSchema(detected.schema)) &&
    detected.findings.length === 0
  ) {
    warnings.push({
      file: detected.schemaFile ?? "server/db/schema.ts",
      line: 1,
      message:
        'App defines tables without a dedicated PostgreSQL schema (resolves to "public"). Declare `export const appSchema = defineAppSchema("app_<slug>")` and migrate existing tables with `agent-native db-move-schema`.',
    });
  }
  return {
    name: "database-schema",
    findings: detected.findings,
    warnings,
  };
}

export function scanWorkspaceDatabaseSchemas(
  workspaceRoot: string,
  appRoots: string[],
): GuardFinding[] {
  const ownersBySchema = new Map<string, string[]>();
  for (const appRoot of appRoots) {
    const detected = detectAppDatabaseSchema(appRoot);
    if (!detected.schema || !isDedicatedAppDbSchema(detected.schema)) continue;
    const rel = relPosix(workspaceRoot, appRoot);
    const owners = ownersBySchema.get(detected.schema) ?? [];
    owners.push(rel);
    ownersBySchema.set(detected.schema, owners);
  }
  const findings: GuardFinding[] = [];
  for (const [schema, owners] of ownersBySchema) {
    if (owners.length < 2) continue;
    for (const owner of owners) {
      const others = owners.filter((entry) => entry !== owner);
      findings.push({
        file: `${owner}/server/db/schema.ts`,
        line: 1,
        message: `Duplicate PostgreSQL schema "${schema}" also claimed by ${others.join(", ")}. Every workspace app must use its own unique schema name.`,
      });
    }
  }
  return findings;
}
