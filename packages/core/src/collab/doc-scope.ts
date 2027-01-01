import { getAppConfig } from "../app-config/index.js";
import { DEFAULT_DB_SCHEMA } from "../db/schema-name.js";

export function scopeCollabDocId(
  docId: string,
  schema: string = getAppConfig().database.schema,
): string {
  if (schema === DEFAULT_DB_SCHEMA) return docId;
  const prefix = `${schema}:`;
  return docId.startsWith(prefix) ? docId : `${prefix}${docId}`;
}
