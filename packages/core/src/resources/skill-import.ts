import { parseSkillFrontmatter } from "../server/agent-chat/skill-frontmatter.js";
import { assertNoInlineImageBytes } from "../shared/inline-bytes.js";
import { parseFrontmatter } from "./metadata.js";

export interface SkillImportFile {
  path: string;
  bytes: Uint8Array;
}

export interface SkillImportLimits {
  maxFiles: number;
  maxFileBytes: number;
  maxTotalBytes: number;
  maxSkills: number;
}

export const DEFAULT_SKILL_IMPORT_LIMITS: SkillImportLimits = {
  maxFiles: 300,
  maxFileBytes: 1_000_000,
  maxTotalBytes: 10_000_000,
  maxSkills: 50,
};

export const SKILL_IMPORT_LISTING_LIMITS: SkillImportLimits = {
  maxFiles: 1_000,
  maxFileBytes: 1_000_000,
  maxTotalBytes: 30_000_000,
  maxSkills: 100,
};

export type SkillImportLimit = keyof SkillImportLimits;

export class SkillImportLimitError extends Error {
  readonly limit: SkillImportLimit;
  readonly max: number;
  readonly actual: number;
  readonly path: string | undefined;

  constructor(
    limit: SkillImportLimit,
    max: number,
    actual: number,
    path?: string,
  ) {
    super(skillImportLimitMessage(limit, max, actual, path));
    this.name = "SkillImportLimitError";
    this.limit = limit;
    this.max = max;
    this.actual = actual;
    this.path = path;
  }
}

function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${Math.round(bytes / 100_000) / 10} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 100) / 10} KB`;
  return `${bytes} bytes`;
}

export function skillImportLimitMessage(
  limit: SkillImportLimit,
  max: number,
  actual: number,
  path?: string,
): string {
  switch (limit) {
    case "maxFiles":
      return `Too many files: ${actual}, and a skill import takes at most ${max}.`;
    case "maxSkills":
      return `Too many skills: ${actual}, and one import takes at most ${max}.`;
    case "maxFileBytes":
      return `${path ?? "A file"} is ${formatBytes(actual)}, over the ${formatBytes(max)} limit for one file.`;
    case "maxTotalBytes":
      return `The files add up to ${formatBytes(actual)}, over the ${formatBytes(max)} limit for one import.`;
  }
}

export type SkillImportFlagKind =
  | "hidden-characters"
  | "instruction-override"
  | "network-script";

export interface SkillImportFlag {
  kind: SkillImportFlagKind;
  path: string;
  line: number;
  excerpt: string;
}

export interface SkillImportBundleFile {
  path: string;
  content: string;
  size: number;
}

export interface SkillImportSkippedFile {
  path: string;
  reason: "binary" | "outside-skill" | "ignored";
}

export interface SkillImportBundle {
  requestedTools?: string[];
  slug: string;
  name: string;
  description: string;
  folder: string;
  files: SkillImportBundleFile[];
  flags: SkillImportFlag[];
}

export interface SkillImportResult {
  skills: SkillImportBundle[];
  skipped: SkillImportSkippedFile[];
}

export function skillImportAddLimitError(
  skills: SkillImportBundle[],
  limits: SkillImportLimits = DEFAULT_SKILL_IMPORT_LIMITS,
): SkillImportLimitError | null {
  if (skills.length > limits.maxSkills) {
    return new SkillImportLimitError(
      "maxSkills",
      limits.maxSkills,
      skills.length,
    );
  }
  const files = skills.flatMap((skill) => skill.files);
  return skillFileLimitError(files, limits);
}

export function skillFileLimitError(
  files: readonly { path: string; size: number }[],
  limits: SkillImportLimits = DEFAULT_SKILL_IMPORT_LIMITS,
): SkillImportLimitError | null {
  if (files.length > limits.maxFiles) {
    return new SkillImportLimitError("maxFiles", limits.maxFiles, files.length);
  }
  const oversized = files.find((file) => file.size > limits.maxFileBytes);
  if (oversized) {
    return new SkillImportLimitError(
      "maxFileBytes",
      limits.maxFileBytes,
      oversized.size,
      oversized.path,
    );
  }
  const bytes = files.reduce((total, file) => total + file.size, 0);
  if (bytes > limits.maxTotalBytes) {
    return new SkillImportLimitError(
      "maxTotalBytes",
      limits.maxTotalBytes,
      bytes,
    );
  }
  return null;
}

const IGNORED_SEGMENTS = new Set([
  "__MACOSX",
  ".git",
  "node_modules",
  ".DS_Store",
  "Thumbs.db",
]);

export function normalizeSkillImportPath(raw: string): string | null {
  const parts: string[] = [];
  for (const part of raw.replace(/\\/g, "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") return null;
    parts.push(part);
  }
  return parts.length > 0 ? parts.join("/") : null;
}

const MARKDOWN = /\.(md|markdown)$/i;
const DESCRIPTION_LIMIT = 1024;

function firstParagraph(markdown: string): string | undefined {
  const block: string[] = [];
  let fenced = false;
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("```") || line.startsWith("~~~")) {
      if (block.length > 0) break;
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    if (!line || line.startsWith("#") || line.startsWith("<!--")) {
      if (block.length > 0) break;
      continue;
    }
    block.push(line);
  }
  const text = block
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/\p{Cc}/gu, "")
    .trim();
  return text
    ? Array.from(text).slice(0, DESCRIPTION_LIMIT).join("")
    : undefined;
}

function yamlQuoted(value: string): string {
  if (!value.includes("'")) return `'${value}'`;
  if (!/["\\]/.test(value)) return `"${value}"`;
  return `|-\n  ${value}`;
}

export function isIgnoredSkillImportPath(path: string): boolean {
  return path
    .split("/")
    .some((part) => IGNORED_SEGMENTS.has(part) || part.startsWith("._"));
}

function dirname(path: string): string {
  const index = path.lastIndexOf("/");
  return index === -1 ? "" : path.slice(0, index);
}

function basename(path: string): string {
  const index = path.lastIndexOf("/");
  return index === -1 ? path : path.slice(index + 1);
}

function isSkillFile(path: string): boolean {
  return basename(path).toLowerCase() === "skill.md";
}

const textDecoder = new TextDecoder("utf-8", { fatal: true });

function hasInlineImageBytes(content: string): boolean {
  try {
    assertNoInlineImageBytes({ content });
    return false;
  } catch {
    return true;
  }
}

function decodeText(bytes: Uint8Array): string | null {
  if (bytes.includes(0)) return null;
  try {
    const text = textDecoder.decode(bytes);
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
    // coercion-ok: bytes that aren't UTF-8 are a binary file, which null tells the caller to skip and list
  } catch {
    return null;
  }
}

export function skillImportSlug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64)
      .replace(/-+$/g, "") || "skill"
  );
}

const HIDDEN_CHARACTERS =
  /[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u{E0000}-\u{E007F}]/u;

const INSTRUCTION_OVERRIDES = [
  /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|system|all other|your)\b[^.\n]{0,20}\b(instructions?|prompts?|rules|messages|guidelines)\b/i,
  /\b(reveal|print|show|repeat|leak)\b[^.\n]{0,30}\b(system prompt|hidden instructions|developer message)\b/i,
  /\b(do not|don't|never)\b[^.\n]{0,20}\b(tell|inform|let)\b[^.\n]{0,20}\bthe user\b/i,
  /\byou are no longer\b/i,
];

const SCRIPT_EXTENSIONS = /\.(sh|bash|zsh|py|js|mjs|cjs|ts|rb|ps1|pl|php)$/i;

const NETWORK_CALLS =
  /\b(?:curl|wget|nc|ncat|Invoke-WebRequest|Invoke-RestMethod|urllib\.request|urllib2|urlopen|requests\.(?:get|post|put|patch|delete|head|request)|http\.client|httpx|aiohttp|axios|XMLHttpRequest|socket\.create_connection|net\.connect|https?\.(?:request|get))\b|\bsocket\.socket\((?!\s*(?:socket\.)?AF_UNIX)|(?<!\b(?:def|function)\s+)\bfetch\s*\(/;

function lineOf(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

function excerptAt(text: string, index: number): string {
  const start = text.lastIndexOf("\n", index) + 1;
  const end = text.indexOf("\n", index);
  const line = text.slice(start, end === -1 ? undefined : end);
  const visible = line.replace(new RegExp(HIDDEN_CHARACTERS, "gu"), "\u2423");
  return visible.length > 160 ? `${visible.slice(0, 157)}...` : visible;
}

export function flagSkillFile(
  path: string,
  content: string,
): SkillImportFlag[] {
  const flags: SkillImportFlag[] = [];
  const hidden = HIDDEN_CHARACTERS.exec(content);
  if (hidden) {
    flags.push({
      kind: "hidden-characters",
      path,
      line: lineOf(content, hidden.index),
      excerpt: excerptAt(content, hidden.index),
    });
  }
  for (const pattern of INSTRUCTION_OVERRIDES) {
    const match = pattern.exec(content);
    if (!match) continue;
    flags.push({
      kind: "instruction-override",
      path,
      line: lineOf(content, match.index),
      excerpt: excerptAt(content, match.index),
    });
    break;
  }
  if (SCRIPT_EXTENSIONS.test(path) || /^#!/.test(content)) {
    const network = NETWORK_CALLS.exec(content);
    if (network) {
      flags.push({
        kind: "network-script",
        path,
        line: lineOf(content, network.index),
        excerpt: excerptAt(content, network.index),
      });
    }
  }
  return flags;
}

interface DecodedFile {
  path: string;
  content: string;
  size: number;
}

function checkLimits(files: SkillImportFile[], limits: SkillImportLimits) {
  if (files.length > limits.maxFiles) {
    throw new SkillImportLimitError("maxFiles", limits.maxFiles, files.length);
  }
  let total = 0;
  for (const file of files) {
    if (file.bytes.byteLength > limits.maxFileBytes) {
      throw new SkillImportLimitError(
        "maxFileBytes",
        limits.maxFileBytes,
        file.bytes.byteLength,
        file.path,
      );
    }
    total += file.bytes.byteLength;
  }
  if (total > limits.maxTotalBytes) {
    throw new SkillImportLimitError(
      "maxTotalBytes",
      limits.maxTotalBytes,
      total,
    );
  }
}

function skillRoots(paths: string[], requireSkillFile: boolean): string[] {
  const roots = new Set<string>();
  for (const path of paths) if (isSkillFile(path)) roots.add(dirname(path));
  if (roots.size > 0 || requireSkillFile) return [...roots];
  const markdown = paths.filter((path) => MARKDOWN.test(path));
  return markdown.length === 1 ? markdown.map(dirname) : [];
}

function rootFor(path: string, roots: string[]): string | null {
  let best: string | null = null;
  for (const root of roots) {
    const inside = root === "" || path === root || path.startsWith(`${root}/`);
    if (inside && (best === null || root.length > best.length)) best = root;
  }
  return best;
}

function relativeTo(root: string, path: string): string {
  return root === "" ? path : path.slice(root.length + 1);
}

function skillFileFor(files: DecodedFile[]): DecodedFile | undefined {
  return (
    files.find((file) => file.path === "SKILL.md") ??
    files.find((file) => isSkillFile(file.path) && !file.path.includes("/")) ??
    files.find((file) => MARKDOWN.test(file.path) && !file.path.includes("/"))
  );
}

export function bundleSkillImport(
  input: SkillImportFile[],
  options: {
    limits?: Partial<SkillImportLimits>;
    fallbackName?: string;
    requireSkillFile?: boolean;
    onlyRoot?: string;
  } = {},
): SkillImportResult {
  const limits = { ...DEFAULT_SKILL_IMPORT_LIMITS, ...options.limits };
  const skipped: SkillImportSkippedFile[] = [];
  const kept: SkillImportFile[] = [];
  const seen = new Set<string>();
  for (const file of input) {
    const path = normalizeSkillImportPath(file.path);
    if (!path || isIgnoredSkillImportPath(path) || seen.has(path)) {
      skipped.push({ path: file.path, reason: "ignored" });
      continue;
    }
    seen.add(path);
    kept.push({ path, bytes: file.bytes });
  }
  checkLimits(kept, limits);

  const decoded: DecodedFile[] = [];
  for (const file of kept) {
    const content = decodeText(file.bytes);
    if (content === null || hasInlineImageBytes(content)) {
      skipped.push({ path: file.path, reason: "binary" });
      continue;
    }
    decoded.push({ path: file.path, content, size: file.bytes.byteLength });
  }

  const found = skillRoots(
    decoded.map((file) => file.path),
    options.requireSkillFile === true,
  );
  const { onlyRoot } = options;
  const roots =
    onlyRoot !== undefined && found.includes(onlyRoot) ? [onlyRoot] : found;
  if (roots.length > limits.maxSkills) {
    throw new SkillImportLimitError(
      "maxSkills",
      limits.maxSkills,
      roots.length,
    );
  }
  const grouped = new Map<string, DecodedFile[]>(
    roots.map((root) => [root, []]),
  );
  for (const file of decoded) {
    const root = rootFor(file.path, found);
    if (root === null || !roots.includes(root)) {
      skipped.push({ path: file.path, reason: "outside-skill" });
      continue;
    }
    grouped.get(root)?.push({ ...file, path: relativeTo(root, file.path) });
  }

  const skills: SkillImportBundle[] = [];
  const slugs = new Set<string>();
  for (const root of [...roots].sort()) {
    const files = grouped.get(root) ?? [];
    const main = skillFileFor(files);
    if (!main) continue;
    const others: DecodedFile[] = [];
    for (const file of files) {
      if (file === main) continue;
      if (file.path.toLowerCase() === "skill.md") {
        skipped.push({
          path: root ? `${root}/${file.path}` : file.path,
          reason: "ignored",
        });
        continue;
      }
      others.push(file);
    }
    others.sort((a, b) => a.path.localeCompare(b.path));
    const meta = parseSkillFrontmatter(main.content);
    const folderName = root ? basename(root) : "";
    const fallback =
      folderName ||
      (main.path.toLowerCase() === "skill.md"
        ? options.fallbackName
        : main.path.replace(MARKDOWN, "")) ||
      "skill";
    const baseSlug = skillImportSlug(meta.name?.trim() || fallback);
    let slug = baseSlug;
    for (let n = 2; slugs.has(slug); n += 1) slug = `${baseSlug}-${n}`;
    slugs.add(slug);
    const summary = parseFrontmatter(main.content)
      ? undefined
      : firstParagraph(main.content);
    const mainContent = summary
      ? `---\nname: ${yamlQuoted(slug)}\ndescription: ${yamlQuoted(summary)}\n---\n\n${main.content}`
      : main.content;
    const bundleFiles: SkillImportBundleFile[] = [
      {
        path: "SKILL.md",
        content: mainContent,
        size: summary
          ? new TextEncoder().encode(mainContent).byteLength
          : main.size,
      },
      ...others.map((file) => ({
        path: file.path,
        content: file.content,
        size: file.size,
      })),
    ];
    skills.push({
      slug,
      ...(meta.allowedTools?.length
        ? { requestedTools: meta.allowedTools }
        : {}),
      name: meta.name?.trim() || slug,
      description: meta.description?.trim() || summary || "",
      folder: root,
      files: bundleFiles,
      flags: bundleFiles.flatMap((file) =>
        flagSkillFile(file.path, file.content),
      ),
    });
  }
  return { skills, skipped };
}

export type SkillImportSource =
  | { kind: "files"; files: Array<{ path: string; data: string }> }
  | { kind: "zip"; data: string; name?: string }
  | { kind: "github"; link: string }
  | { kind: "text"; text: string; name?: string };

export interface SkillImportRequest {
  mode: "preview" | "add";
  source: SkillImportSource;
  pick?: Array<{ slug: string; fingerprint: string }>;
  shared?: boolean;
}

export interface SkillImportPreview {
  via: "upload" | "connection" | "public";
  skills: Array<
    Omit<SkillImportBundle, "files"> & {
      files: Array<{ path: string; size: number }>;
      fingerprint: string;
    }
  >;
  skipped: SkillImportResult["skipped"];
}

export interface SkillImportAdded {
  id: string;
  slug: string;
  name: string;
  path: string;
  files: number;
}
