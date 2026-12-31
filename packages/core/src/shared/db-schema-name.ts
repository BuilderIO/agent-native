export const DEFAULT_DB_SCHEMA = "public";

export const RESERVED_APP_DB_SCHEMAS: ReadonlySet<string> = new Set([
  "public",
  "drizzle",
  "main",
  "information_schema",
]);

const MAX_POSTGRES_IDENTIFIER_BYTES = 63;
const DB_SCHEMA_IDENTIFIER_RE = /^[a-z][a-z0-9_]{0,62}$/;
const PLAIN_TABLE_IDENTIFIER_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/;
const textEncoder = new TextEncoder();

function utf8ByteLength(value: string): number {
  return textEncoder.encode(value).byteLength;
}

export function isValidDbSchemaName(name: string): boolean {
  if (!DB_SCHEMA_IDENTIFIER_RE.test(name)) return false;
  if (utf8ByteLength(name) > MAX_POSTGRES_IDENTIFIER_BYTES) return false;
  if (name.startsWith("pg_")) return false;
  if (name !== DEFAULT_DB_SCHEMA && RESERVED_APP_DB_SCHEMAS.has(name)) {
    return false;
  }
  return true;
}

export function isValidAppDbSchemaName(name: string): boolean {
  return name !== DEFAULT_DB_SCHEMA && isValidDbSchemaName(name);
}

export function assertValidDbSchemaName(name: string): string {
  const trimmed = name.trim();
  if (!isValidDbSchemaName(trimmed)) {
    throw new Error(
      `Invalid PostgreSQL schema name "${name}". Expected a lowercase identifier matching /^[a-z][a-z0-9_]{0,62}$/ (max 63 bytes) and not a reserved schema (pg_*, information_schema, drizzle, main).`,
    );
  }
  return trimmed;
}

export function assertValidAppDbSchemaName(name: string): string {
  const trimmed = name.trim();
  if (!isValidAppDbSchemaName(trimmed)) {
    throw new Error(
      `Invalid app PostgreSQL schema name "${name}". Expected a lowercase identifier matching /^[a-z][a-z0-9_]{0,62}$/ (max 63 bytes) and not a reserved schema (public, pg_*, information_schema, drizzle, main).`,
    );
  }
  return trimmed;
}

export function isDedicatedAppDbSchema(name: string): boolean {
  return name !== DEFAULT_DB_SCHEMA;
}

export function quoteQualifiedTable(schema: string, table: string): string {
  const validSchema = assertValidDbSchemaName(schema);
  if (
    !PLAIN_TABLE_IDENTIFIER_RE.test(table) ||
    utf8ByteLength(table) > MAX_POSTGRES_IDENTIFIER_BYTES
  ) {
    throw new Error(
      `Invalid PostgreSQL table name "${table}". Expected a plain identifier matching /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/ (max 63 bytes).`,
    );
  }
  // raw-sql-ok: both validSchema and table are validated identifier tokens above
  return `"${validSchema}"."${table}"`;
}

function fnv1aHex(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

export function defaultAppDbSchemaName(slug: string): string {
  let normalized = slug
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (normalized.startsWith("app_")) {
    normalized = normalized.slice("app_".length);
  }
  if (!normalized || !/[a-z0-9]/.test(normalized)) {
    throw new Error(
      `Cannot derive a valid app PostgreSQL schema name from "${slug}".`,
    );
  }
  const raw = `app_${normalized}`;
  if (raw.length <= MAX_POSTGRES_IDENTIFIER_BYTES) {
    return assertValidAppDbSchemaName(raw.replace(/_+$/g, ""));
  }
  const suffix = `_${fnv1aHex(normalized)}`;
  const prefix = raw
    .slice(0, MAX_POSTGRES_IDENTIFIER_BYTES - suffix.length)
    .replace(/_+$/g, "");
  return assertValidAppDbSchemaName(`${prefix}${suffix}`);
}
