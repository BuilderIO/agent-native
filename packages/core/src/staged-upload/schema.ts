import {
  bigint,
  index,
  integer,
  table,
  text,
  uniqueIndex,
} from "../db/schema.js";

export const stagedUploads = table(
  "staged_uploads",
  {
    id: text("id").primaryKey(),
    ownerEmail: text("owner_email").notNull(),
    purpose: text("purpose").notNull(),
    sha256: text("sha256").notNull(),
    mimeType: text("mime_type").notNull(),
    byteLength: bigint("byte_length", { mode: "number" }).notNull(),
    chunkBytes: bigint("chunk_bytes", { mode: "number" }).notNull(),
    chunkCount: integer("chunk_count").notNull(),
    status: text("status").notNull(),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
  },
  (table) => [
    index("staged_uploads_owner_sha256_idx").on(table.ownerEmail, table.sha256),
    index("staged_uploads_expires_at_idx").on(table.expiresAt),
  ],
);

export const stagedUploadChunks = table(
  "staged_upload_chunks",
  {
    id: text("id").primaryKey(),
    uploadId: text("upload_id").notNull(),
    chunkIndex: integer("chunk_index").notNull(),
    byteLength: bigint("byte_length", { mode: "number" }).notNull(),
    blobHandleJson: text("blob_handle_json").notNull(),
    expiresAt: bigint("expires_at", { mode: "number" }).notNull(),
  },
  (table) => [
    uniqueIndex("staged_upload_chunks_upload_index_idx").on(
      table.uploadId,
      table.chunkIndex,
    ),
    index("staged_upload_chunks_expires_at_idx").on(table.expiresAt),
  ],
);
