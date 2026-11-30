import type { SourceHydrationState } from "./source-hydration";

export interface SourceDependencyFile {
  id: string;
  filename: string;
}

export function createSourceDependencyIndex(
  files: readonly SourceDependencyFile[],
) {
  return {
    byId: new Map(files.map((file) => [file.id, file])),
    byPath: new Map(
      files.map((file) => [file.filename.replace(/^\/+/, ""), file.id]),
    ),
    // Every loader change rescans every scheduled root, so each loaded body is
    // scanned once. Keyed weakly by the loader's state, which is replaced
    // whenever the body is: a strong key would keep evicted sources alive past
    // the loader's byte budget.
    references: new WeakMap<SourceHydrationState, string[]>(),
  };
}

export function sourceReferences(content: string): string[] {
  const references: string[] = [];
  // The value is matched with a negated class, not a lazy `.*?\1`: a screen
  // inlines multi-megabyte data URLs, and the lazy form walks them one
  // character at a time on the render path.
  const html =
    /<(?:link|script|img|source|use)\b[^>]*?\b(?:href|src)\s*=\s*(?:"([^"\n\r\u2028\u2029]*)"|'([^'\n\r\u2028\u2029]*)')/gi;
  const imports =
    /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|@import\s*(?:url\(\s*)?)(["'])(.*?)\1/g;
  for (const match of content.matchAll(html)) {
    references.push(match[1] ?? match[2] ?? "");
  }
  for (const match of content.matchAll(imports)) {
    const value = match.slice(2, 3).shift();
    if (value !== undefined) references.push(value);
  }
  return references;
}

/** Resolve references to existing project files without treating navigation links as dependencies. */
export function sourceDependencyIds(
  files: readonly SourceDependencyFile[],
  roots: readonly string[],
  get: (id: string) => SourceHydrationState,
  index = createSourceDependencyIndex(files),
): { ids: string[]; overflow: boolean; failed: boolean } {
  const { byId, byPath, references: referenceCache } = index;
  const found = new Set(roots);
  let failed = false;
  const queue = [...roots];
  while (queue.length) {
    const id = queue.shift();
    if (id === undefined) break;
    const file = byId.get(id);
    const state = get(id);
    if (
      state.status === "error" ||
      (state.status === "ready" && state.refreshError)
    )
      failed = true;
    if (!file || state.status !== "ready") continue;
    const base = file.filename.replace(/^\/+/, "").split("/").slice(0, -1);
    let references = referenceCache.get(state);
    if (!references) {
      references = sourceReferences(state.content);
      referenceCache.set(state, references);
    }
    for (const reference of references) {
      if (/^(?:[a-z][\w+.-]*:|\/\/|#|data:)/i.test(reference)) continue;
      const raw = reference.split(/[?#]/, 1).shift();
      if (raw === undefined) continue;
      const parts = raw.startsWith("/") ? [] : [...base];
      for (const part of raw.split("/")) {
        if (!part || part === ".") continue;
        if (part === "..") parts.pop();
        else parts.push(part);
      }
      const path = parts.join("/");
      const target = [
        path,
        ...[
          ".js",
          ".jsx",
          ".ts",
          ".tsx",
          ".css",
          "/index.js",
          "/index.tsx",
        ].map((suffix) => path + suffix),
      ]
        .map((candidate) => byPath.get(candidate))
        .find(Boolean);
      if (target && !found.has(target)) {
        if (found.size >= 128)
          return { ids: [...found], overflow: true, failed };
        found.add(target);
        queue.push(target);
      }
    }
  }
  return { ids: [...found], overflow: false, failed };
}

export function scheduleSourceDependencies(
  files: readonly SourceDependencyFile[],
  roots: readonly string[],
  get: (id: string) => SourceHydrationState,
  budget = 128,
  index = createSourceDependencyIndex(files),
) {
  const ids = new Set<string>();
  const statusByRoot = new Map<
    string,
    "ready" | "loading" | "deferred" | "error"
  >();
  const idsByRoot = new Map<string, string[]>();
  for (const root of roots) {
    const graph = sourceDependencyIds(files, [root], get, index);
    const additional = graph.ids.filter((id) => !ids.has(id));
    const admitted = !graph.overflow && ids.size + additional.length <= budget;
    // A demanded root always loads; only its dependencies wait for budget.
    if (admitted) additional.forEach((id) => ids.add(id));
    else ids.add(root);
    idsByRoot.set(root, graph.ids);
    const isLoading = (id: string) => {
      const state = get(id);
      return state.status === "unloaded" || state.status === "loading";
    };
    statusByRoot.set(
      root,
      graph.overflow || graph.failed
        ? "error"
        : !graph.ids.some(isLoading)
          ? "ready"
          : admitted || isLoading(root)
            ? "loading"
            : "deferred",
    );
  }
  return { ids: [...ids], statusByRoot, idsByRoot };
}
