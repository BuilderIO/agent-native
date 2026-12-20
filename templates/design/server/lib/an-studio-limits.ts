import { fail } from "@agent-native/core/action";
import {
  defineAppConfigSection,
  getAnStudioKey,
  getBuilderBranchStatus,
  getBuilderCreditUsage,
} from "@agent-native/core/server";
import {
  getRequestContext,
  getRequestUserEmail,
  runWithRequestContext,
} from "@agent-native/core/server/request-context";
import { and, count, eq, like, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../db/index.js";
import { trackDesign } from "./design-tracking.js";

const AN_STUDIO_LIMIT_CODE = "an_studio_limit_reached";

export type AnStudioLimitKind = "daily" | "monthly" | "apps";

export const anStudioLimitsConfigSchema = z.object({
  dailyCreditsPerOwner: z
    .number()
    .min(0)
    .default(5000)
    .meta({
      env: ["DESIGN_AN_STUDIO_DAILY_CREDITS"],
      doc: "Credits an app owner can spend on AN Studio runs per UTC day, unless their Builder plan allows more.",
    }),
  appsPerOwner: z
    .number()
    .int()
    .min(0)
    .default(5)
    .meta({
      env: ["DESIGN_AN_STUDIO_APPS_PER_OWNER"],
      doc: "AN Studio apps one owner can have at a time.",
    }),
  monthlyCreditsPerOrg: z
    .number()
    .min(0)
    .optional()
    .meta({
      env: ["DESIGN_AN_STUDIO_MONTHLY_CREDITS_PER_ORG"],
      doc: "Optional cap on the credits one workspace can spend per UTC month. Unset means no cap.",
    }),
});

export const anStudioLimitsConfig = defineAppConfigSection(
  "designAnStudioLimits",
  anStudioLimitsConfigSchema,
);

declare module "@agent-native/core/server" {
  interface AppConfigSections {
    designAnStudioLimits: typeof anStudioLimitsConfigSchema;
  }
}

type Db = ReturnType<typeof getDb>;
export type LimitOwner = { email: string; orgId: string | null };

const dayOf = (now: Date) => now.toISOString().slice(0, 10);

function firstRow<T>(rows: T[]): T {
  const [row] = rows;
  if (!row) throw new Error("AN Studio limits: expected a row, got none");
  return row;
}

export type AnStudioLimit =
  | { kind: "daily" | "monthly"; resetsAt: string }
  | { kind: "apps"; count: number };

function trackLimitHit(owner: LimitOwner, kind: AnStudioLimitKind): void {
  trackDesign(
    "an_studio_limit_hit",
    { limit: kind },
    getRequestUserEmail() ? undefined : { userId: owner.email },
  );
}

// The chat client recognises the credit limits by these exact messages.
function limitMessage(limit: AnStudioLimit): string {
  if (limit.kind === "apps") {
    return `App limit reached: you can have ${limit.count} apps. Delete one to create another.`;
  }
  return limit.kind === "daily"
    ? `Daily credit limit reached. It resets at ${limit.resetsAt}.`
    : `This workspace's monthly credit limit is reached. It resets at ${limit.resetsAt}.`;
}

function limitReached(owner: LimitOwner, limit: AnStudioLimit): never {
  trackLimitHit(owner, limit.kind);
  const { kind, ...extra } = limit;
  fail(limitMessage(limit), {
    errorCode: AN_STUDIO_LIMIT_CODE,
    statusCode: 429,
    details: { kind, ...extra },
  });
}

// Chat runs carry the chatting user's login, not the owner's, so the owner's
// Studio key is scoped in here to match app runs.
async function planAllowsMore(
  owner: LimitOwner,
  spentToday: number,
): Promise<boolean> {
  try {
    const context = getRequestContext();
    const usage = context?.anStudio
      ? await getBuilderCreditUsage()
      : await runWithRequestContext(
          { ...context, anStudio: { owner, ...(await getAnStudioKey(owner)) } },
          getBuilderCreditUsage,
        );
    const quota = usage?.quota;
    if (!quota) return false;
    return quota.period === "daily"
      ? spentToday < quota.limit
      : quota.remaining > 0;
  } catch {
    // coercion-ok: a failed plan lookup falls back to the env cap by design
    return false;
  }
}

async function findCreditLimit(
  owner: LimitOwner,
  { db = getDb(), now = new Date() }: { db?: Db; now?: Date } = {},
): Promise<AnStudioLimit | null> {
  const limits = anStudioLimitsConfig.read();
  const orgId = owner.orgId ?? "";
  const day = dayOf(now);
  const month = day.slice(0, 7);

  // The monthly cap resets later, so when both are used up it is the one to report.
  if (limits.monthlyCreditsPerOrg !== undefined && owner.orgId) {
    const { spent } = firstRow(
      await db
        .select({
          spent: sql<number>`coalesce(sum(${schema.designCreditUsage.credits}), 0)`,
        })
        .from(schema.designCreditUsage)
        .where(
          and(
            eq(schema.designCreditUsage.orgId, orgId),
            like(schema.designCreditUsage.day, `${month}-%`),
          ),
        ),
    );
    if (Number(spent) >= limits.monthlyCreditsPerOrg) {
      const resetsAt = new Date(`${month}-01T00:00:00Z`);
      resetsAt.setUTCMonth(resetsAt.getUTCMonth() + 1);
      return { kind: "monthly", resetsAt: resetsAt.toISOString() };
    }
  }

  const { today } = firstRow(
    await db
      .select({
        today: sql<number>`coalesce(sum(${schema.designCreditUsage.credits}), 0)`,
      })
      .from(schema.designCreditUsage)
      .where(
        and(
          eq(schema.designCreditUsage.ownerEmail, owner.email),
          eq(schema.designCreditUsage.day, day),
        ),
      ),
  );
  if (
    Number(today) >= limits.dailyCreditsPerOwner &&
    !(await planAllowsMore(owner, Number(today)))
  ) {
    const resetsAt = new Date(`${day}T00:00:00Z`);
    resetsAt.setUTCDate(resetsAt.getUTCDate() + 1);
    return { kind: "daily", resetsAt: resetsAt.toISOString() };
  }

  return null;
}

export async function assertWithinCreditLimits(
  owner: LimitOwner,
  options: { db?: Db; now?: Date } = {},
): Promise<void> {
  const limit = await findCreditLimit(owner, options);
  if (limit) limitReached(owner, limit);
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function findAppSlotLimit(
  db: Db | Tx,
  owner: LimitOwner,
): Promise<AnStudioLimit | null> {
  const { appsPerOwner } = anStudioLimitsConfig.read();
  const { apps } = firstRow(
    await db
      .select({ apps: count() })
      .from(schema.anStudioApps)
      .where(eq(schema.anStudioApps.ownerEmail, owner.email)),
  );
  return apps >= appsPerOwner ? { kind: "apps", count: appsPerOwner } : null;
}

/** The limit that would stop this owner starting a new app, without reserving one. */
export async function findAppStartLimit(
  owner: LimitOwner,
  { db = getDb(), now = new Date() }: { db?: Db; now?: Date } = {},
): Promise<AnStudioLimit | null> {
  const limit =
    (await findCreditLimit(owner, { db, now })) ??
    (await findAppSlotLimit(db, owner));
  if (limit) trackLimitHit(owner, limit.kind);
  return limit;
}

export async function reserveAnStudioApp(
  designId: string,
  owner: LimitOwner,
  { db = getDb() }: { db?: Db } = {},
): Promise<void> {
  await assertWithinCreditLimits(owner, { db });
  await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`an-studio-apps:${owner.email}`}, 0::bigint))`,
    );
    const limit = await findAppSlotLimit(tx, owner);
    if (limit) limitReached(owner, limit);
    await tx
      .insert(schema.anStudioApps)
      .values({ designId, ownerEmail: owner.email })
      .onConflictDoNothing();
  });
}

export async function releaseAnStudioApp(
  designId: string,
  { db = getDb() }: { db?: Db } = {},
): Promise<void> {
  await db
    .delete(schema.anStudioApps)
    .where(eq(schema.anStudioApps.designId, designId));
}

export async function addChatCredits(
  owner: LimitOwner,
  credits: number,
  { db = getDb(), now = new Date() }: { db?: Db; now?: Date } = {},
): Promise<void> {
  if (credits <= 0) return;
  await db
    .insert(schema.designCreditUsage)
    .values({
      ownerEmail: owner.email,
      orgId: owner.orgId ?? "",
      day: dayOf(now),
      credits,
    })
    .onConflictDoUpdate({
      target: [
        schema.designCreditUsage.ownerEmail,
        schema.designCreditUsage.orgId,
        schema.designCreditUsage.day,
      ],
      set: { credits: sql`${schema.designCreditUsage.credits} + ${credits}` },
    });
}

export async function recordBranchCredits(
  args: {
    projectId: string;
    branchName: string;
    owner: LimitOwner;
  },
  { db = getDb(), now = new Date() }: { db?: Db; now?: Date } = {},
): Promise<void> {
  const { projectId, branchName, owner } = args;
  const status = await getBuilderBranchStatus({ projectId, branchName }).catch(
    () =>
      fail("Couldn't read this app's credit usage. Try again in a moment.", {
        errorCode: "credit_usage_unavailable",
        statusCode: 503,
      }),
  );
  if (status.creditsBilled === null) return;
  const billed = status.creditsBilled;

  await db
    .insert(schema.designCreditReadings)
    .values({ projectId, branchName, ownerEmail: owner.email })
    .onConflictDoNothing();
  const reading = firstRow(
    await db
      .select({ creditsRead: schema.designCreditReadings.creditsRead })
      .from(schema.designCreditReadings)
      .where(
        and(
          eq(schema.designCreditReadings.projectId, projectId),
          eq(schema.designCreditReadings.branchName, branchName),
        ),
      ),
  );
  if (billed <= reading.creditsRead) return;

  await db.execute(sql`
    WITH advanced AS (
      UPDATE design_credit_readings
      SET credits_read = ${billed}
      WHERE project_id = ${projectId}
        AND branch_name = ${branchName}
        AND credits_read = ${reading.creditsRead}
      RETURNING 1
    )
    INSERT INTO design_credit_usage (owner_email, org_id, day, credits)
    SELECT ${owner.email}, ${owner.orgId ?? ""}, ${dayOf(now)}, ${billed - reading.creditsRead}
    FROM advanced
    LIMIT 1
    ON CONFLICT (owner_email, org_id, day)
    DO UPDATE SET credits = design_credit_usage.credits + EXCLUDED.credits`);
}
