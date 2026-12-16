export type MentionableBot = { handle: string; name: string };

export function typedBotMention(textBeforeCaret: string): string | null {
  const match = /(?:^|\s)@([a-z0-9_-]{0,32})$/i.exec(textBeforeCaret);
  // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
  return match ? (match[1] ?? "").toLowerCase() : null;
}

export function matchBots<Bot extends MentionableBot>(
  bots: readonly Bot[],
  query: string,
): Bot[] {
  const needle = query.toLowerCase();
  return bots.filter(
    (bot) =>
      bot.handle.toLowerCase().startsWith(needle) ||
      bot.name.toLowerCase().startsWith(needle),
  );
}
