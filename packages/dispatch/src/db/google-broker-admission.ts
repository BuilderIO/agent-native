import { createHash, randomBytes } from "node:crypto";

import type { DbExec } from "@agent-native/core/db";

export const googleBrokerServices = ["gmail", "calendar", "drive"] as const;
export type GoogleBrokerService = (typeof googleBrokerServices)[number];

export interface GoogleBrokerGrantOwner {
  userId: string;
  accountId: string;
  appId: string;
  service: GoogleBrokerService;
}

function digest(handle: string): string {
  return createHash("sha256").update(handle).digest("hex");
}

export function createGoogleBrokerAdmission(getDb: () => DbExec) {
  return {
    async issue(
      owner: GoogleBrokerGrantOwner,
      protect: (handle: string) => string,
    ): Promise<boolean> {
      const handle = randomBytes(32).toString("hex");
      const { rows } = await getDb().execute({
        sql: `INSERT INTO dispatch_google_broker_grants
          (handle_hash, owner_user_id, google_account_id, app_id, service, encrypted_handle)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT (owner_user_id, app_id, service)
            WHERE revoked_at IS NULL AND encrypted_handle IS NOT NULL
          DO NOTHING
          RETURNING handle_hash`,
        args: [
          digest(handle),
          owner.userId,
          owner.accountId,
          owner.appId,
          owner.service,
          protect(handle),
        ],
      });
      return rows.length > 0;
    },

    async claim(userId: string, appId: string, service: GoogleBrokerService) {
      const { rows } = await getDb().execute({
        sql: `SELECT encrypted_handle FROM dispatch_google_broker_grants
          WHERE owner_user_id = ? AND app_id = ? AND service = ?
            AND revoked_at IS NULL AND encrypted_handle IS NOT NULL LIMIT 1`,
        args: [userId, appId, service],
      });
      return rows[0]?.encrypted_handle;
    },

    async list(userId: string) {
      const { rows } = await getDb().execute({
        sql: `SELECT handle_hash AS id, google_account_id, app_id, service, created_at
          FROM dispatch_google_broker_grants
          WHERE owner_user_id = ? AND revoked_at IS NULL
          ORDER BY created_at DESC, handle_hash
          LIMIT 100`,
        args: [userId],
      });
      return rows;
    },

    async revoke(userId: string, id: string): Promise<boolean> {
      const { rows } = await getDb().execute({
        sql: `UPDATE dispatch_google_broker_grants
          SET revoked_at = statement_timestamp()
          WHERE owner_user_id = ? AND handle_hash = ? AND revoked_at IS NULL
          RETURNING handle_hash`,
        args: [userId, id],
      });
      return rows.length > 0;
    },

    async withActiveGrant<T>(
      handle: string,
      userId: string,
      run: () => Promise<T>,
    ): Promise<T | null> {
      const db = getDb();
      if (!db.transaction)
        throw new Error("Google broker requires database transactions");
      // A revoke that wins during credential resolution must prevent the fetch.
      // Once the fetch starts, hold the same row lock until it completes.
      return db.transaction(async (tx) => {
        const { rows } = await tx.execute({
          sql: `SELECT handle_hash FROM dispatch_google_broker_grants
            WHERE handle_hash = ? AND owner_user_id = ? AND revoked_at IS NULL
            FOR SHARE`,
          args: [digest(handle), userId],
        });
        return rows.length ? run() : null;
      });
    },

    async admit(input: {
      handle: string;
      verifiedAppId: string;
      verifiedUserId: string;
      service: GoogleBrokerService;
      operation: string;
    }) {
      if (!/^[a-f0-9]{64}$/.test(input.handle)) {
        return { status: "denied" } as const;
      }
      const { rows } = await getDb().execute({
        sql: `WITH candidate AS MATERIALIZED (
          SELECT owner_user_id, google_account_id, app_id, service
          FROM dispatch_google_broker_grants
          WHERE handle_hash = ? AND app_id = ? AND service = ?
            AND owner_user_id = ? AND revoked_at IS NULL
          FOR SHARE
        ), admitted AS (
          INSERT INTO dispatch_google_broker_rate (owner_user_id, app_id, bucket, request_count)
          SELECT owner_user_id, app_id, date_trunc('minute', statement_timestamp()), 1 FROM candidate
          ON CONFLICT (owner_user_id, app_id) DO UPDATE
          SET bucket = EXCLUDED.bucket,
              request_count = CASE WHEN dispatch_google_broker_rate.bucket = EXCLUDED.bucket
                THEN dispatch_google_broker_rate.request_count + 1 ELSE 1 END
          WHERE dispatch_google_broker_rate.bucket < EXCLUDED.bucket
             OR (dispatch_google_broker_rate.bucket = EXCLUDED.bucket
                 AND dispatch_google_broker_rate.request_count < 60)
          RETURNING owner_user_id, app_id
        ), audited AS (
          INSERT INTO dispatch_google_broker_audit (owner_user_id, app_id, service, operation)
          SELECT candidate.owner_user_id, candidate.app_id, candidate.service, ?
          FROM candidate INNER JOIN admitted USING (owner_user_id, app_id)
          LIMIT 1
          RETURNING id
        )
        SELECT owner_user_id, google_account_id, EXISTS (SELECT 1 FROM audited) AS authorized
        FROM candidate LIMIT 1`,
        args: [
          digest(input.handle),
          input.verifiedAppId,
          input.service,
          input.verifiedUserId,
          input.operation,
        ],
      });
      if (rows.length === 0) return { status: "denied" } as const;
      const grant = rows[0];
      if (grant.authorized === false)
        return { status: "rate_limited" } as const;
      if (
        grant.authorized !== true ||
        typeof grant.owner_user_id !== "string" ||
        typeof grant.google_account_id !== "string"
      )
        throw new Error("Invalid Google broker admission result");
      return {
        status: "admitted",
        userId: grant.owner_user_id,
        accountId: grant.google_account_id,
      } as const;
    },
  };
}
