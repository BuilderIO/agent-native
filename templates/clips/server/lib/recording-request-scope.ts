/** A missing tenant stays unresolved. Only a verified null denotes personal storage. */
export function recordingRequestScope(orgId: string | null | undefined) {
  if (orgId === null) return { orgScope: "personal" as const };
  return orgId === undefined ? {} : { orgId };
}
