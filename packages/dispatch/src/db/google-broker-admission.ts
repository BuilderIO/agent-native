import { createHash, randomBytes } from "node:crypto";

export const googleBrokerServices = ["gmail", "calendar", "drive"] as const;
export type GoogleBrokerService = (typeof googleBrokerServices)[number];

export interface GoogleBrokerGrantOwner {
  userId: string;
  accountId: string;
  appId: string;
  service: GoogleBrokerService;
}

type Execute = (query: {
  sql: string;
  args: string[];
}) => Promise<{ rows: Record<string, unknown>[] }>;

export const googleBrokerAdmissionSchema = [
  `CREATE TABLE IF NOT EXISTS dispatch_google_broker_grants (
    handle_hash text PRIMARY KEY,
    owner_user_id text NOT NULL,
    google_account_id text NOT NULL,
    app_id text NOT NULL,
    service text NOT NULL CHECK (service IN ('gmail', 'calendar', 'drive')),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    revoked_at timestamptz
  )`,
  `CREATE TABLE IF NOT EXISTS dispatch_google_broker_rate (
    owner_user_id text NOT NULL,
    app_id text NOT NULL,
    bucket timestamptz NOT NULL,
    request_count integer NOT NULL,
    PRIMARY KEY (owner_user_id, app_id)
  )`,
  `CREATE TABLE IF NOT EXISTS dispatch_google_broker_audit (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_user_id text NOT NULL,
    app_id text NOT NULL,
    service text NOT NULL,
    operation text NOT NULL,
    attempted_at timestamptz NOT NULL DEFAULT statement_timestamp()
  )`,
  `CREATE INDEX IF NOT EXISTS dispatch_google_broker_grants_owner_idx
    ON dispatch_google_broker_grants (owner_user_id, created_at DESC)`,
] as const;

function digest(handle: string): string {
  return createHash("sha256").update(handle).digest("hex");
}

export function createGoogleBrokerAdmission(execute: Execute) {
  return {
    async issue(owner: GoogleBrokerGrantOwner): Promise<string> {
      const handle = randomBytes(32).toString("hex");
      await execute({
        sql: `INSERT INTO dispatch_google_broker_grants
          (handle_hash, owner_user_id, google_account_id, app_id, service)
          VALUES (?, ?, ?, ?, ?)`,
        args: [
          digest(handle),
          owner.userId,
          owner.accountId,
          owner.appId,
          owner.service,
        ],
      });
      return handle;
    },

    async list(userId: string) {
      const { rows } = await execute({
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
      const { rows } = await execute({
        sql: `UPDATE dispatch_google_broker_grants
          SET revoked_at = statement_timestamp()
          WHERE owner_user_id = ? AND handle_hash = ? AND revoked_at IS NULL
          RETURNING handle_hash`,
        args: [userId, id],
      });
      return rows.length > 0;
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
      const { rows } = await execute({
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
          RETURNING id
        )
        SELECT owner_user_id, google_account_id, EXISTS (SELECT 1 FROM audited) AS authorized
        FROM candidate`,
        args: [
          digest(input.handle),
          input.verifiedAppId,
          input.service,
          input.verifiedUserId,
          input.operation,
        ],
      });
      const grant = rows[0];
      if (!grant) return { status: "denied" } as const;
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
