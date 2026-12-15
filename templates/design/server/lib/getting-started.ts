import { getDbExec } from "@agent-native/core/db";
import {
  registerOnboardingStep,
  type OnboardingResolveContext,
  type OnboardingStep,
} from "@agent-native/core/onboarding";
import { isMissingOrganizationTableError } from "@agent-native/core/org";
import { accessFilter } from "@agent-native/core/sharing";
import { and, eq, sql, type AnyColumn } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";

// Not "getting-started": that id carries dismissals of the old checklist, which would hide this one.
export const GETTING_STARTED_CHECKLIST = "an-studio-getting-started";

type Ctx = OnboardingResolveContext | undefined;

function ownerEmailOf(ctx: Ctx): string | null {
  return ctx?.userEmail?.trim().toLowerCase() || null;
}

function ownedBy(column: AnyColumn, email: string) {
  return sql`lower(trim(${column})) = ${email}`;
}

/** The user has built an AN Studio app. */
export async function hasBuiltApp(ctx: Ctx): Promise<boolean> {
  const email = ownerEmailOf(ctx);
  if (!email) return false;
  const rows = await getDb()
    .select({ id: schema.anStudioApps.designId })
    .from(schema.anStudioApps)
    .where(ownedBy(schema.anStudioApps.ownerEmail, email))
    .limit(1);
  return rows.length > 0;
}

/** The user has queued at least one edit on an app. */
export async function hasMadeEdit(ctx: Ctx): Promise<boolean> {
  const email = ownerEmailOf(ctx);
  if (!email) return false;
  const rows = await getDb()
    .select({ id: schema.designFusionEdits.id })
    .from(schema.designFusionEdits)
    .where(ownedBy(schema.designFusionEdits.ownerEmail, email))
    .limit(1);
  return rows.length > 0;
}

/**
 * Something the user shared on purpose. New designs in an organization start
 * with `org` visibility, so only an explicit grant to someone else or a public
 * link counts.
 */
export async function hasSharedDesign(ctx: Ctx): Promise<boolean> {
  const email = ownerEmailOf(ctx);
  if (!email) return false;
  const db = getDb();
  const ownDesign = and(
    accessFilter(schema.designs, schema.designShares),
    ownedBy(schema.designs.ownerEmail, email),
  );
  const [grants, publicDesigns] = await Promise.all([
    db
      .select({ id: schema.designShares.id })
      .from(schema.designShares)
      .innerJoin(
        schema.designs,
        eq(schema.designs.id, schema.designShares.resourceId),
      )
      .where(
        and(
          ownDesign,
          sql`not (${schema.designShares.principalType} = 'user' and lower(trim(${schema.designShares.principalId})) = ${email})`,
        ),
      )
      .limit(1),
    db
      .select({ id: schema.designs.id })
      .from(schema.designs)
      .where(and(ownDesign, eq(schema.designs.visibility, "public")))
      .limit(1),
  ]);
  return grants.length > 0 || publicDesigns.length > 0;
}

/**
 * The organization has someone besides the caller, or an invitation waiting.
 * No active organization (or no organization tables at all) means no teammate
 * can exist yet; any other read failure rejects so it is not reported as "no".
 */
export async function hasInvitedTeammate(ctx: Ctx): Promise<boolean> {
  const orgId = ctx?.orgId;
  if (!orgId) return false;
  try {
    const db = getDbExec();
    const members = await db.execute({
      sql: `SELECT 1 FROM org_members
            WHERE org_id = ? AND federation_removal_pending_at IS NULL
            LIMIT 2`,
      args: [orgId],
    });
    if (members.rows.length > 1) return true;
    const invitations = await db.execute({
      sql: `SELECT 1 FROM org_invitations
            WHERE org_id = ? AND status = 'pending'
            LIMIT 1`,
      args: [orgId],
    });
    return invitations.rows.length > 0;
  } catch (error) {
    if (isMissingOrganizationTableError(error)) return false;
    throw error;
  }
}

type GettingStartedStep = Pick<
  OnboardingStep,
  "id" | "order" | "title" | "description" | "href" | "isComplete"
>;

export const GETTING_STARTED_STEPS: GettingStartedStep[] = [
  {
    id: "build-app",
    order: 10,
    title: "Build your first app",
    description: "Describe what you want and let the agent build it.",
    href: "/home#design-home-composer",
    isComplete: hasBuiltApp,
  },
  {
    id: "make-edits",
    order: 20,
    title: "Make your first edits",
    description: "Ask the agent to change something in your app.",
    href: "/home",
    isComplete: hasMadeEdit,
  },
  {
    id: "share-feedback",
    order: 30,
    title: "Share for feedback",
    description: "Share a design with someone or publish a link.",
    href: "/home",
    isComplete: hasSharedDesign,
  },
  {
    id: "invite-teammate",
    order: 40,
    title: "Invite a teammate",
    description: "Add someone to your organization.",
    href: "/settings/organization",
    isComplete: hasInvitedTeammate,
  },
];

/** Safe to call from every entry point that reads the checklist; a repeat replaces the same ids. */
export function registerGettingStartedSteps(): void {
  for (const step of GETTING_STARTED_STEPS) {
    registerOnboardingStep({
      ...step,
      checklist: GETTING_STARTED_CHECKLIST,
      required: false,
      methods: [],
    });
  }
}
