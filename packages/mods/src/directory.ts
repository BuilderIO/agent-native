import { type Catalog, type Listing } from "./catalog.ts";
import { oid, repoName } from "./runtime.ts";

const base = "https://labs.agent-native.com/dispatch/_agent-native/";
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function text(value: unknown, limit = 500) {
  return typeof value === "string" &&
    value.length <= limit &&
    !/[\p{Cc}\p{Bidi_Control}]/u.test(value)
    ? value.trim()
    : "";
}
function appEntry(value: unknown) {
  if (!record(value)) return;
  const repo = text(value.repo, 150),
    revision = text(value.revision, 40),
    name = text(value.name, 100),
    id = text(value.id, 120);
  if (
    !name ||
    !id ||
    !repoName(repo) ||
    !oid(revision) ||
    value.revoked ||
    value.blocked
  )
    return;
  return {
    id,
    name,
    repo,
    revision,
    description: text(value.description),
    origin: "community",
    url: "https://github.com/" + repo + "/tree/" + revision,
    ref: repo + "@" + revision,
  };
}
function modEntry(value: unknown, data: Catalog) {
  if (
    !record(value) ||
    !record(value.mod) ||
    !record(value.listing) ||
    !record(value.checks) ||
    value.checks.basic !== "passed" ||
    value.checks.aiScan === "failed" ||
    value.revoked ||
    value.blocked
  )
    return;
  const publisher = text(value.repo, 150),
    revision = text(value.revision, 40),
    title = text(value.listing.title, 100),
    id = text(value.id, 120);
  const path = text(value.path, 100);
  if (
    !title ||
    !id ||
    !repoName(publisher) ||
    !oid(revision) ||
    (value.path !== undefined && !/^mods\/[a-z0-9][a-z0-9-]{0,79}$/.test(path))
  )
    return;
  const declared = text(value.mod.app, 100);
  const repo = record(value.mod.target)
    ? text(value.mod.target.repo, 150)
    : data.apps.find((a) => a.id === declared)?.repo;
  if (!repo || !repoName(repo)) return;
  const app =
    data.apps.find(
      (a) => a.repo.toLowerCase() === repo.toLowerCase() && a.id === declared,
    )?.id ?? repo;
  const url =
    "https://github.com/" +
    publisher +
    "/tree/" +
    revision +
    (path ? "/" + path : "");
  return {
    id,
    app,
    repo,
    title,
    summary: text(value.listing.summary, 600),
    url,
    ref: url,
    author: publisher.split("/")[0],
    origin: "community",
    status: "community",
  };
}
export function directoryResults(
  data: Catalog,
  term: string,
  apps: unknown[],
  mods: unknown[],
  filter?: (repo: string) => boolean,
) {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFKC")
      .replace(/[-_\s]+/g, " ")
      .trim();
  const words = norm(term).split(" ");
  const matches = (repo: string, ...fields: string[]) => {
    const haystack = norm([repo, ...fields].join(" "));
    return (
      (!filter || filter(repo)) &&
      words.every((word) => haystack.includes(word))
    );
  };
  const official = data.apps
    .filter((a) => matches(a.repo, a.name, a.id, ...(a.aliases ?? [])))
    .map((a) => ({ ...a, origin: "official" }));
  const external = apps
    .map(appEntry)
    .filter((a) => a !== undefined)
    .filter((a) => matches(a.repo, a.name, a.description));
  return {
    apps: [...official, ...external],
    mods: mods
      .map((m) => modEntry(m, data))
      .filter((m) => m !== undefined)
      .filter((m) =>
        matches(m.repo, m.title, m.summary, m.author ?? "", m.app, m.url),
      ),
  };
}

async function list(route: string, key: string): Promise<unknown[]> {
  const response = await fetch(base + route, {
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok || !response.body) throw new Error("Directory unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 4 * 1024 * 1024) throw new Error("Directory too large");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  const body: unknown = JSON.parse(Buffer.concat(chunks).toString());
  if (!record(body) || !Array.isArray(body[key]))
    throw new Error("Invalid directory");
  return body[key];
}

export async function discover(
  data: Catalog,
  term: string,
  official: Listing[],
  offline: boolean,
  filter?: (repo: string) => boolean,
) {
  const [apps, mods] = await Promise.allSettled(
    offline
      ? ([Promise.resolve([]), Promise.resolve([])] as const)
      : ([
          list("community-apps?view=search", "apps"),
          list("community-mod-review?view=search", "mods"),
        ] as const),
  );
  const results = directoryResults(
    data,
    term,
    apps.status === "fulfilled" ? apps.value : [],
    mods.status === "fulfilled" ? mods.value : [],
    filter,
  );
  return {
    apps: results.apps,
    mods: [
      ...official.map((m) => ({ ...m, origin: "official" })),
      ...results.mods,
    ],
    ...(apps.status === "rejected" || mods.status === "rejected"
      ? { warning: "Some community listings were unavailable." }
      : {}),
  };
}
