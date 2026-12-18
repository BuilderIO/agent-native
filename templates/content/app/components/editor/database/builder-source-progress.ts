import type {
  ContentDatabaseSource,
  ContentDatabaseSourceWriteMode,
} from "@shared/api";

export function builderSourceRowFetchStatus(
  source: Pick<ContentDatabaseSource, "metadata">,
): "fetching" | "error" | null {
  if (source.metadata.sourceFetchState === "error") return "error";
  if (
    source.metadata.sourceFetchState === "fetching" ||
    source.metadata.lastReadPartial
  ) {
    return "fetching";
  }
  return null;
}

export function builderSourceContinuationKey(
  source: Pick<ContentDatabaseSource, "id" | "metadata">,
) {
  const offset =
    typeof source.metadata.lastReadNextOffset === "number"
      ? source.metadata.lastReadNextOffset
      : null;
  if (offset === null) return null;
  const readStartedAt = source.metadata.activeReadStartedAt;
  return readStartedAt
    ? `${source.id}:${readStartedAt}:${offset}`
    : `${source.id}:${offset}`;
}

export function builderSourceContinuationIsActive(
  source: Pick<ContentDatabaseSource, "metadata">,
) {
  const offset = source.metadata.lastReadNextOffset;
  return (
    source.metadata.sourceFetchState === "fetching" &&
    source.metadata.lastReadHasMore === true &&
    typeof offset === "number" &&
    offset > 0
  );
}

function builderSourceReadTotal(
  source: Pick<ContentDatabaseSource, "metadata">,
) {
  const collectionCount = source.metadata.lastReadCollectionCount;
  if (typeof collectionCount === "number" && collectionCount > 0) {
    return collectionCount;
  }
  return typeof source.metadata.lastReadLimit === "number"
    ? source.metadata.lastReadLimit
    : null;
}

export function builderSourceContinuationProgressPercent(
  source: Pick<ContentDatabaseSource, "metadata">,
) {
  const fetched = source.metadata.lastReadFetchedEntryCount;
  const total = builderSourceReadTotal(source);
  if (typeof fetched !== "number" || total === null || total <= 0) {
    return null;
  }
  const rawPercent = Math.max(0, Math.min(100, (fetched / total) * 100));
  return source.metadata.lastReadHasMore === true
    ? Math.min(95, rawPercent)
    : rawPercent;
}

export function builderSourceContinuationFetchedCountDetail(
  source: Pick<ContentDatabaseSource, "metadata">,
  fetchedCount: number | null,
  rowsComplete = false,
) {
  const knownFetchTotal =
    !rowsComplete && source.metadata.lastReadHasMore === true
      ? builderSourceReadTotal(source)
      : null;
  return fetchedCount !== null &&
    knownFetchTotal !== null &&
    knownFetchTotal > fetchedCount
    ? `${fetchedCount} of ${knownFetchTotal}`
    : fetchedCount;
}

export function builderSourceWriteMode(
  source: Pick<ContentDatabaseSource, "metadata" | "capabilities"> | null,
): ContentDatabaseSourceWriteMode {
  const legacyAllowedWriteModes = source?.metadata.allowedWriteModes ?? [];
  return (
    source?.metadata.writeMode ??
    (source?.capabilities.liveWritesEnabled === true
      ? legacyAllowedWriteModes.some((mode) => mode !== "autosave")
        ? "publish_updates"
        : "stage_only"
      : "read_only")
  );
}
