const EMOJI_TONE_MODIFIERS = {
  light: "\u{1F3FB}",
  "medium-light": "\u{1F3FC}",
  medium: "\u{1F3FD}",
  "medium-dark": "\u{1F3FE}",
  dark: "\u{1F3FF}",
} as const;

export type ComposeEmojiTone = "none" | keyof typeof EMOJI_TONE_MODIFIERS;

const TONEABLE_EMOJI = new Set([
  "👋",
  "👍",
  "👎",
  "👏",
  "🙏",
  "💪",
  "👉",
  "✋",
  "🤷",
]);

export function applyComposeEmojiTone(
  value: string,
  tone: ComposeEmojiTone,
): string {
  if (tone === "none" || !TONEABLE_EMOJI.has(value)) return value;
  return value + EMOJI_TONE_MODIFIERS[tone];
}
