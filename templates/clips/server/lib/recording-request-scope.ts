/** A missing tenant stays unresolved. Only a verified null denotes personal storage. */
export function recordingRequestScope(orgId: string | null | undefined) {
  return orgId === null ? { orgScope: "personal" as const } : { orgId };
}
