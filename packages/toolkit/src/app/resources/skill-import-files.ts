import type { SkillImportSource } from "@agent-native/core/client/resources/use-resources";

export const SKILL_IMPORT_MAX_FILES = 300;
export const SKILL_IMPORT_MAX_BYTES = 10_000_000;
export const SKILL_IMPORT_MAX_SKILLS = 50;

export function startingSkillPick(
  skills: ReadonlyArray<{
    slug: string;
    files: ReadonlyArray<{ size: number }>;
  }>,
): Set<string> {
  const files = skills.flatMap((skill) => skill.files);
  const bytes = files.reduce((total, file) => total + file.size, 0);
  const fits =
    skills.length <= SKILL_IMPORT_MAX_SKILLS &&
    files.length <= SKILL_IMPORT_MAX_FILES &&
    bytes <= SKILL_IMPORT_MAX_BYTES;
  return new Set(
    fits || skills.length === 1 ? skills.map((skill) => skill.slug) : [],
  );
}

type PickableSkill = { slug: string; folder: string };

export function keptSkillPick(
  before: ReadonlyArray<PickableSkill>,
  picked: ReadonlySet<string>,
  after: ReadonlyArray<PickableSkill>,
): Set<string> {
  const folders = new Set(
    before.filter((skill) => picked.has(skill.slug)).map((s) => s.folder),
  );
  return new Set(
    after.filter((skill) => folders.has(skill.folder)).map((s) => s.slug),
  );
}

export type SkillTextKind = "empty" | "github" | "skill" | "description";

const GITHUB_LINK =
  /^(?:https?:\/\/)?(?:www\.)?(?:github\.com|raw\.githubusercontent\.com)\/\S+$/i;
const FRONTMATTER = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/;
const HEADING = /^#{1,6}\s+(.+)$/m;
const LEADING_HEADING = /^#{1,6}\s+\S/;

export function classifySkillText(text: string): SkillTextKind {
  const trimmed = text.trim();
  if (!trimmed) return "empty";
  if (GITHUB_LINK.test(trimmed)) return "github";
  if (FRONTMATTER.test(trimmed)) return "skill";
  const lines = trimmed.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (lines.length > 1 && LEADING_HEADING.test(trimmed)) return "skill";
  return "description";
}

export function pastedSkillName(text: string): string | undefined {
  return HEADING.exec(text)?.[1]?.trim() || undefined;
}

export interface PickedSkillFile {
  path: string;
  file: File;
}

export type SkillFilesProblem =
  | { kind: "empty" }
  | { kind: "tooManyFiles"; count: number }
  | { kind: "tooLarge"; bytes: number }
  | { kind: "oneZip" }
  | { kind: "readFailed"; name: string };

export class SkillFilesError extends Error {
  readonly problem: SkillFilesProblem;

  constructor(problem: SkillFilesProblem) {
    super(problem.kind);
    this.name = "SkillFilesError";
    this.problem = problem;
  }
}

const IGNORED = new Set([
  "__MACOSX",
  ".git",
  "node_modules",
  ".DS_Store",
  "Thumbs.db",
]);

export function isIgnoredSkillPath(path: string): boolean {
  return path
    .split("/")
    .some((part) => IGNORED.has(part) || part.startsWith("._"));
}

function cleanPath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+/, "");
}

export function pickedFromInput(files: ArrayLike<File>): PickedSkillFile[] {
  return Array.from(files)
    .map((file) => ({
      path: cleanPath(file.webkitRelativePath || file.name),
      file,
    }))
    .filter((picked) => !isIgnoredSkillPath(picked.path));
}

function readEntryFile(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject));
}

function readDirectoryBatch(
  reader: FileSystemDirectoryReader,
): Promise<FileSystemEntry[]> {
  return new Promise((resolve, reject) => reader.readEntries(resolve, reject));
}

async function collectEntry(
  entry: FileSystemEntry,
  out: PickedSkillFile[],
): Promise<void> {
  if (isIgnoredSkillPath(entry.name)) return;
  if (out.length > SKILL_IMPORT_MAX_FILES) {
    throw new SkillFilesError({ kind: "tooManyFiles", count: out.length });
  }
  if (entry.isFile) {
    const file = await readEntryFile(entry as FileSystemFileEntry);
    out.push({ path: cleanPath(entry.fullPath || file.name), file });
    return;
  }
  if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    for (;;) {
      const batch = await readDirectoryBatch(reader);
      if (batch.length === 0) break;
      for (const child of batch) await collectEntry(child, out);
    }
  }
}

export async function pickedFromDrop(
  transfer: DataTransfer,
): Promise<PickedSkillFile[]> {
  const entries: FileSystemEntry[] = [];
  const loose: File[] = [];
  for (const item of Array.from(transfer.items)) {
    if (item.kind !== "file") continue;
    const entry = item.webkitGetAsEntry();
    if (entry) {
      entries.push(entry);
      continue;
    }
    const file = item.getAsFile();
    if (file) loose.push(file);
  }
  if (entries.length === 0 && loose.length === 0) {
    return pickedFromInput(transfer.files);
  }
  const out: PickedSkillFile[] = pickedFromInput(loose);
  for (const entry of entries) await collectEntry(entry, out);
  return out;
}

function isZipName(name: string): boolean {
  return /\.(zip|skill)$/i.test(name);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

async function readBase64(file: File): Promise<string> {
  try {
    return bytesToBase64(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new SkillFilesError({ kind: "readFailed", name: file.name });
  }
}

export async function skillImportSourceForFiles(
  picked: PickedSkillFile[],
): Promise<SkillImportSource> {
  if (picked.length === 0) throw new SkillFilesError({ kind: "empty" });
  if (picked.length > SKILL_IMPORT_MAX_FILES) {
    throw new SkillFilesError({ kind: "tooManyFiles", count: picked.length });
  }
  const bytes = picked.reduce((total, { file }) => total + file.size, 0);
  if (bytes > SKILL_IMPORT_MAX_BYTES) {
    throw new SkillFilesError({ kind: "tooLarge", bytes });
  }
  const only = picked.length === 1 ? picked.at(0) : undefined;
  if (only && isZipName(only.path)) {
    return {
      kind: "zip",
      name: only.file.name,
      data: await readBase64(only.file),
    };
  }
  if (picked.some(({ path }) => isZipName(path) && !path.includes("/"))) {
    throw new SkillFilesError({ kind: "oneZip" });
  }
  const files: Array<{ path: string; data: string }> = [];
  for (const { path, file } of picked) {
    files.push({ path, data: await readBase64(file) });
  }
  return { kind: "files", files };
}

export function formatSkillImportBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${Math.round(bytes / 100_000) / 10} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 100) / 10} KB`;
  return `${bytes} B`;
}

export type SkillFlagKind =
  | "hidden-characters"
  | "instruction-override"
  | "network-script";

export interface SkillFlag {
  kind: SkillFlagKind;
  path: string;
  line: number;
  excerpt?: string;
}

const FLAG_KINDS = new Set<string>([
  "hidden-characters",
  "instruction-override",
  "network-script",
]);

function isSkillFlag(value: unknown): value is SkillFlag {
  if (!value || typeof value !== "object") return false;
  const flag = value as Record<string, unknown>;
  return (
    typeof flag.kind === "string" &&
    FLAG_KINDS.has(flag.kind) &&
    typeof flag.path === "string" &&
    typeof flag.line === "number"
  );
}

export function storedSkillFlags(metadata: string | null): SkillFlag[] {
  if (!metadata) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(metadata);
    // coercion-ok: metadata that isn't JSON holds no import flags, so the skill shows no flag badge
  } catch {
    return [];
  }
  const flags = (parsed as { importFlags?: unknown } | null)?.importFlags;
  return Array.isArray(flags) ? flags.filter(isSkillFlag) : [];
}

export function skillFlagText(
  t: (key: string, values?: Record<string, unknown>) => string,
  flag: SkillFlag,
): string {
  const values = { path: flag.path, line: flag.line };
  switch (flag.kind) {
    case "hidden-characters":
      return t("agentChat.settingsResources.skills.import.flagHidden", values);
    case "instruction-override":
      return t(
        "agentChat.settingsResources.skills.import.flagOverride",
        values,
      );
    case "network-script":
      return t("agentChat.settingsResources.skills.import.flagNetwork", values);
  }
}
