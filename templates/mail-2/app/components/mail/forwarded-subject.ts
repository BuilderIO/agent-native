export function isForwardedSubject(subject: string | null | undefined) {
  return /^\s*(?:fwd?|fw)\s*:/i.test(subject ?? "");
}
