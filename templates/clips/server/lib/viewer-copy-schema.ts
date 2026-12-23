export const viewerCopyMigration = {
  version: 121,
  name: "clips-viewer-copies",
  sql: `CREATE TABLE IF NOT EXISTS clips_viewer_copies (
        recording_id TEXT NOT NULL REFERENCES recordings(id) ON DELETE CASCADE, generation TEXT NOT NULL, revision TEXT NOT NULL,
        state TEXT NOT NULL, attempt TEXT NOT NULL, started_at BIGINT NOT NULL, tries INTEGER NOT NULL DEFAULT 1,
        video_url TEXT, poster_url TEXT, animation_url TEXT, storage_mode TEXT,
        PRIMARY KEY (recording_id, revision)
      )`,
};
