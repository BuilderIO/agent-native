export type Page = { url: string; title: string };
export type Tab = Page & {
  id: string;
  canGoBack: boolean;
  canGoForward: boolean;
  loading: boolean;
};
export type State = {
  tabs: Tab[];
  activeId: string;
  pages: Page[];
  history: Page[];
};
export type Host = {
  online: boolean;
  viewport: HTMLElement;
  splitViewport: HTMLElement;
  getState(): State;
  subscribe(fn: (state: State) => void): () => void;
  newTab(url?: string): string;
  activate(id: string): void;
  close(id: string): void;
  move(id: string, index: number): void;
  reopen(): void;
  navigate(url: string): void;
  back(): void;
  forward(): void;
  reload(): void;
  split(id: string | null): void;
};
export type Space = { name: string; last?: string; tint: number };
export type Kind = "favorite" | "pin" | "today";
export type Entry = {
  id?: string;
  closedId?: string;
  url: string;
  name?: string;
  space: number;
  kind: Kind;
};
export type Library = {
  spaces: Space[];
  current: number;
  items: Entry[];
  hidden: boolean;
  appearance: "system" | "light" | "dark";
  width: number;
};
export const key = "blood.arc-sidebar.v1";

export function readLibrary(pages: Page[]): Library {
  const saved = localStorage.getItem(key);
  if (saved) {
    const value: Library = JSON.parse(saved);
    if (
      !Array.isArray(value.spaces) ||
      !Number.isInteger(value.current) ||
      !value.spaces[value.current] ||
      !value.spaces.every(
        (s) => typeof s.name === "string" && Number.isInteger(s.tint),
      ) ||
      !Array.isArray(value.items) ||
      !value.items.every(
        (item) =>
          value.spaces[item.space] &&
          ["favorite", "pin", "today"].includes(item.kind) &&
          pages.some((page) => page.url === item.url),
      )
    )
      throw new Error("Invalid sidebar data");
    return value;
  }
  return {
    current: 0,
    spaces: [
      { name: "Personal", tint: 0 },
      { name: "Work", tint: 1 },
    ],
    items: pages
      .filter((page) => page.url !== "blood://home")
      .map(({ url }) => ({ url, kind: "favorite", space: 0 })),
    hidden: false,
    appearance: "system",
    width: 246,
  };
}

// Closed pins and favorites stay in the sidebar. Today belongs to the host's live tab set.
export function reconcile(book: Library, state: State) {
  const ids = new Map(state.tabs.map((t) => [t.id, t]));
  for (const entry of book.items) {
    if (!entry.id && entry.closedId && ids.has(entry.closedId))
      entry.id = entry.closedId;
    const tab = entry.id && ids.get(entry.id);
    if (!tab && entry.id) {
      entry.closedId = entry.id;
      delete entry.id;
    }
    if (tab) {
      delete entry.closedId;
      if (entry.kind === "today") entry.url = tab.url;
    }
  }
  book.items = book.items.filter((e) => e.id || e.kind !== "today");
  for (const tab of state.tabs) {
    let item = book.items.find((e) => e.id === tab.id);
    if (!item) {
      item = { id: tab.id, space: book.current, kind: "today", url: tab.url };
      book.items.push(item);
    }
    if (tab.id === state.activeId && item.kind !== "favorite") {
      book.current = item.space;
      book.spaces[item.space].last = tab.id;
    }
  }
}

export function visible(book: Library, kind: Kind) {
  return book.items.filter(
    (e) => e.kind === kind && (kind === "favorite" || e.space === book.current),
  );
}
