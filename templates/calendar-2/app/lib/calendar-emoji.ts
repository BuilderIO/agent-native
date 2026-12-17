/**
 * Provider-free emoji catalog for the calendar emoji picker.
 *
 * The list is our own curated set of unicode emoji with our own search
 * keywords; no original asset, icon font or provider data is used. Emoji that
 * support the Fitzpatrick modifiers declare `skinTone: true`, and the picker
 * renders the selected tone by appending the matching modifier code point.
 */

export type CalendarEmojiCategoryId =
  | "people"
  | "animals"
  | "food"
  | "activities"
  | "travel"
  | "objects"
  | "symbols"
  | "flags";

export type CalendarEmojiSkinTone =
  | "default"
  | "light"
  | "medium-light"
  | "medium"
  | "medium-dark"
  | "dark";

export interface CalendarEmojiEntry {
  emoji: string;
  name: string;
  keywords: readonly string[];
  category: CalendarEmojiCategoryId;
  skinTone: boolean;
}

export interface CalendarEmojiCategory {
  id: CalendarEmojiCategoryId;
  /** i18n key for the visible section title. */
  labelKey: string;
  footerLabelKey: string;
  entries: readonly CalendarEmojiEntry[];
}

export const CALENDAR_EMOJI_SKIN_TONES: readonly CalendarEmojiSkinTone[] = [
  "default",
  "light",
  "medium-light",
  "medium",
  "medium-dark",
  "dark",
];

const SKIN_TONE_MODIFIERS: Record<CalendarEmojiSkinTone, string> = {
  default: "",
  light: "\u{1F3FB}",
  "medium-light": "\u{1F3FC}",
  medium: "\u{1F3FD}",
  "medium-dark": "\u{1F3FE}",
  dark: "\u{1F3FF}",
};

function entry(
  emoji: string,
  name: string,
  keywords: string,
  category: CalendarEmojiCategoryId,
  skinTone = false,
): CalendarEmojiEntry {
  return {
    emoji,
    name,
    keywords: keywords.split(" ").filter(Boolean),
    category,
    skinTone,
  };
}

export const CALENDAR_EMOJI_CATEGORIES: readonly CalendarEmojiCategory[] = [
  {
    id: "people",
    labelKey: "calendarStudio.emojiPicker.sectionPeople",
    footerLabelKey: "calendarStudio.emojiPicker.footerPeople",
    entries: [
      entry("😀", "grinning face", "smile happy grin", "people"),
      entry("😄", "grinning face with smiling eyes", "smile happy", "people"),
      entry("😁", "beaming face", "grin happy smile", "people"),
      entry("😂", "face with tears of joy", "laugh cry funny", "people"),
      entry("🤣", "rolling on the floor laughing", "laugh funny", "people"),
      entry("😊", "smiling face with smiling eyes", "blush happy", "people"),
      entry("🙂", "slightly smiling face", "smile", "people"),
      entry("😉", "winking face", "wink", "people"),
      entry("😍", "smiling face with heart eyes", "love heart", "people"),
      entry("🥰", "smiling face with hearts", "love affection", "people"),
      entry("😎", "smiling face with sunglasses", "cool", "people"),
      entry("🤔", "thinking face", "think", "people"),
      entry("🙃", "upside down face", "silly", "people"),
      entry("😴", "sleeping face", "sleep tired", "people"),
      entry("🤯", "exploding head", "shock mind blown", "people"),
      entry("🥳", "partying face", "party celebrate", "people"),
      entry("😢", "crying face", "sad tear", "people"),
      entry("😭", "loudly crying face", "sad sob", "people"),
      entry("😅", "grinning face with sweat", "relief sweat", "people"),
      entry("🤗", "hugging face", "hug", "people"),
      entry("🙏", "folded hands", "please thanks pray", "people", true),
      entry("👏", "clapping hands", "applause clap", "people", true),
      entry("👍", "thumbs up", "approve like yes", "people", true),
      entry("👎", "thumbs down", "disapprove no", "people", true),
      entry("👋", "waving hand", "wave hello bye", "people", true),
      entry("🤝", "handshake", "deal agreement", "people", true),
      entry("💪", "flexed biceps", "strong muscle", "people", true),
      entry("🙌", "raising hands", "celebrate yay", "people", true),
      entry("✋", "raised hand", "stop high five", "people", true),
      entry("🤞", "crossed fingers", "luck hope", "people", true),
      entry("🧑", "person", "human", "people", true),
      entry("👩", "woman", "female", "people", true),
      entry("👨", "man", "male", "people", true),
      entry("🧓", "older person", "senior", "people", true),
      entry("👶", "baby", "child", "people", true),
    ],
  },
  {
    id: "animals",
    labelKey: "calendarStudio.emojiPicker.sectionAnimals",
    footerLabelKey: "calendarStudio.emojiPicker.footerAnimals",
    entries: [
      entry("🐶", "dog face", "puppy pet", "animals"),
      entry("🐱", "cat face", "kitten pet", "animals"),
      entry("🐭", "mouse face", "rodent", "animals"),
      entry("🐹", "hamster", "pet", "animals"),
      entry("🐰", "rabbit face", "bunny", "animals"),
      entry("🦊", "fox", "animal", "animals"),
      entry("🐻", "bear", "animal", "animals"),
      entry("🐼", "panda", "animal", "animals"),
      entry("🐨", "koala", "animal", "animals"),
      entry("🐯", "tiger face", "animal", "animals"),
      entry("🦁", "lion", "animal", "animals"),
      entry("🐮", "cow face", "animal", "animals"),
      entry("🐷", "pig face", "animal", "animals"),
      entry("🐸", "frog", "animal", "animals"),
      entry("🐵", "monkey face", "animal", "animals"),
      entry("🐔", "chicken", "bird", "animals"),
      entry("🦄", "unicorn", "animal fantasy", "animals"),
      entry("🐝", "honeybee", "insect", "animals"),
      entry("🦋", "butterfly", "insect", "animals"),
      entry("🐢", "turtle", "animal slow", "animals"),
      entry("🐬", "dolphin", "sea animal", "animals"),
      entry("🐳", "whale", "sea animal", "animals"),
      entry("🌵", "cactus", "plant desert", "animals"),
      entry("🌲", "evergreen tree", "plant forest", "animals"),
      entry("🌸", "cherry blossom", "flower plant", "animals"),
      entry("🌻", "sunflower", "flower plant", "animals"),
    ],
  },
  {
    id: "food",
    labelKey: "calendarStudio.emojiPicker.sectionFood",
    footerLabelKey: "calendarStudio.emojiPicker.footerFood",
    entries: [
      entry("🍎", "red apple", "fruit", "food"),
      entry("🍌", "banana", "fruit", "food"),
      entry("🍇", "grapes", "fruit", "food"),
      entry("🍓", "strawberry", "fruit", "food"),
      entry("🍉", "watermelon", "fruit", "food"),
      entry("🍋", "lemon", "fruit", "food"),
      entry("🥑", "avocado", "fruit", "food"),
      entry("🍕", "pizza", "food", "food"),
      entry("🍔", "hamburger", "food burger", "food"),
      entry("🍟", "french fries", "food", "food"),
      entry("🌮", "taco", "food", "food"),
      entry("🍣", "sushi", "food", "food"),
      entry("🍜", "steaming bowl", "ramen noodles", "food"),
      entry("🍩", "doughnut", "donut dessert", "food"),
      entry("🍰", "shortcake", "cake dessert", "food"),
      entry("🎂", "birthday cake", "cake party", "food"),
      entry("🍫", "chocolate bar", "dessert", "food"),
      entry("☕", "hot beverage", "coffee tea", "food"),
      entry("🍵", "teacup without handle", "tea", "food"),
      entry("🥤", "cup with straw", "drink soda", "food"),
    ],
  },
  {
    id: "activities",
    labelKey: "calendarStudio.emojiPicker.sectionActivities",
    footerLabelKey: "calendarStudio.emojiPicker.footerActivities",
    entries: [
      entry("⚽", "soccer ball", "football sport", "activities"),
      entry("🏀", "basketball", "sport", "activities"),
      entry("🏈", "american football", "sport", "activities"),
      entry("⚾", "baseball", "sport", "activities"),
      entry("🎾", "tennis", "sport", "activities"),
      entry("🏐", "volleyball", "sport", "activities"),
      entry("🏓", "ping pong", "sport", "activities"),
      entry("🏸", "badminton", "sport", "activities"),
      entry("🥊", "boxing glove", "sport", "activities"),
      entry("🎯", "direct hit", "target darts", "activities"),
      entry("🎳", "bowling", "sport", "activities"),
      entry("🎮", "video game", "gaming", "activities"),
      entry("🎲", "game die", "dice game", "activities"),
      entry("🎸", "guitar", "music instrument", "activities"),
      entry("🎹", "musical keyboard", "music piano", "activities"),
      entry("🎤", "microphone", "music sing", "activities"),
      entry("🎧", "headphone", "music listen", "activities"),
      entry("🎬", "clapper board", "film movie", "activities"),
      entry("🏆", "trophy", "win award", "activities"),
      entry("🎉", "party popper", "celebrate party", "activities"),
      entry("🎈", "balloon", "party celebrate", "activities"),
      entry("🎁", "wrapped gift", "present birthday", "activities"),
    ],
  },
  {
    id: "travel",
    labelKey: "calendarStudio.emojiPicker.sectionTravel",
    footerLabelKey: "calendarStudio.emojiPicker.footerTravel",
    entries: [
      entry("🚗", "automobile", "car drive", "travel"),
      entry("🚕", "taxi", "car", "travel"),
      entry("🚌", "bus", "transport", "travel"),
      entry("🚑", "ambulance", "emergency", "travel"),
      entry("🚒", "fire engine", "truck", "travel"),
      entry("🚲", "bicycle", "bike cycle", "travel"),
      entry("✈️", "airplane", "flight travel", "travel"),
      entry("🚀", "rocket", "launch space", "travel"),
      entry("🚁", "helicopter", "travel", "travel"),
      entry("⛵", "sailboat", "boat travel", "travel"),
      entry("🏠", "house", "home", "travel"),
      entry("🏢", "office building", "work", "travel"),
      entry("🏥", "hospital", "health", "travel"),
      entry("🏨", "hotel", "travel", "travel"),
      entry("🏖️", "beach with umbrella", "vacation holiday", "travel"),
      entry("🗽", "statue of liberty", "landmark", "travel"),
      entry("🗼", "Tokyo tower", "landmark", "travel"),
      entry("🕌", "mosque", "landmark", "travel"),
      entry("🌍", "globe showing Europe-Africa", "world earth", "travel"),
      entry("🗺️", "world map", "travel map", "travel"),
    ],
  },
  {
    id: "objects",
    labelKey: "calendarStudio.emojiPicker.sectionObjects",
    footerLabelKey: "calendarStudio.emojiPicker.footerObjects",
    entries: [
      entry("💻", "laptop", "computer work", "objects"),
      entry("🖥️", "desktop computer", "work", "objects"),
      entry("⌨️", "keyboard", "typing", "objects"),
      entry("🖱️", "computer mouse", "click", "objects"),
      entry("📱", "mobile phone", "phone call", "objects"),
      entry("☎️", "telephone", "call", "objects"),
      entry("📧", "e-mail", "mail message", "objects"),
      entry("📝", "memo", "note write", "objects"),
      entry("📅", "calendar", "date schedule", "objects"),
      entry("📌", "pushpin", "pin", "objects"),
      entry("📎", "paperclip", "attach", "objects"),
      entry("🖊️", "pen", "write", "objects"),
      entry("📚", "books", "read study", "objects"),
      entry("💡", "light bulb", "idea", "objects"),
      entry("🔔", "bell", "notification remind", "objects"),
      entry("⏰", "alarm clock", "time reminder", "objects"),
      entry("⏳", "hourglass done", "time", "objects"),
      entry("🔒", "locked", "lock private", "objects"),
      entry("🔑", "key", "unlock", "objects"),
      entry("💰", "money bag", "budget finance", "objects"),
      entry("📈", "chart increasing", "growth analytics", "objects"),
      entry("📊", "bar chart", "analytics", "objects"),
    ],
  },
  {
    id: "symbols",
    labelKey: "calendarStudio.emojiPicker.sectionSymbols",
    footerLabelKey: "calendarStudio.emojiPicker.footerSymbols",
    entries: [
      entry("❤️", "red heart", "love", "symbols"),
      entry("🧡", "orange heart", "love", "symbols"),
      entry("💛", "yellow heart", "love", "symbols"),
      entry("💚", "green heart", "love", "symbols"),
      entry("💙", "blue heart", "love", "symbols"),
      entry("💜", "purple heart", "love", "symbols"),
      entry("⭐", "star", "favorite", "symbols"),
      entry("🌟", "glowing star", "favorite", "symbols"),
      entry("✨", "sparkles", "new shiny", "symbols"),
      entry("🔥", "fire", "hot trend", "symbols"),
      entry("✅", "check mark button", "done complete", "symbols"),
      entry("❌", "cross mark", "no cancel", "symbols"),
      entry("⚠️", "warning", "alert", "symbols"),
      entry("❗", "exclamation mark", "important", "symbols"),
      entry("❓", "question mark", "question", "symbols"),
      entry("💯", "hundred points", "perfect", "symbols"),
      entry("🔴", "red circle", "dot", "symbols"),
      entry("🟢", "green circle", "dot", "symbols"),
      entry("🔵", "blue circle", "dot", "symbols"),
      entry("⚫", "black circle", "dot", "symbols"),
    ],
  },
  {
    id: "flags",
    labelKey: "calendarStudio.emojiPicker.sectionFlags",
    footerLabelKey: "calendarStudio.emojiPicker.footerFlags",
    entries: [
      entry("🏁", "chequered flag", "race finish", "flags"),
      entry("🚩", "triangular flag", "flag", "flags"),
      entry("🎌", "crossed flags", "flag", "flags"),
      entry("🏴", "black flag", "flag", "flags"),
      entry("🏳️", "white flag", "flag", "flags"),
      entry("🇺🇸", "flag United States", "country usa", "flags"),
      entry("🇬🇧", "flag United Kingdom", "country uk", "flags"),
      entry("🇨🇦", "flag Canada", "country", "flags"),
      entry("🇫🇷", "flag France", "country", "flags"),
      entry("🇩🇪", "flag Germany", "country", "flags"),
      entry("🇮🇳", "flag India", "country", "flags"),
      entry("🇯🇵", "flag Japan", "country", "flags"),
      entry("🇧🇷", "flag Brazil", "country", "flags"),
      entry("🇦🇺", "flag Australia", "country", "flags"),
    ],
  },
];

const ENTRIES_BY_CATEGORY = new Map<
  CalendarEmojiCategoryId,
  CalendarEmojiEntry[]
>(
  CALENDAR_EMOJI_CATEGORIES.map((category) => [
    category.id,
    [...category.entries],
  ]),
);

export const CALENDAR_EMOJI_ENTRIES: readonly CalendarEmojiEntry[] =
  CALENDAR_EMOJI_CATEGORIES.flatMap((category) => [...category.entries]);

export function isCalendarEmojiSkinTone(
  value: unknown,
): value is CalendarEmojiSkinTone {
  return (
    typeof value === "string" &&
    (CALENDAR_EMOJI_SKIN_TONES as readonly string[]).includes(value)
  );
}

/**
 * Appends the Fitzpatrick modifier for a skin tone to an emoji that supports
 * one. Emoji without tone support and the default tone are returned unchanged.
 */
export function applyCalendarEmojiSkinTone(
  emoji: string,
  tone: CalendarEmojiSkinTone,
): string {
  const modifier = SKIN_TONE_MODIFIERS[tone];
  if (!modifier) return emoji;
  return `${emoji}${modifier}`;
}

export function calendarEmojiSearchText(entry: CalendarEmojiEntry): string {
  return `${entry.name} ${entry.keywords.join(" ")}`.toLowerCase();
}

function tokenizeQuery(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

/**
 * Filters the catalog by free-text keywords. Every query token must appear in
 * the entry's name or keywords, so "birthday cake" matches the birthday cake
 * but not an unrelated cake entry.
 */
export function searchCalendarEmojis(
  query: string,
  tone: CalendarEmojiSkinTone = "default",
): CalendarEmojiEntry[] {
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) return [...CALENDAR_EMOJI_ENTRIES];
  return CALENDAR_EMOJI_ENTRIES.filter((entry) => {
    const haystack = calendarEmojiSearchText(entry);
    return tokens.every((token) => haystack.includes(token));
  }).map((entry) => ({
    ...entry,
    emoji: entry.skinTone
      ? applyCalendarEmojiSkinTone(entry.emoji, tone)
      : entry.emoji,
  }));
}

export interface CalendarEmojiGroup {
  category: CalendarEmojiCategory;
  entries: CalendarEmojiEntry[];
}

/**
 * Groups the filtered catalog by category, preserving category order and
 * dropping categories that have no matches.
 */
export function groupCalendarEmojis(
  query: string,
  tone: CalendarEmojiSkinTone = "default",
): CalendarEmojiGroup[] {
  const tokens = tokenizeQuery(query);
  return CALENDAR_EMOJI_CATEGORIES.map((category) => ({
    category,
    entries: (ENTRIES_BY_CATEGORY.get(category.id) ?? [])
      .filter((entry) => {
        if (tokens.length === 0) return true;
        const haystack = calendarEmojiSearchText(entry);
        return tokens.every((token) => haystack.includes(token));
      })
      .map((entry) => ({
        ...entry,
        emoji: entry.skinTone
          ? applyCalendarEmojiSkinTone(entry.emoji, tone)
          : entry.emoji,
      })),
  })).filter((group) => group.entries.length > 0);
}

export function randomCalendarEmoji(
  random: () => number = Math.random,
): CalendarEmojiEntry {
  const index = Math.min(
    Math.floor(random() * CALENDAR_EMOJI_ENTRIES.length),
    CALENDAR_EMOJI_ENTRIES.length - 1,
  );
  const first = CALENDAR_EMOJI_ENTRIES[0];
  if (!first) throw new Error("The emoji catalog must not be empty");
  return CALENDAR_EMOJI_ENTRIES[index] ?? first;
}

export function findCalendarEmoji(
  name: string,
): CalendarEmojiEntry | undefined {
  return CALENDAR_EMOJI_ENTRIES.find((entry) => entry.name === name);
}

/**
 * A single emoji cluster: a country flag (two regional indicators), or a
 * pictograph with an optional variation selector / skin tone that may be joined
 * by zero-width joiners to further pictographs. The catalog offers both forms,
 * so flags must be recognised exactly like pictographs.
 */
const EMOJI_CLUSTER =
  "(?:\\p{Regional_Indicator}{2}|(?=\\p{Emoji_Presentation}|\\p{Extended_Pictographic}\\uFE0F)\\p{Extended_Pictographic}(?:\\p{Emoji_Modifier}|\\uFE0F)?(?:\\u200D\\p{Extended_Pictographic}(?:\\p{Emoji_Modifier}|\\uFE0F)?)*)";

// The separator space is optional so an emoji-only title round-trips through
// the setter/remover instead of being treated as having no prefix.
const LEADING_EMOJI = new RegExp(`^(${EMOJI_CLUSTER})(?:\\s+|$)`, "u");

/**
 * Splits a leading emoji (plus its separator space) off a title. Used by the
 * picker's remove action so an emoji prefix can be cleared without touching
 * the rest of the title. An emoji-only title splits into the emoji and an
 * empty rest.
 */
export function splitLeadingEmoji(value: string): {
  emoji: string | null;
  rest: string;
} {
  const match = LEADING_EMOJI.exec(value);
  if (!match) return { emoji: null, rest: value };
  return { emoji: match[1] ?? null, rest: value.slice(match[0].length) };
}

/**
 * Sets the emoji prefix of a title, replacing any existing leading emoji so
 * choosing a second emoji does not stack prefixes.
 */
export function setCalendarTitleEmoji(title: string, emoji: string): string {
  const { rest } = splitLeadingEmoji(title);
  return `${emoji} ${rest}`.trim();
}

/**
 * Removes a leading emoji, returning the title unchanged when none exists.
 * An emoji-only title has nothing left after its emoji, so it yields the empty
 * string; callers that require a title must treat that as "keep the emoji".
 */
export function removeCalendarTitleEmoji(title: string): string {
  const { emoji, rest } = splitLeadingEmoji(title);
  return emoji === null ? title : rest;
}
