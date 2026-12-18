export const multipartStagingMigration = `
CREATE TABLE IF NOT EXISTS multipart_staging_parts (
  staging_key TEXT NOT NULL,
  upload_id TEXT NOT NULL,
  byte_offset BIGINT NOT NULL,
  byte_length INTEGER NOT NULL,
  object_key TEXT NOT NULL,
  target_key TEXT NOT NULL,
  storage_fingerprint TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  probed_at TEXT,
  cleanup_id TEXT,
  PRIMARY KEY (staging_key, upload_id, byte_offset, byte_length)
);
CREATE INDEX IF NOT EXISTS multipart_staging_parts_sweep_idx
  ON multipart_staging_parts (storage_fingerprint, updated_at);
`;
