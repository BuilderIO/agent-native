// @effect-diagnostics nodeBuiltinImport:off -- Isolated Ghostty profile sync and single-use draft handoff run inside Electron main.
// @effect-diagnostics globalDate:off -- Local single-use draft handoff TTL uses wall-clock timestamps.
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import {
  GHOSTTY_DRAFT_TTL_MS,
  MAX_GHOSTTY_DRAFT_FILE_BYTES,
  MAX_GHOSTTY_PENDING_DRAFTS,
  MAX_GHOSTTY_REQUEST_CHARS,
  MAX_GHOSTTY_SELECTED_ERROR_CHARS,
  formatGhosttyDraftPrompt,
  hasEnabledGhosttyAgentMod,
  isAllowedGhosttyDesktopScheme,
  isValidGhosttyDraftId,
  normalizeGhosttyExitCode,
  parseAndValidateGhosttyDraftRecord,
  parseGhosttyDraftDeepLink,
  redactSensitiveTerminalText,
  sanitizeGhosttyCwd,
  type ConsumedGhosttyDraft,
  type GhosttyAgentModId,
  type GhosttyDraftConsumeResult,
  type GhosttyDraftRecord,
} from "./GhosttyAgentProtocol.ts";

export {
  GHOSTTY_AGENT_MOD_IDS,
  GHOSTTY_AGENT_MOD_SPECS,
  GHOSTTY_DRAFT_TTL_MS,
  GHOSTTY_HUD_SHORTCUT_FIX_ERROR,
  GHOSTTY_HUD_SHORTCUT_NATURAL_LANGUAGE,
  MAX_GHOSTTY_DRAFT_PROMPT_CHARS,
  MAX_GHOSTTY_PENDING_DRAFTS,
  buildGhosttyDraftDeepLink,
  formatGhosttyDraftPrompt,
  parseGhosttyDraftDeepLink,
  redactSensitiveTerminalText,
  sanitizeGhosttyInsertCommand,
  type ConsumedGhosttyDraft,
  type GhosttyAgentModId,
  type GhosttyDraftConsumeResult,
  type GhosttyDraftRecord,
} from "./GhosttyAgentProtocol.ts";

export interface WriteGhosttyDraftInput {
  readonly mode: GhosttyAgentModId;
  readonly cwd: string;
  readonly request: string;
  readonly selectedError?: string | null | undefined;
  readonly exitCode?: number | null | undefined;
  readonly reviewed: true;
  readonly nowMs?: number | undefined;
  readonly draftId?: string | undefined;
}

function assertSafeConfigPath(profileDir: string): void {
  if (/[\r\n\0]/.test(profileDir)) {
    throw new Error(
      "Ghostty profile path cannot contain control or newline characters.",
    );
  }
}

export function ghosttyAgentDraftsDir(profileDir: string): string {
  return NodePath.join(profileDir, "drafts");
}

export function resolveGhosttyDesktopScheme(
  baseEnv: NodeJS.ProcessEnv = process.env,
  overrideScheme?: string,
): string {
  const candidates = [overrideScheme, baseEnv.AGENT_NATIVE_DESKTOP_SCHEME];
  for (const candidate of candidates) {
    const normalized = candidate?.trim().toLowerCase();
    if (normalized && isAllowedGhosttyDesktopScheme(normalized)) {
      return normalized;
    }
  }
  if (baseEnv.AGENT_NATIVE_PROOF_MODE === "1") return "agent-native-proof";
  if (baseEnv.VITE_DEV_SERVER_URL) return "t3code-dev";
  return "t3code";
}

export function enabledGhosttyAgentModes(
  enabledMods: Iterable<string> | undefined,
): readonly GhosttyAgentModId[] {
  if (!enabledMods) return [];
  const modes: GhosttyAgentModId[] = [];
  for (const modId of enabledMods) {
    if (
      (modId === "natural-language-terminal" || modId === "fix-this-error") &&
      !modes.includes(modId)
    ) {
      modes.push(modId);
    }
  }
  return modes;
}

async function ensureRealDirectory(
  dirPath: string,
): Promise<"dir" | "missing"> {
  try {
    const stat = await NodeFSP.lstat(dirPath);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new Error(`Expected real directory at ${dirPath}.`);
    }
    return "dir";
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code === "ENOENT")
      return "missing";
    throw error;
  }
}

/** Removes any legacy ZDOTDIR / fish / bash shell integration files from earlier Ghostty mods. */
async function removeLegacyGhosttyShellFiles(
  profileDir: string,
): Promise<void> {
  await Promise.all([
    NodeFSP.rm(NodePath.join(profileDir, "bin", "an-ghostty-agent.sh"), {
      force: true,
    }).catch(() => {}),
    NodeFSP.rm(NodePath.join(profileDir, "bin", "an-ghostty-agent.cjs"), {
      force: true,
    }).catch(() => {}),
    NodeFSP.rm(NodePath.join(profileDir, "shell"), {
      recursive: true,
      force: true,
    }).catch(() => {}),
  ]);
}

export async function sweepExpiredGhosttyDrafts(
  profileDir: string,
  nowMs: number = Date.now(),
): Promise<number> {
  const draftsDir = ghosttyAgentDraftsDir(profileDir);
  let state: "dir" | "missing";
  try {
    state = await ensureRealDirectory(draftsDir);
    // coercion-ok: Cleanup counts only removed expired drafts and skips inaccessible directories.
  } catch {
    return 0;
  }
  if (state === "missing") return 0;

  let removed = 0;
  const names = await NodeFSP.readdir(draftsDir).catch(() => [] as string[]);
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    const fullPath = NodePath.join(draftsDir, name);
    try {
      const stat = await NodeFSP.lstat(fullPath);
      if (stat.isSymbolicLink() || !stat.isFile()) continue;
      let shouldRemove = stat.size > MAX_GHOSTTY_DRAFT_FILE_BYTES;
      if (!shouldRemove) {
        const raw = await NodeFSP.readFile(fullPath, "utf8");
        const parsed = JSON.parse(raw) as {
          expiresAt?: unknown;
          createdAt?: unknown;
        };
        if (
          typeof parsed.expiresAt !== "number" ||
          typeof parsed.createdAt !== "number" ||
          nowMs > parsed.expiresAt ||
          nowMs - parsed.createdAt > GHOSTTY_DRAFT_TTL_MS ||
          parsed.createdAt > nowMs + 60_000
        ) {
          shouldRemove = true;
        }
      }
      if (shouldRemove) {
        await NodeFSP.rm(fullPath, { force: true });
        removed += 1;
      }
    } catch {
      await NodeFSP.rm(fullPath, { force: true }).catch(() => {});
      removed += 1;
    }
  }
  return removed;
}

export async function syncGhosttyAgentMods(
  profileDir: string,
  enabledMods: ReadonlySet<string>,
): Promise<void> {
  assertSafeConfigPath(profileDir);
  await removeLegacyGhosttyShellFiles(profileDir);
  if (!hasEnabledGhosttyAgentMod(enabledMods)) {
    await NodeFSP.rm(ghosttyAgentDraftsDir(profileDir), {
      recursive: true,
      force: true,
    }).catch(() => {});
    return;
  }
  await NodeFSP.mkdir(ghosttyAgentDraftsDir(profileDir), {
    recursive: true,
    mode: 0o700,
  });
  await sweepExpiredGhosttyDrafts(profileDir);
}

export async function cleanupGhosttyAgentMods(
  profileDir: string,
): Promise<void> {
  await Promise.all([
    removeLegacyGhosttyShellFiles(profileDir),
    NodeFSP.rm(ghosttyAgentDraftsDir(profileDir), {
      recursive: true,
      force: true,
    }).catch(() => {}),
  ]);
}

export async function writeGhosttyDraftFile(
  profileDir: string,
  input: WriteGhosttyDraftInput,
): Promise<GhosttyDraftRecord> {
  const reviewed: unknown = input.reviewed;
  if (reviewed !== true) {
    throw new Error(
      "Ghostty drafts must be explicitly reviewed before staging.",
    );
  }
  const draftId = input.draftId ?? NodeCrypto.randomBytes(16).toString("hex");
  if (!isValidGhosttyDraftId(draftId)) {
    throw new Error(
      "Ghostty draft id must be a 32-character lowercase hex token.",
    );
  }
  const nowMs = input.nowMs ?? Date.now();
  const cleanCwd = sanitizeGhosttyCwd(input.cwd);
  const cleanRequest = redactSensitiveTerminalText(input.request);
  const request = cleanRequest.text.slice(0, MAX_GHOSTTY_REQUEST_CHARS);
  const cleanError =
    input.selectedError === undefined || input.selectedError === null
      ? null
      : redactSensitiveTerminalText(input.selectedError);
  const selectedError =
    cleanError && cleanError.text.length > 0
      ? cleanError.text.slice(0, MAX_GHOSTTY_SELECTED_ERROR_CHARS)
      : null;
  if (!request && !selectedError) {
    throw new Error(
      "Ghostty draft requires either a request or selected error context.",
    );
  }

  const draftsDir = ghosttyAgentDraftsDir(profileDir);
  if ((await ensureRealDirectory(draftsDir)) === "missing") {
    await NodeFSP.mkdir(draftsDir, { recursive: true, mode: 0o700 });
  }
  await sweepExpiredGhosttyDrafts(profileDir, nowMs);

  const existing = (
    await NodeFSP.readdir(draftsDir).catch(() => [] as string[])
  ).filter((name) => name.endsWith(".json"));
  if (existing.length >= MAX_GHOSTTY_PENDING_DRAFTS) {
    const dated = await Promise.all(
      existing.map(async (name) => {
        const full = NodePath.join(draftsDir, name);
        const stat = await NodeFSP.lstat(full).catch(
          (error: NodeJS.ErrnoException) => {
            if (error.code !== "ENOENT") throw error;
            return null;
          },
        );
        return stat?.isFile() && !stat.isSymbolicLink()
          ? { full, mtimeMs: stat.mtimeMs }
          : null;
      }),
    );
    const ordered = dated
      .filter(
        (entry): entry is { readonly full: string; readonly mtimeMs: number } =>
          entry !== null,
      )
      .sort((a, b) => a.mtimeMs - b.mtimeMs);
    const excess = ordered.length - MAX_GHOSTTY_PENDING_DRAFTS + 1;
    for (let i = 0; i < excess; i += 1) {
      const oldest = ordered[i];
      if (oldest)
        await NodeFSP.rm(oldest.full, { force: true }).catch(() => {});
    }
  }

  const record: GhosttyDraftRecord = {
    version: 1,
    draftId,
    mode: input.mode,
    reviewed: true,
    autoSend: false,
    autoRun: false,
    createdAt: nowMs,
    expiresAt: nowMs + GHOSTTY_DRAFT_TTL_MS,
    cwd: cleanCwd.text,
    request,
    selectedError,
    exitCode: normalizeGhosttyExitCode(input.exitCode),
    redactedCount:
      cleanCwd.redactedCount +
      cleanRequest.redactedCount +
      (cleanError?.redactedCount ?? 0),
  };

  const targetPath = NodePath.join(draftsDir, `${draftId}.json`);
  const tempPath = NodePath.join(
    draftsDir,
    `.${draftId}.${NodeCrypto.randomBytes(6).toString("hex")}.tmp`,
  );
  await NodeFSP.writeFile(tempPath, `${JSON.stringify(record)}\n`, {
    mode: 0o600,
  });
  try {
    await NodeFSP.rename(tempPath, targetPath);
  } catch (error) {
    await NodeFSP.rm(tempPath, { force: true }).catch(() => {});
    throw error;
  }
  return record;
}

export async function consumeGhosttyDraft(
  profileDir: string,
  draftId: string,
  nowMs: number = Date.now(),
): Promise<GhosttyDraftConsumeResult> {
  if (!isValidGhosttyDraftId(draftId)) {
    return { ok: false, reason: "invalid-id" };
  }

  const draftsDir = ghosttyAgentDraftsDir(profileDir);
  let dirState: "dir" | "missing";
  try {
    dirState = await ensureRealDirectory(draftsDir);
  } catch {
    return { ok: false, reason: "invalid-payload" };
  }
  if (dirState === "missing") {
    return { ok: false, reason: "not-found" };
  }

  // Claim the file before reading so concurrent deliveries cannot both open a composer.
  const source = NodePath.join(draftsDir, draftId + ".json");
  const claimed = NodePath.join(
    draftsDir,
    "." + NodeCrypto.randomUUID() + ".json",
  );
  try {
    await NodeFSP.rename(source, claimed);
  } catch (error) {
    return {
      ok: false,
      reason:
        (error as NodeJS.ErrnoException).code === "ENOENT"
          ? "not-found"
          : "invalid-payload",
    };
  }
  let rawText: string;
  try {
    await using handle = await NodeFSP.open(
      claimed,
      NodeFS.constants.O_RDONLY |
        NodeFS.constants.O_NOFOLLOW |
        NodeFS.constants.O_NONBLOCK,
    );
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > MAX_GHOSTTY_DRAFT_FILE_BYTES) {
      return { ok: false, reason: "invalid-payload" };
    }
    rawText = await handle.readFile("utf8");
  } catch {
    return { ok: false, reason: "invalid-payload" };
  } finally {
    await NodeFSP.unlink(claimed).catch(() => {});
  }
  await sweepExpiredGhosttyDrafts(profileDir, nowMs).catch(() => {});

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, reason: "invalid-payload" };
  }

  const validated = parseAndValidateGhosttyDraftRecord(parsed, draftId, nowMs);
  if (!validated.ok) {
    return validated;
  }

  const { record } = validated;
  const prompt = formatGhosttyDraftPrompt({
    mode: record.mode,
    cwd: record.cwd,
    request: record.request,
    selectedError: record.selectedError,
    exitCode: record.exitCode,
    redactedCount: record.redactedCount,
  });

  const draft: ConsumedGhosttyDraft = {
    version: 1,
    draftId: record.draftId,
    mode: record.mode,
    prompt,
    cwd: record.cwd,
    request: record.request,
    selectedError: record.selectedError,
    exitCode: record.exitCode,
    redactedCount: record.redactedCount,
    createdAt: record.createdAt,
    autoSend: false,
    autoRun: false,
  };
  return { ok: true, draft };
}

export async function resolveGhosttyDraftDeepLink(
  rawUrl: string,
  profileDir: string,
  nowMs: number = Date.now(),
): Promise<GhosttyDraftConsumeResult | null> {
  const parsed = parseGhosttyDraftDeepLink(rawUrl);
  if (!parsed) return null;
  return consumeGhosttyDraft(profileDir, parsed.draftId, nowMs);
}
