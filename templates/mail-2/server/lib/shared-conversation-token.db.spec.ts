import { getDbExec, runMigrations } from "@agent-native/core/db";
import { describe, expect, it } from "vitest";

import { MAIL2_GMAIL_SYNC_MIGRATIONS } from "../db/migrations.js";
import {
  hashShareToken,
  openShareToken,
  sealLegacyShareTokens,
} from "./shared-conversation-token.js";

const LEGACY_TOKEN = "A".repeat(32);

describe("legacy shared conversation tokens", () => {
  it("hashes, seals and clears a plaintext token and keeps its link resolvable", async () => {
    await runMigrations([...MAIL2_GMAIL_SYNC_MIGRATIONS], {
      table: "mail2_migrations_token_spec",
    })(undefined);
    const exec = getDbExec();
    await exec.execute({
      sql: `INSERT INTO mail2_shared_conversations (id, token, owner_email, account_email, kind, thread_id, target_id, snapshot, created_at) VALUES (?, ?, 'o@example.com', 'a@example.com', 'thread', 't', 'x', '{}'::jsonb, 1)`,
      args: ["legacy-row", LEGACY_TOKEN],
    });

    expect(await sealLegacyShareTokens(exec)).toBe(1);

    const { rows } = await exec.execute({
      sql: `SELECT token, token_hash, encrypted_token FROM mail2_shared_conversations WHERE id = ?`,
      args: ["legacy-row"],
    });
    expect(rows[0]?.token).toBeNull();
    expect(rows[0]?.token_hash).toBe(hashShareToken(LEGACY_TOKEN));
    expect(openShareToken(String(rows[0]?.encrypted_token))).toBe(LEGACY_TOKEN);
    expect(await sealLegacyShareTokens(exec)).toBe(0);
  });
});
