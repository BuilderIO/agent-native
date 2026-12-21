export interface InstalledMod {
  readonly id: string;
  readonly commitSha: string;
  readonly subject: string;
  readonly appliedAt: string;
}

const MOD_TRAILER_LINE =
  /^Mod:\s*([a-z0-9-]+(?:\/[a-z0-9-]+)?(?:@[A-Za-z0-9._-]+)?)\s*$/i;
const REVERT_LINE = /^This reverts commit ([0-9a-f]{7,40})\.?$/i;
const RESTORED_LINE = /^Restored-To: (original|[0-9a-f]{40})$/im;

/**
 * Parses `git log --format=%H%x1f%aI%x1f%s%x1f%b%x1e origin/main..HEAD` into active mods.
 * Reverted commits, and commits a later `Restored-To` skips over, no longer count. A restore
 * target a rebase rewrote is ignored rather than hiding every older mod.
 */
export function parseInstalledModsFromGitLog(
  stdout: string,
): readonly InstalledMod[] {
  const rawRecords = stdout
    .split("\u001e")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  const commits = rawRecords
    .map((entry) => {
      const [commitSha = "", appliedAt = "", subject = "", body = ""] =
        entry.split("\u001f");
      return {
        commitSha: commitSha.trim(),
        appliedAt: appliedAt.trim(),
        subject: subject.trim(),
        body,
      };
    })
    .filter((commit) => commit.commitSha.length >= 7);

  // `git log` returns newest first; track reverted commit SHAs seen so far.
  const revertedShas = new Set<string>();
  // Rebase rewrites SHAs. Two saves of the same recipe still have distinct instance IDs.
  const revertedInstances = new Set<string>();
  const installed: InstalledMod[] = [];
  const known = new Set(
    commits.map((commit) => commit.commitSha.toLowerCase()),
  );
  // Set while walking past commits a restore undid. Original is never in the log, so all stop.
  let restoredTo: string | undefined;

  for (const commit of commits) {
    const sha = commit.commitSha.toLowerCase();
    if (restoredTo && restoredTo !== sha) continue;
    const target = RESTORED_LINE.exec(commit.body)?.[1]?.toLowerCase();
    restoredTo =
      target === "original" || (target && known.has(target))
        ? target
        : undefined;
    const lines = commit.body.split(/\r?\n/);
    for (const line of lines) {
      const removed = /^Reverted-Mod-Instance: ([a-f0-9-]+)$/i.exec(
        line.trim(),
      )?.[1];
      if (removed) revertedInstances.add(removed);
      const revertMatch = REVERT_LINE.exec(line.trim());
      if (revertMatch?.[1]) {
        revertedShas.add(revertMatch[1].toLowerCase());
      }
    }
    const isReverted = [...revertedShas].some(
      (sha) =>
        commit.commitSha.toLowerCase().startsWith(sha) ||
        sha.startsWith(commit.commitSha.toLowerCase()),
    );
    const instance = /^Mod-Instance: ([a-f0-9-]+)$/im.exec(commit.body)?.[1];
    if (isReverted || (instance && revertedInstances.has(instance))) continue;

    for (const line of lines) {
      const modMatch = MOD_TRAILER_LINE.exec(line.trim());
      if (modMatch?.[1]) {
        installed.push({
          id: modMatch[1],
          commitSha: commit.commitSha,
          subject: commit.subject,
          appliedAt: commit.appliedAt,
        });
        break;
      }
    }
  }

  return installed;
}

export function buildCustomCommitMessage(
  appId: string,
  summary: string,
  modTrailer?: string,
): string {
  const headline = `custom(${appId}): ${summary}`;
  return modTrailer ? `${headline}\n\nMod: ${modTrailer}` : headline;
}
