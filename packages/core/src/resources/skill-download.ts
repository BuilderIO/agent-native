import { createError } from "h3";

import {
  loadOptionalPeer,
  OptionalPeerDependencyError,
} from "../shared/optional-peer.js";
import { getSkillNameFromPath, skillFolderFromPath } from "./metadata.js";
import {
  normalizeSkillImportPath,
  skillFileLimitError,
  skillImportSlug,
} from "./skill-import.js";
import {
  isLegacyOrganizationWorkspaceFile,
  isLegacySharedResourceVisibleToOrganization,
  isLocalWorkspaceResourceId,
  resourceGetMany,
  resourceList,
  type Resource,
  type ResourceMeta,
} from "./store.js";

function checkSize(files: { path: string; size: number }[]) {
  if (skillFileLimitError(files)) {
    throw createError({
      statusCode: 413,
      message: "This skill exceeds the file or size limit for a skill ZIP.",
    });
  }
}

async function skillFiles(
  skill: Resource,
  folder: string,
  userEmail: string,
  orgId: string | null,
) {
  const options = { userEmail, orgId };
  const legacy = isLegacyOrganizationWorkspaceFile(skill, orgId);
  const local = isLocalWorkspaceResourceId(skill.id);
  const belongs = (file: ResourceMeta) =>
    file.owner === skill.owner &&
    file.path.startsWith(folder) &&
    file.visibility !== "agent_scratch" &&
    isLocalWorkspaceResourceId(file.id) === local &&
    isLegacySharedResourceVisibleToOrganization(file, orgId) &&
    isLegacyOrganizationWorkspaceFile(file, orgId) === legacy;
  const rows = (await resourceList(skill.owner, folder, options)).filter(
    belongs,
  );
  const nested = rows
    .filter((row) => row.path !== skill.path && /\/SKILL\.md$/i.test(row.path))
    .map((row) => row.path.slice(0, -"SKILL.md".length));
  const entries = rows.filter(
    (row) =>
      row.path !== skill.path &&
      !nested.some((prefix) => row.path.startsWith(prefix)),
  );
  checkSize([skill, ...entries]);
  if (!entries.length) return [skill];
  const files = await resourceGetMany(
    entries.map((row) => row.id),
    options,
  );
  const result = [skill];
  for (const [index, row] of entries.entries()) {
    const file = files[index];
    if (
      !file ||
      file.id !== row.id ||
      file.path !== row.path ||
      !belongs(file)
    ) {
      throw createError({
        statusCode: 409,
        message: "The skill changed. Download it again.",
      });
    }
    result.push(file);
  }
  return result;
}

export async function downloadSkill(
  skill: Resource,
  userEmail: string,
  orgId: string | null,
) {
  if (
    skill.visibility === "agent_scratch" ||
    !isLegacySharedResourceVisibleToOrganization(skill, orgId)
  ) {
    throw createError({ statusCode: 404, message: "Resource not found" });
  }
  const folder = skillFolderFromPath(skill.path);
  const name = skillImportSlug(getSkillNameFromPath(skill.path));
  const files = folder
    ? await skillFiles(skill, folder, userEmail, orgId)
    : [skill];
  const { default: JSZip } = await loadOptionalPeer(
    "jszip",
    () => import("jszip"),
  ).catch((error: unknown) => {
    if (error instanceof OptionalPeerDependencyError) {
      throw createError({
        statusCode: 501,
        message: "This app can't create ZIP files yet.",
      });
    }
    throw error;
  });
  const zip = new JSZip();
  const sizes: Array<{ path: string; size: number }> = [];
  for (const file of files) {
    const path = folder ? file.path.slice(folder.length) : "SKILL.md";
    if (
      normalizeSkillImportPath(path) !== path ||
      path.includes(":") ||
      path.includes("\0")
    ) {
      throw createError({
        statusCode: 422,
        message: "Invalid skill file path.",
      });
    }
    const text =
      file.mimeType.startsWith("text/") || file.mimeType === "application/json";
    const bytes = Buffer.from(file.content, text ? "utf8" : "base64");
    sizes.push({ path, size: bytes.length });
    zip.file(`${name}/${path}`, bytes, { createFolders: false });
  }
  checkSize(sizes);
  const bytes = await zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
  });
  return { filename: `${name}.zip`, bytes: Buffer.from(bytes) };
}
