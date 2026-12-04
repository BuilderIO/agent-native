import type { ContentDatabaseSource } from "@shared/api";
import { createContext, useContext } from "react";

import {
  isContentDatabaseUnavailable,
  useContentDatabase,
} from "@/hooks/use-content-database";

import { databaseAttachedSources } from "./row-access";

export interface DatabaseRowSources {
  databaseDocumentId: string;
  sources: ContentDatabaseSource[];
  systemRole: string | null | undefined;
}

export const DatabaseRowSourcesContext =
  createContext<DatabaseRowSources | null>(null);

export function useDatabaseRowSources(
  databaseDocumentId: string,
): DatabaseRowSources | undefined {
  const provided = useContext(DatabaseRowSourcesContext);
  const fromView =
    provided?.databaseDocumentId === databaseDocumentId ? provided : null;
  const read = useContentDatabase(fromView ? null : databaseDocumentId);
  if (fromView) return fromView;
  const data = isContentDatabaseUnavailable(read.data) ? undefined : read.data;
  if (!data) return undefined;
  return {
    databaseDocumentId,
    sources: databaseAttachedSources(data.sources, data.source ?? null),
    systemRole: data.database.systemRole,
  };
}
