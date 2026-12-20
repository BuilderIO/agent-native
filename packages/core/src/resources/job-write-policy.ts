import { parseJobResource } from "../jobs/frontmatter.js";
import { isPersonalResourceOwner } from "./user-owner.js";

export function isJobPath(path: string) {
  return /^[/]*jobs\//.test(path);
}

export function canWriteSharedJob(
  path: string,
  content: string,
  email?: string | null,
) {
  if (!isJobPath(path)) return true;
  if (
    !email?.trim() ||
    !isPersonalResourceOwner(email) ||
    typeof content !== "string"
  )
    return false;
  const creator = parseJobResource(content).meta.createdBy;
  return creator?.trim().toLowerCase() === email.trim().toLowerCase();
}
