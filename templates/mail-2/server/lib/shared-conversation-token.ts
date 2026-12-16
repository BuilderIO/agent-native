import { createHash, randomBytes } from "node:crypto";

import type { DbExec } from "@agent-native/core/db";
import {
  decryptSecretValue,
  encryptSecretValue,
} from "@agent-native/core/secrets/crypto";

export function newShareToken(): string {
  // 24 random bytes encode to exactly 32 base64url characters.
  return randomBytes(24).toString("base64url");
}

/** The lookup key: a link resolves by hash, so the database never needs the token. */
export function hashShareToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** What a share row stores for a token: a lookup hash and a sealed copy the owner can copy again. */
export function sealShareToken(token: string): {
  tokenHash: string;
  encryptedToken: string;
} {
  return {
    tokenHash: hashShareToken(token),
    encryptedToken: encryptSecretValue(token),
  };
}

export function openShareToken(encryptedToken: string): string {
  return decryptSecretValue(encryptedToken);
}

/**
 * Rows written before tokens were sealed hold the plaintext in the legacy
 * `token` column. Seal each one and clear the column; the link keeps working
 * because its hash is computed from the same token.
 */
export async function sealLegacyShareTokens(exec: DbExec): Promise<number> {
  let sealed = 0;
  let batch = 0;
  do {
    const { rows } = await exec.execute({
      sql: `SELECT id, token FROM mail2_shared_conversations WHERE token IS NOT NULL LIMIT 200`,
    });
    for (const row of rows) {
      const { tokenHash, encryptedToken } = sealShareToken(String(row.token));
      await exec.execute({
        sql: `UPDATE mail2_shared_conversations SET token_hash = ?, encrypted_token = ?, token = NULL WHERE id = ? AND token IS NOT NULL`,
        args: [tokenHash, encryptedToken, row.id],
      });
      sealed += 1;
    }
    batch = rows.length;
  } while (batch === 200);
  return sealed;
}
