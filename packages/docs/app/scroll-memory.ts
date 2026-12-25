import type { Location } from "react-router";

// The page scrolls inside the shell, where the browser doesn't bring its own
// position back. The tab keeps the positions, so they outlast a picture or
// another site that replaces the document.
const storageKey = "agent-native-scroll";
const limit = 100;

type Place = Pick<Location, "key" | "pathname" | "search">;

// The first entry of every document has the same key, so the address is needed too.
const placeId = ({ key, pathname, search }: Place) =>
  [key, pathname + search].join(" ");

function savedPositions() {
  if (typeof window === "undefined") return [];
  try {
    const saved: unknown = JSON.parse(
      window.sessionStorage.getItem(storageKey) ?? "[]",
    );
    return Array.isArray(saved)
      ? saved.filter(
          (entry): entry is [string, number] =>
            Array.isArray(entry) &&
            typeof entry[0] === "string" &&
            typeof entry[1] === "number",
        )
      : [];
    // coercion-ok: a browser that blocks storage has no positions to read back.
  } catch {
    // Positions then last until the page reloads.
    return [];
  }
}

const positions = new Map<string, number>(savedPositions());

if (typeof window !== "undefined") {
  const entry = performance.getEntriesByType("navigation").at(0);
  const opened = !entry || !("type" in entry) || entry.type === "navigate";
  // Opening an address again starts at the top. Only Back, Forward and Reload return.
  const { pathname, search } = window.location;
  if (opened) positions.delete(placeId({ key: "default", pathname, search }));
  window.addEventListener("pagehide", () => {
    try {
      window.sessionStorage.setItem(
        storageKey,
        JSON.stringify([...positions].slice(-limit)),
      );
      // coercion-ok: blocked or full storage only costs the position after a reload.
    } catch {
      return;
    }
  });
}

export function rememberScroll(place: Place, top: number) {
  const id = placeId(place);
  positions.delete(id);
  positions.set(id, top);
}

export function rememberedScroll(place: Place) {
  return positions.get(placeId(place));
}
