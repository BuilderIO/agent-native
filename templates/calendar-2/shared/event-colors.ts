export const GOOGLE_EVENT_COLOR_IDS = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "11",
] as const;

export type GoogleEventColorId = (typeof GOOGLE_EVENT_COLOR_IDS)[number];
export type EventColorDisplayToken =
  | "red"
  | "coral"
  | "orange"
  | "yellow"
  | "green"
  | "mint"
  | "blue"
  | "sapphire"
  | "indigo"
  | "purple"
  | "gray";

export const GOOGLE_EVENT_COLORS = [
  {
    id: "11",
    name: "tomato",
    displayToken: "red",
    background: "#dc2127",
    foreground: "#1d1d1d",
  },
  {
    id: "4",
    name: "flamingo",
    displayToken: "coral",
    background: "#ff887c",
    foreground: "#1d1d1d",
  },
  {
    id: "6",
    name: "tangerine",
    displayToken: "orange",
    background: "#ffb878",
    foreground: "#1d1d1d",
  },
  {
    id: "5",
    name: "banana",
    displayToken: "yellow",
    background: "#fbd75b",
    foreground: "#1d1d1d",
  },
  {
    id: "10",
    name: "basil",
    displayToken: "green",
    background: "#51b749",
    foreground: "#1d1d1d",
  },
  {
    id: "2",
    name: "sage",
    displayToken: "mint",
    background: "#7ae7bf",
    foreground: "#1d1d1d",
  },
  {
    id: "7",
    name: "peacock",
    displayToken: "blue",
    background: "#46d6db",
    foreground: "#1d1d1d",
  },
  {
    id: "9",
    name: "blueberry",
    displayToken: "sapphire",
    background: "#5484ed",
    foreground: "#1d1d1d",
  },
  {
    id: "1",
    name: "lavender",
    displayToken: "indigo",
    background: "#a4bdfc",
    foreground: "#1d1d1d",
  },
  {
    id: "3",
    name: "grape",
    displayToken: "purple",
    background: "#dbadff",
    foreground: "#1d1d1d",
  },
  {
    id: "8",
    name: "graphite",
    displayToken: "gray",
    background: "#e1e1e1",
    foreground: "#1d1d1d",
  },
] as const satisfies readonly {
  id: GoogleEventColorId;
  name: string;
  displayToken: EventColorDisplayToken;
  background: string;
  foreground: string;
}[];

export function isGoogleEventColorId(
  value: unknown,
): value is GoogleEventColorId {
  return (
    typeof value === "string" &&
    GOOGLE_EVENT_COLOR_IDS.includes(value as GoogleEventColorId)
  );
}

export function googleEventColorForId(colorId: string | null | undefined) {
  return GOOGLE_EVENT_COLORS.find((color) => color.id === colorId);
}
