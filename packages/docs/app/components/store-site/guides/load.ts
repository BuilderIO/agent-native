// Loads the guides one page reads, into the registry, before it renders. On the
// server and in tests the registry already holds every guide.
import { groups } from "./groups";

const files: Partial<Record<string, () => Promise<Record<string, unknown>>>> =
  import.meta.glob<Record<string, unknown>>([
    "./{alternatives,apps,comparisons,originals}/*.ts",
    "!./**/{index,types}.ts",
    "!./**/*.test.ts",
  ]);

const lists = {
  alternatives: ["alternatives", "slug"],
  apps: ["reviews", "id"],
  comparisons: ["comparisons", "slug"],
  originals: ["originals", "slug"],
} as const;
type Kind = keyof typeof lists;
type Entry = Record<string, unknown>;

const entries = (kind: Kind) =>
  groups.flatMap((group) => group[lists[kind][0]] as unknown as Entry[]);

const loaded = new Set<string>();

/** The guide files a page reads, as `kind/name`. */
export function guidesFor(pathname: string) {
  const match =
    /\/apps\/(reviews|alternatives|store)\/([^/]+?)(?:\.data)?\/?$/.exec(
      pathname,
    );
  if (!match) return [];
  const [, section = "", key = ""] = match;
  const reviews = groups.flatMap((group) => group.reviews);
  const alternatives = groups.flatMap((group) => group.alternatives);
  const wanted = new Set<string>();
  const comparison = (slug: string) => {
    for (const kind of ["alternatives", "comparisons", "originals"])
      wanted.add(kind + "/" + slug);
  };
  const review = (id: string) => {
    const found = reviews.find((entry) => entry.id === id);
    if (!found) return;
    wanted.add("apps/" + id);
    comparison(found.original);
  };
  if (section === "alternatives") {
    comparison(key);
    const page = alternatives.find((entry) => entry.slug === key);
    const listed = [
      ...Object.keys(page?.apps ?? {}),
      ...(page?.outside ?? []).map(({ id }) => id),
    ];
    for (const entry of reviews)
      if (entry.original === key || listed.includes(entry.id)) review(entry.id);
  } else {
    review(key);
    if (section === "store")
      for (const page of alternatives)
        if (key in page.apps) comparison(page.slug);
  }
  return [...wanted].filter((name) => "./" + name + ".ts" in files);
}

async function load(name: string) {
  if (loaded.has(name)) return;
  const [kind, key] = name.split("/") as [Kind, string];
  const target = entries(kind).find((entry) => entry[lists[kind][1]] === key);
  const file = files["./" + name + ".ts"];
  if (!file) throw new Error("Unknown guide: " + name);
  const module = await file();
  const full = Object.values(module).find(
    (value) => (value as Entry | undefined)?.[lists[kind][1]] === key,
  );
  if (!target || !full) throw new Error("Missing guide: " + name);
  // In place, so lists already holding the summary see the whole guide.
  Object.assign(target, full);
  loaded.add(name);
}

/**
 * Downloads the guides a page reads without putting them in the registry, so
 * the page showing now doesn't change.
 */
export async function downloadGuides(pathname: string) {
  if (!import.meta.env.GUIDES_SPLIT) return;
  // `guidesFor` returns only names that have a file.
  await Promise.all(
    guidesFor(pathname).map(async (name) => files["./" + name + ".ts"]?.()),
  );
}

async function loadCards() {
  const { default: cards } = await import("virtual:guide-cards");
  const reviews = entries("apps");
  for (const card of cards)
    Object.assign(reviews.find((review) => review.id === card.id) ?? {}, card);
}

export async function loadGuides(pathname: string) {
  if (!import.meta.env.GUIDES_SPLIT) return;
  if (/\/apps\/reviews(\.data)?\/?$/.test(pathname)) return loadCards();
  await Promise.all(guidesFor(pathname).map(load));
}

/** A route’s `clientLoader`: its guides arrive with its data. */
export async function guideClientLoader<T>({
  request,
  serverLoader,
}: {
  request: Request;
  serverLoader: () => Promise<T>;
}) {
  const [data] = await Promise.all([
    serverLoader(),
    loadGuides(new URL(request.url).pathname),
  ]);
  return data;
}
