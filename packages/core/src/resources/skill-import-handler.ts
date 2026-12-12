import { createHash } from "node:crypto";

import { createError, setResponseStatus, type H3Event } from "h3";

import { getOrgContext } from "../org/context.js";
import {
  createProviderApiRuntime,
  defaultProviderApiCredentialResolver,
} from "../provider-api/index.js";
import { getSession } from "../server/auth.js";
import { resolveRunningAppIdentity } from "../server/database-identity.js";
import { readBodyWithSizeLimit } from "../server/h3-helpers.js";
import {
  getCredentialContext,
  runWithRequestContext,
} from "../server/request-context.js";
import { OptionalPeerDependencyError } from "../shared/optional-peer.js";
import { assertCanEditShared, resolveOwner } from "./handlers.js";
import {
  fetchGitHubSkillFiles,
  githubLinkedSkillRoot,
  parseGitHubSkillLink,
  readSkillZip,
  SkillImportSourceError,
  type GitHubSkillLink,
} from "./skill-import-sources.js";
import {
  bundleSkillImport,
  SKILL_IMPORT_LISTING_LIMITS,
  skillImportAddLimitError,
  SkillImportLimitError,
  type SkillImportAdded,
  type SkillImportBundle,
  type SkillImportFile,
  type SkillImportPreview,
  type SkillImportRequest,
  type SkillImportResult,
  type SkillImportSource,
} from "./skill-import.js";
import {
  organizationIdFromResourceOwner,
  resourceGetByPath,
  resourceList,
  resourcePutIfAbsent,
  resourcePutSnapshotBatchIfCurrent,
  SHARED_OWNER,
  type ResourceSnapshotWrite,
} from "./store.js";

export const SKILL_IMPORT_MAX_BODY_BYTES = 16 * 1024 * 1024;

interface ReadSource {
  result: SkillImportResult;
  via: SkillImportPreview["via"];
  github: GitHubSkillLink | null;
}

function badRequest(message: string): never {
  throw createError({ statusCode: 400, message });
}

function decodeBase64(data: unknown, label: string): Uint8Array {
  if (typeof data !== "string") badRequest(`${label} is missing its data.`);
  return new Uint8Array(Buffer.from(data, "base64"));
}

function nameWithoutExtension(name: string | undefined): string | undefined {
  const base = name
    ?.split(/[\\/]/)
    .pop()
    ?.replace(/\.[^.]+$/, "")
    .trim();
  return base || undefined;
}

function githubAppId(): string {
  return resolveRunningAppIdentity() ?? "app";
}

function githubRuntime() {
  return createProviderApiRuntime({
    appId: githubAppId(),
    providerIds: ["github"],
    getCredentialContext: () => {
      const ctx = getCredentialContext();
      if (!ctx) {
        throw new Error("Reading GitHub needs a signed-in request.");
      }
      return ctx;
    },
    resolveCredential: defaultProviderApiCredentialResolver,
  });
}

function uploadedFiles(value: unknown): SkillImportFile[] {
  if (!Array.isArray(value) || value.length === 0) {
    badRequest("Choose at least one file.");
  }
  return value.map((entry: unknown) => {
    const file = entry as { path?: unknown; data?: unknown } | null;
    if (typeof file?.path !== "string") badRequest("A file has no path.");
    return { path: file.path, bytes: decodeBase64(file.data, file.path) };
  });
}

export async function readSkillImportSource(
  source: Partial<SkillImportSource> | undefined,
  options: { github?: Parameters<typeof fetchGitHubSkillFiles>[1] } = {},
): Promise<ReadSource> {
  switch (source?.kind) {
    case "files": {
      const files = uploadedFiles((source as { files?: unknown }).files);
      return { result: bundleSkillImport(files), via: "upload", github: null };
    }
    case "zip": {
      const zip = source as { data?: unknown; name?: string };
      const files = await readSkillZip(decodeBase64(zip.data, "The ZIP"));
      const fallbackName = nameWithoutExtension(zip.name);
      return {
        result: bundleSkillImport(files, fallbackName ? { fallbackName } : {}),
        via: "upload",
        github: null,
      };
    }
    case "text": {
      const pasted = source as { text?: unknown; name?: unknown };
      if (typeof pasted.text !== "string" || !pasted.text.trim()) {
        badRequest("Paste the skill's text first.");
      }
      const files = [
        { path: "SKILL.md", bytes: new TextEncoder().encode(pasted.text) },
      ];
      const name = typeof pasted.name === "string" ? pasted.name.trim() : "";
      return {
        result: bundleSkillImport(files, {
          fallbackName: name || "pasted skill",
        }),
        via: "upload",
        github: null,
      };
    }
    case "github": {
      const raw = (source as { link?: unknown }).link;
      const link = typeof raw === "string" ? parseGitHubSkillLink(raw) : null;
      if (!link) {
        throw new SkillImportSourceError(
          "unsupported-link",
          "That isn't a GitHub repository, folder or SKILL.md link.",
        );
      }
      const fetched = await fetchGitHubSkillFiles(link, {
        limits: SKILL_IMPORT_LISTING_LIMITS,
        ...(options.github ?? { runtime: githubRuntime() }),
      });
      const onlyRoot = githubLinkedSkillRoot(fetched.link);
      return {
        result: bundleSkillImport(fetched.files, {
          fallbackName: fetched.fallbackName,
          limits: SKILL_IMPORT_LISTING_LIMITS,
          requireSkillFile: !fetched.link.isFile && fetched.link.path === "",
          ...(onlyRoot === undefined ? {} : { onlyRoot }),
        }),
        via: fetched.via,
        github: fetched.link,
      };
    }
    case undefined:
    default:
      badRequest("Unknown source. Send files, a ZIP, a GitHub link or text.");
  }
}

export function skillFingerprint(skill: SkillImportBundle): string {
  return createHash("sha256")
    .update(
      JSON.stringify(skill.files.map((file) => [file.path, file.content])),
    )
    .digest("hex");
}

export function skillImportPreview(read: ReadSource): SkillImportPreview {
  return {
    via: read.via,
    skills: read.result.skills.map((skill) => ({
      ...skill,
      files: skill.files.map(({ path, size }) => ({ path, size })),
      fingerprint: skillFingerprint(skill),
    })),
    skipped: read.result.skipped,
  };
}

function mimeTypeFor(path: string): string {
  if (/\.(md|markdown)$/i.test(path)) return "text/markdown";
  if (/\.json$/i.test(path)) return "application/json";
  return "text/plain";
}

async function folderTaken(
  owner: string,
  folder: string,
  uploaderEmail: string | undefined,
): Promise<boolean> {
  const orgId = organizationIdFromResourceOwner(owner);
  const lookup = { orgId };
  const prefix = `skills/${folder}/`;
  if ((await resourceList(owner, prefix, lookup)).length > 0) return true;
  if (!orgId) return false;
  if (await resourceGetByPath(SHARED_OWNER, `${prefix}SKILL.md`, lookup)) {
    return true;
  }
  return uploaderEmail
    ? (await resourceList(uploaderEmail, prefix, lookup)).length > 0
    : false;
}

async function freeFolder(
  owner: string,
  skill: SkillImportBundle,
  claimed: Set<string>,
  uploaderEmail: string | undefined,
): Promise<string> {
  for (let n = 1; n <= 100; n += 1) {
    const folder = n === 1 ? skill.slug : `${skill.slug}-${n}`;
    if (claimed.has(folder)) continue;
    if (await folderTaken(owner, folder, uploaderEmail)) continue;
    return folder;
  }
  throw createError({
    statusCode: 409,
    message: `Could not find a free folder for the skill "${skill.name}".`,
  });
}

export interface ImportedSkillWrite {
  skill: SkillImportBundle;
  metadata?: Record<string, unknown>;
}

export async function writeImportedSkills(
  owner: string,
  picked: ImportedSkillWrite[],
  options: { uploaderEmail?: string } = {},
): Promise<SkillImportAdded[]> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const claimed = new Set<string>();
    const planned: Array<{ skill: SkillImportBundle; folder: string }> = [];
    const writes: ResourceSnapshotWrite[] = [];
    for (const { skill, metadata } of picked) {
      const folder = await freeFolder(
        owner,
        skill,
        claimed,
        options.uploaderEmail,
      );
      claimed.add(folder);
      planned.push({ skill, folder });
      for (const file of skill.files) {
        writes.push({
          previous: null,
          owner,
          path: `skills/${folder}/${file.path}`,
          content: file.content,
          mimeType: mimeTypeFor(file.path),
          ...(file.path === "SKILL.md" && metadata
            ? { options: { metadata } }
            : {}),
        });
      }
    }
    const ids = new Map<string, string>();
    const only = writes.length === 1 ? writes.at(0) : undefined;
    if (only) {
      const put = await resourcePutIfAbsent(
        owner,
        only.path,
        only.content,
        only.mimeType,
        only.options,
      );
      if (!put) continue;
      ids.set(put.path, put.id);
    } else {
      const results = await resourcePutSnapshotBatchIfCurrent(writes);
      if (!results) continue;
      for (const { resource } of results) ids.set(resource.path, resource.id);
    }
    return planned.map(({ skill, folder }) => {
      const path = `skills/${folder}/SKILL.md`;
      return {
        id: ids.get(path) ?? "",
        slug: skill.slug,
        name: skill.name,
        path,
        files: skill.files.length,
      };
    });
  }
  throw createError({
    statusCode: 409,
    message: "Other skills took these folder names while adding. Try again.",
  });
}

export function importedSkillMetadata(
  skill: SkillImportBundle,
  link: GitHubSkillLink | null,
): Record<string, unknown> | undefined {
  const metadata: Record<string, unknown> = {};
  if (link) {
    metadata.importedFrom = {
      kind: "github",
      owner: link.owner,
      repo: link.repo,
      ref: link.ref,
      path: link.path,
    };
  }
  if (skill.flags.length > 0) metadata.importFlags = skill.flags;
  return Object.keys(metadata).length > 0 ? metadata : undefined;
}

function connectGitHubOffer(need: string) {
  return {
    errorCode: "connection_required",
    details: { provider: "github", need, appId: githubAppId() },
  };
}

function sendMissingZipReader(
  event: H3Event,
  kind: unknown,
  canConnect: boolean,
) {
  setResponseStatus(event, 501);
  if (kind !== "github") {
    return {
      error: "This app can't open ZIP files yet. Unzip it and add the folder.",
      reason: "no-zip-reader",
    };
  }
  return canConnect
    ? {
        error:
          "This app reads GitHub only through a GitHub connection. Connect GitHub and try the link again.",
        reason: "no-zip-reader",
        ...connectGitHubOffer("connect"),
      }
    : {
        error:
          "This app can't read public GitHub links yet. Download the skill's folder and add it here.",
        reason: "no-zip-reader",
      };
}

function importErrorStatus(reason: SkillImportSourceError["reason"]): number {
  switch (reason) {
    case "not-found":
    case "empty-path":
      return 404;
    case "too-large":
      return 413;
    case "not-a-zip":
    case "unsupported-link":
      return 400;
  }
}

function sendImportError(
  event: H3Event,
  error: unknown,
  canConnect: boolean,
  kind: unknown,
) {
  if (error instanceof OptionalPeerDependencyError) {
    return sendMissingZipReader(event, kind, canConnect);
  }
  if (error instanceof SkillImportLimitError) {
    setResponseStatus(event, 413);
    return { error: error.message, limit: error.limit };
  }
  if (error instanceof SkillImportSourceError) {
    setResponseStatus(event, importErrorStatus(error.reason));
    const offer = canConnect ? error.githubConnection : undefined;
    return {
      error:
        error.githubConnection && !canConnect
          ? error.message.replace(
              /If it's private, .*$/,
              "If it's private, download it as a ZIP and add that.",
            )
          : error.message,
      reason: error.reason,
      ...(offer ? connectGitHubOffer(offer) : {}),
    };
  }
  throw error;
}

export async function handleSkillImport(event: H3Event) {
  const body = await readBodyWithSizeLimit<Partial<SkillImportRequest> | null>(
    event,
    SKILL_IMPORT_MAX_BODY_BYTES,
  );
  if (body?.mode !== "preview" && body?.mode !== "add") {
    setResponseStatus(event, 400);
    return { error: 'mode must be "preview" or "add"' };
  }
  const session = await getSession(event);
  if (!session?.email) {
    throw createError({ statusCode: 401, statusMessage: "Unauthenticated" });
  }
  const orgContext = await getOrgContext(event);

  let read: ReadSource;
  try {
    read = await runWithRequestContext(
      orgContext.orgId
        ? { userEmail: session.email, orgId: orgContext.orgId }
        : { userEmail: session.email },
      () => readSkillImportSource(body.source),
    );
  } catch (error) {
    return sendImportError(
      event,
      error,
      Boolean(orgContext.orgId),
      body.source?.kind,
    );
  }

  if (body.mode === "preview") return skillImportPreview(read);

  const pick = Array.isArray(body.pick) ? body.pick : [];
  if (pick.length === 0) {
    setResponseStatus(event, 400);
    return { error: "Pick at least one skill to add." };
  }
  const picked: SkillImportBundle[] = [];
  for (const entry of pick as unknown[]) {
    const choice = entry as { slug?: unknown; fingerprint?: unknown } | null;
    const skill = read.result.skills.find(
      (candidate) => candidate.slug === choice?.slug,
    );
    if (!skill || skillFingerprint(skill) !== choice?.fingerprint) {
      setResponseStatus(event, 409);
      return {
        error: `${skill?.name ?? "A skill you picked"} changed since the preview. Look it over again before adding it.`,
        reason: "changed",
        errorCode: "changed",
      };
    }
    picked.push(skill);
  }
  const over = skillImportAddLimitError(picked);
  if (over) {
    setResponseStatus(event, 413);
    return {
      error: `${over.message} Pick fewer skills to add at once.`,
      limit: over.limit,
    };
  }

  if (body.shared) {
    await assertCanEditShared(event);
    if (!orgContext.orgId) {
      throw createError({
        statusCode: 403,
        message: "Adding a skill for everyone needs an organization",
      });
    }
  }
  const owner = await resolveOwner(event, body.shared === true);
  const added = await writeImportedSkills(
    owner,
    picked.map((skill) => {
      const metadata = importedSkillMetadata(skill, read.github);
      return metadata ? { skill, metadata } : { skill };
    }),
    body.shared ? { uploaderEmail: session.email } : {},
  );
  setResponseStatus(event, 201);
  return { added };
}
