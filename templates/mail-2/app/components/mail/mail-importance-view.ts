import type { MailImportanceOutput } from "../../../shared/mail-importance";

type Item = { threadId: string; accountEmail?: string };
export function importanceView<T extends Item>(
  items: readonly T[],
  scores: ReadonlyMap<string, number>,
  highOnly: boolean,
): T[] {
  return items
    .map((item, index) => ({ item, index, score: scores.get(item.threadId) }))
    .filter(({ score }) => !highOnly || score === undefined || score >= 0.5)
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.index - b.index)
    .map(({ item }) => item);
}
export async function loadImportanceScores(
  accountEmail: string,
  threadIds: readonly string[],
  request: (input: {
    accountEmail: string;
    threadIds: string[];
  }) => Promise<MailImportanceOutput>,
  stillCurrent: () => boolean,
) {
  const scores = new Map<string, number>();
  const ids = [...new Set(threadIds)];
  for (let start = 0; start < ids.length; start += 50) {
    if (!stillCurrent()) return null;
    const batch = ids.slice(start, start + 50);
    const result = await request({ accountEmail, threadIds: batch });
    if (!stillCurrent()) return null;
    if (result.accountEmail.toLowerCase() !== accountEmail.toLowerCase())
      throw Error("importance_account_mismatch");
    for (const score of result.scores) {
      if (
        !batch.includes(score.emailId) ||
        score.accountEmail.toLowerCase() !== accountEmail.toLowerCase() ||
        !Number.isFinite(score.score) ||
        score.score < 0 ||
        score.score > 1 ||
        scores.has(score.emailId)
      )
        throw Error("importance_response_invalid");
      scores.set(score.emailId, score.score);
    }
  }
  return { scores, unscored: ids.length - scores.size };
}
