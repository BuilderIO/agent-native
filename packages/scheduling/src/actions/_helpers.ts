import { fail } from "@agent-native/core/action";
import { and, eq } from "drizzle-orm";

import { getSchedulingContext } from "../server/context.js";

export function currentUserEmail(): string {
  const email = getSchedulingContext().getCurrentUserEmail();
  if (!email) throw new Error("Not authenticated");
  return email;
}

export function currentUserEmailOrNull(): string | null {
  return getSchedulingContext().getCurrentUserEmail() ?? null;
}

export function assertBookingHost(
  booking: { hostEmail: string },
  action: string,
): void {
  const userEmail = currentUserEmailOrNull();
  const isHost = !!userEmail && userEmail === booking.hostEmail;
  if (!isHost) {
    throw new Error(`Not authorized to ${action}`);
  }
}

export function currentOrgId(): string | undefined {
  return getSchedulingContext().getCurrentOrgId?.();
}

export async function requireOwnedCredential(credentialId: string): Promise<{
  id: string;
  type: string;
  userEmail: string | null;
}> {
  const { getDb, schema } = getSchedulingContext();
  const rows = await getDb()
    .select()
    .from(schema.schedulingCredentials)
    .where(eq(schema.schedulingCredentials.id, credentialId));
  const credential = rows[0];
  if (!credential) {
    fail("Credential not found", {
      errorCode: "not_found",
      statusCode: 404,
    });
  }
  const email = currentUserEmail().trim().toLowerCase();
  if (credential.userEmail?.trim().toLowerCase() !== email) {
    throw Object.assign(
      new Error("Not authorized to access this calendar credential."),
      { statusCode: 403 },
    );
  }
  return credential;
}

export async function assertTeamAdmin(teamId: string): Promise<void> {
  const { getDb, schema } = getSchedulingContext();
  const email = currentUserEmail();
  const rows = await getDb()
    .select({ role: schema.teamMembers.role })
    .from(schema.teamMembers)
    .where(
      and(
        eq(schema.teamMembers.teamId, teamId),
        eq(schema.teamMembers.userEmail, email),
      ),
    )
    .limit(1);
  const role = rows[0]?.role;
  if (role !== "owner" && role !== "admin") {
    throw new Error("Forbidden: team owner or admin required");
  }
}

export async function assertTeamMember(teamId: string): Promise<void> {
  const { getDb, schema } = getSchedulingContext();
  const email = currentUserEmail();
  const rows = await getDb()
    .select({ role: schema.teamMembers.role })
    .from(schema.teamMembers)
    .where(
      and(
        eq(schema.teamMembers.teamId, teamId),
        eq(schema.teamMembers.userEmail, email),
      ),
    )
    .limit(1);
  if (!rows[0]) {
    throw new Error("Forbidden: team member required");
  }
}
