export interface Entry {
  url: string;
  title: string;
  folder?: string[];
  visitedAt?: number;
  importId?: string;
}
export interface Tab extends Entry {
  id: string;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
}
export interface State {
  tabs: Tab[];
  activeId: string;
  bookmarks: Entry[];
  history: Entry[];
  pages: Entry[];
}
export interface Host {
  online: boolean;
  viewport: HTMLElement;
  getState(): State;
  subscribe(listener: (state: State) => void): () => void;
  activate(id: string): void;
  newTab(url?: string): string;
  close(id: string): void;
  reopen(): void;
  move(id: string, index: number): void;
  navigate(url: string): void;
  back(): void;
  forward(): void;
  reload(): void;
  setBookmarks(items: Entry[]): void;
  setHistory(items: Entry[]): void;
}
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  content = "",
) {
  const element = document.createElement(tag);
  element.className = cls;
  if (content) element.textContent = content;
  return element;
}

const paths = {
  back: "M19 12H5m7-7-7 7 7 7",
  forward: "M5 12h14m-7-7 7 7-7 7",
  refresh: "M20 10a8 8 0 1 0-.6 6M20 4v6h-6",
  plus: "M5 12h14M12 5v14",
  x: "M5 5l14 14M19 5 5 19",
  down: "M6 9l6 6 6-6",
  more: "M12 5h.01M12 12h.01M12 19h.01",
  star: "m12 2.6 2.96 6.1 6.67.96-4.8 4.69 1.14 6.6L12 17.8l-5.97 3.15 1.14-6.6-4.8-4.69 6.67-.96Z",
  folder:
    "M2 7V5a1 1 0 0 1 1-1h6l2 2h10a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 9h20",
  site: "M10 8h9M5 8h.01M5 16h9m5 0h.01M10 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  globe:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
  history: "M3 11a9 9 0 1 1 2.5 7M3 5v6h6m3-4v6l3 2",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  tabs: "M7 8a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1ZM3 17V4a1 1 0 0 1 1-1h13",
  import: "M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4M12 3v12m-5-5 5 5 5-5",
  check: "m4 12 5 5L20 6",
  undo: "M4 10h10a6 6 0 0 1 0 12h-3M10 4l-6 6 6 6",
  garden: "M4 20C2 7 8 6 21 3q-1 18-14 15M3 21l12-12",
  notes: "M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h4",
  studio: "m12 2 10 17H2Zm0 0v17",
  home: "M12 2Q5 10 5 14a7 7 0 0 0 14 0Q19 10 12 2Z",
};
export type Icon = keyof typeof paths;
export function icon(name: Icon) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("cc-icon", "cc-" + name);
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", paths[name]);
  svg.append(path);
  return svg;
}
export function favicon(url: string) {
  switch (url) {
    case "blood://garden":
      return icon("garden");
    case "blood://notes":
      return icon("notes");
    case "blood://studio":
      return icon("studio");
    case "blood://home":
      return icon("home");
    default:
      return icon("globe");
  }
}
export function button(
  label: string,
  action: (event: MouseEvent) => void,
  image?: Icon,
  cls = "cc-button",
) {
  const b = el("button", cls);
  b.type = "button";
  b.title = label;
  b.setAttribute("aria-label", label);
  b.onclick = action;
  if (image) b.append(icon(image));
  else b.textContent = label;
  return b;
}
export function input(label: string) {
  const field = el("input", "cc-field");
  field.placeholder = label;
  field.setAttribute("aria-label", label);
  return field;
}
