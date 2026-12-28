// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const claudeWorkspaceSummary =
  "In a separate test with scripted replies, Claude Code took about half as long to read or edit batches of files in T3 Code as it did in a terminal. Searches were close, with the terminal slightly ahead.";

export const claudeWorkspaceMethod =
  "We timed Claude Code 2.1.355 in T3 Code Beta 0.1.17 and directly in a terminal on December 28. Editing 40 files took 3.10 vs 6.06 seconds, reading 200 files took 7.40 vs 15.52 seconds and searching for 100 phrases took 4.17 vs 3.95 seconds. These are medians of three runs per job on the same Mac, with the wait for scripted replies subtracted. This separate test measures client overhead and doesn’t affect the grades.";

export const claudeWorkspaceEvidence =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/coding-agents/t3-claude.md";
