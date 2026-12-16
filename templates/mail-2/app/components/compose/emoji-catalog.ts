/**
 * i18n-raw-literal-disable-file: the `name`/`keywords` fields are locale data
 * (the canonical English catalog), not UI copy rendered directly. The picker
 * resolves an accessible name and search terms per locale through
 * `composeEmojiName` and `searchComposeEmojiInLocale`, which overlay the
 * translations in `emoji-catalog-locales.ts`. The raw visible-literal scan,
 * which expects UI copy to call `t(...)`, does not model that data flow.
 *
 * A small emoji catalog for the composer picker.
 *
 * Emoji are Unicode characters, not image assets: the catalog below is our own
 * short list of common emoji with our own shortcodes and search keywords. It is
 * intentionally a subset, so the picker stays a small client-side surface instead
 * of shipping the full Unicode dataset.
 */

import { localizedComposeEmoji } from "./emoji-catalog-locales";

export const COMPOSE_EMOJI_CATEGORIES = [
  "smileys",
  "people",
  "animals",
  "food",
  "activities",
  "travel",
  "objects",
  "symbols",
] as const;

export type ComposeEmojiCategory = (typeof COMPOSE_EMOJI_CATEGORIES)[number];

export interface ComposeEmoji {
  /** Stable id: the shortcode without the surrounding colons. */
  id: string;
  /** The rendered Unicode character inserted into the draft. */
  value: string;
  /** Human-readable name, used as the accessible name of each option. */
  name: string;
  /** Extra search words, space separated. */
  keywords: string;
  category: ComposeEmojiCategory;
}

export const COMPOSE_EMOJI: readonly ComposeEmoji[] = [
  {
    id: "smile",
    value: "😄",
    name: "Grinning face with smiling eyes",
    keywords: "happy joy grin",
    category: "smileys",
  },
  {
    id: "smiley",
    value: "😃",
    name: "Grinning face with big eyes",
    keywords: "happy joy",
    category: "smileys",
  },
  {
    id: "grin",
    value: "😁",
    name: "Beaming face",
    keywords: "happy teeth",
    category: "smileys",
  },
  {
    id: "laughing",
    value: "😆",
    name: "Laughing face",
    keywords: "haha lol",
    category: "smileys",
  },
  {
    id: "joy",
    value: "😂",
    name: "Face with tears of joy",
    keywords: "laugh cry lol",
    category: "smileys",
  },
  {
    id: "wink",
    value: "😉",
    name: "Winking face",
    keywords: "flirt joke",
    category: "smileys",
  },
  {
    id: "blush",
    value: "😊",
    name: "Smiling face with smiling eyes",
    keywords: "happy shy",
    category: "smileys",
  },
  {
    id: "heart-eyes",
    value: "😍",
    name: "Smiling face with heart-eyes",
    keywords: "love adore",
    category: "smileys",
  },
  {
    id: "thinking",
    value: "🤔",
    name: "Thinking face",
    keywords: "hmm ponder",
    category: "smileys",
  },
  {
    id: "neutral",
    value: "😐",
    name: "Neutral face",
    keywords: "meh blank",
    category: "smileys",
  },
  {
    id: "frown",
    value: "🙁",
    name: "Slightly frowning face",
    keywords: "sad",
    category: "smileys",
  },
  {
    id: "cry",
    value: "😢",
    name: "Crying face",
    keywords: "sad tear",
    category: "smileys",
  },
  {
    id: "sob",
    value: "😭",
    name: "Loudly crying face",
    keywords: "sad tears",
    category: "smileys",
  },
  {
    id: "angry",
    value: "😠",
    name: "Angry face",
    keywords: "mad",
    category: "smileys",
  },
  {
    id: "party",
    value: "🥳",
    name: "Partying face",
    keywords: "celebrate birthday",
    category: "smileys",
  },
  {
    id: "cool",
    value: "😎",
    name: "Smiling face with sunglasses",
    keywords: "cool sunny",
    category: "smileys",
  },

  {
    id: "wave",
    value: "👋",
    name: "Waving hand",
    keywords: "hello bye hi",
    category: "people",
  },
  {
    id: "thumbsup",
    value: "👍",
    name: "Thumbs up",
    keywords: "yes ok approve",
    category: "people",
  },
  {
    id: "thumbsdown",
    value: "👎",
    name: "Thumbs down",
    keywords: "no disapprove",
    category: "people",
  },
  {
    id: "clap",
    value: "👏",
    name: "Clapping hands",
    keywords: "applause bravo",
    category: "people",
  },
  {
    id: "pray",
    value: "🙏",
    name: "Folded hands",
    keywords: "please thanks",
    category: "people",
  },
  {
    id: "muscle",
    value: "💪",
    name: "Flexed biceps",
    keywords: "strong",
    category: "people",
  },
  {
    id: "point-right",
    value: "👉",
    name: "Backhand index pointing right",
    keywords: "arrow look",
    category: "people",
  },
  {
    id: "raised-hand",
    value: "✋",
    name: "Raised hand",
    keywords: "stop high five",
    category: "people",
  },
  {
    id: "eyes",
    value: "👀",
    name: "Eyes",
    keywords: "look watch",
    category: "people",
  },
  {
    id: "shrug",
    value: "🤷",
    name: "Person shrugging",
    keywords: "dunno whatever",
    category: "people",
  },

  {
    id: "heart",
    value: "❤️",
    name: "Red heart",
    keywords: "love",
    category: "symbols",
  },
  {
    id: "yellow-heart",
    value: "💛",
    name: "Yellow heart",
    keywords: "love friend",
    category: "symbols",
  },
  {
    id: "fire",
    value: "🔥",
    name: "Fire",
    keywords: "hot lit",
    category: "symbols",
  },
  {
    id: "star",
    value: "⭐",
    name: "Star",
    keywords: "favourite",
    category: "symbols",
  },
  {
    id: "sparkles",
    value: "✨",
    name: "Sparkles",
    keywords: "new magic",
    category: "symbols",
  },
  {
    id: "check",
    value: "✅",
    name: "Check mark button",
    keywords: "done yes tick",
    category: "symbols",
  },
  {
    id: "cross",
    value: "❌",
    name: "Cross mark",
    keywords: "no wrong",
    category: "symbols",
  },
  {
    id: "warning",
    value: "⚠️",
    name: "Warning",
    keywords: "careful alert",
    category: "symbols",
  },
  {
    id: "question",
    value: "❓",
    name: "Question mark",
    keywords: "help ask",
    category: "symbols",
  },
  {
    id: "exclamation",
    value: "❗",
    name: "Exclamation mark",
    keywords: "important",
    category: "symbols",
  },
  {
    id: "rocket",
    value: "🚀",
    name: "Rocket",
    keywords: "launch ship fast",
    category: "travel",
  },
  {
    id: "tada",
    value: "🎉",
    name: "Party popper",
    keywords: "celebrate congrats",
    category: "activities",
  },
  {
    id: "trophy",
    value: "🏆",
    name: "Trophy",
    keywords: "win award",
    category: "activities",
  },
  {
    id: "soccer",
    value: "⚽",
    name: "Soccer ball",
    keywords: "sport football",
    category: "activities",
  },
  {
    id: "guitar",
    value: "🎸",
    name: "Guitar",
    keywords: "music",
    category: "activities",
  },
  {
    id: "art",
    value: "🎨",
    name: "Artist palette",
    keywords: "paint design",
    category: "activities",
  },
  {
    id: "clapper",
    value: "🎬",
    name: "Clapper board",
    keywords: "movie film",
    category: "activities",
  },
  {
    id: "gift",
    value: "🎁",
    name: "Wrapped gift",
    keywords: "present birthday",
    category: "objects",
  },
  {
    id: "bulb",
    value: "💡",
    name: "Light bulb",
    keywords: "idea",
    category: "objects",
  },
  {
    id: "link",
    value: "🔗",
    name: "Link",
    keywords: "chain url",
    category: "objects",
  },
  {
    id: "calendar",
    value: "📅",
    name: "Calendar",
    keywords: "date schedule",
    category: "objects",
  },
  {
    id: "mail",
    value: "✉️",
    name: "Envelope",
    keywords: "email letter",
    category: "objects",
  },
  {
    id: "paperclip",
    value: "📎",
    name: "Paperclip",
    keywords: "attach",
    category: "objects",
  },
  {
    id: "pencil",
    value: "✏️",
    name: "Pencil",
    keywords: "edit write",
    category: "objects",
  },
  {
    id: "memo",
    value: "📝",
    name: "Memo",
    keywords: "note write",
    category: "objects",
  },
  {
    id: "phone",
    value: "📞",
    name: "Telephone receiver",
    keywords: "call",
    category: "objects",
  },
  {
    id: "laptop",
    value: "💻",
    name: "Laptop",
    keywords: "computer work",
    category: "objects",
  },
  {
    id: "coffee",
    value: "☕",
    name: "Hot beverage",
    keywords: "coffee tea drink",
    category: "food",
  },
  {
    id: "beer",
    value: "🍻",
    name: "Clinking beer mugs",
    keywords: "cheers drink",
    category: "food",
  },
  {
    id: "pizza",
    value: "🍕",
    name: "Pizza",
    keywords: "food",
    category: "food",
  },
  {
    id: "cake",
    value: "🍰",
    name: "Shortcake",
    keywords: "dessert birthday",
    category: "food",
  },
  {
    id: "apple",
    value: "🍎",
    name: "Red apple",
    keywords: "fruit",
    category: "food",
  },
  {
    id: "sun",
    value: "☀️",
    name: "Sun",
    keywords: "sunny weather",
    category: "travel",
  },
  {
    id: "moon",
    value: "🌙",
    name: "Crescent moon",
    keywords: "night",
    category: "travel",
  },
  {
    id: "cloud",
    value: "☁️",
    name: "Cloud",
    keywords: "weather",
    category: "travel",
  },
  {
    id: "rainbow",
    value: "🌈",
    name: "Rainbow",
    keywords: "weather pride",
    category: "travel",
  },
  {
    id: "cat",
    value: "🐱",
    name: "Cat face",
    keywords: "animal pet",
    category: "animals",
  },
  {
    id: "dog",
    value: "🐶",
    name: "Dog face",
    keywords: "animal pet",
    category: "animals",
  },
  {
    id: "panda",
    value: "🐼",
    name: "Panda",
    keywords: "animal",
    category: "animals",
  },
  {
    id: "bug",
    value: "🐛",
    name: "Bug",
    keywords: "insect issue",
    category: "animals",
  },
  {
    id: "tree",
    value: "🌳",
    name: "Deciduous tree",
    keywords: "plant nature",
    category: "animals",
  },
  {
    id: "flower",
    value: "🌸",
    name: "Cherry blossom",
    keywords: "plant spring",
    category: "animals",
  },
];

/**
 * Locale-aware search haystack for an entry. The canonical English id, name
 * and keywords always match, plus the localized name and keywords when the
 * locale has a translation, so a search term in the user's language finds the
 * emoji without regressing the English index.
 */
function localeHaystack(emoji: ComposeEmoji, locale?: string): string {
  const localized = locale
    ? localizedComposeEmoji(locale, emoji.id)
    : undefined;
  return [
    emoji.id,
    emoji.name,
    emoji.keywords,
    localized?.name,
    localized?.keywords,
  ]
    .filter((part): part is string => Boolean(part))
    .join(" ")
    .toLocaleLowerCase();
}

function haystack(emoji: ComposeEmoji): string {
  return `${emoji.id} ${emoji.name} ${emoji.keywords}`.toLocaleLowerCase();
}

/** The accessible name for an entry in the given locale, English fallback. */
export function composeEmojiName(emoji: ComposeEmoji, locale?: string): string {
  if (!locale) return emoji.name;
  return localizedComposeEmoji(locale, emoji.id)?.name ?? emoji.name;
}

/**
 * Filter the catalog by a free-text query. An empty query returns the whole
 * catalog. Results keep the catalog order (roughly by category) so the picker
 * is stable across keystrokes.
 */
export function searchComposeEmoji(
  query: string,
  limit = Number.POSITIVE_INFINITY,
): ComposeEmoji[] {
  const normalized = query.trim().toLocaleLowerCase();
  const source = COMPOSE_EMOJI;
  const matches =
    normalized === ""
      ? [...source]
      : source.filter((emoji) => haystack(emoji).includes(normalized));
  return matches.slice(0, Math.max(0, limit));
}

export function composeEmojiById(id: string): ComposeEmoji | undefined {
  return COMPOSE_EMOJI.find((emoji) => emoji.id === id);
}

/**
 * Filter the catalog by a free-text query in the user's locale. Matching uses
 * the canonical English fields plus the localized name and keywords when
 * present. An empty query returns the whole catalog, in stable catalog order.
 */
export function searchComposeEmojiInLocale(
  query: string,
  locale?: string,
  limit = Number.POSITIVE_INFINITY,
): ComposeEmoji[] {
  const normalized = query.trim().toLocaleLowerCase();
  const source = COMPOSE_EMOJI;
  const matches =
    normalized === ""
      ? [...source]
      : source.filter((emoji) =>
          localeHaystack(emoji, locale).includes(normalized),
        );
  return matches.slice(0, Math.max(0, limit));
}
