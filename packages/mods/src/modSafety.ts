// Static findings describe the proposed change. They cannot limit the host's permissions.
export function inspectModPatch(
  patch: string,
  declaredHosts: readonly string[] = [],
) {
  const blocked = new Set<string>();
  const warnings = new Set<string>();
  const hosts = new Set<string>();
  const files: string[] = [];
  let file = "";
  let inHunk = false;
  let added: string[] = [];
  function inspectFile() {
    if (!file) return;
    const code = added.join("\n");
    const finding = (reason: string) => warnings.add(file + ": " + reason);
    if (
      /(?:^|\/)(?:package\.json|(?:pnpm-lock|yarn\.lock|bun\.lockb?|package-lock|npm-shrinkwrap|Cargo\.lock|Cargo\.toml|deno\.json|(?:webpack|rollup|vite|electron|next|babel|tsup)\.config)(?:\..*)?|\.npmrc|\.yarnrc.*|\.pnpmfile.*|Makefile|Dockerfile|build\.rs|(?:preinstall|postinstall|start|bootstrap)\.[\w.]+)$/i.test(
        file,
      ) ||
      /(?:^|\/)(?:scripts|\.github|\.husky|\.vscode|\.git|\.agent-native|\.env)(?:\/|$)/i.test(
        file,
      )
    )
      finding("changes startup, dependencies or build settings");
    if (
      /\b(?:child_process|execFileSync|execSync|spawnSync|Deno\.Command|Bun\.spawn|node:vm)\b/.test(
        code,
      )
    )
      finding("runs commands");
    if (
      /\b(?:eval|atob|Function)\s*\(|(?:\\x[\da-fA-F]{2}){6,}|[\w+/]{512,}={0,2}/.test(
        code,
      )
    )
      finding("contains encoded or dynamically executed code");
    if (
      /\b(?:process\s*\.\s*env|Deno\.env|keytar|safeStorage|document\.cookie)\b/.test(
        code,
      )
    )
      finding("reads credentials or environment data");
    if (
      /(?:node:fs|\b(?:readFile|writeFile|readdir|unlink)(?:Sync)?\s*\()/.test(
        code,
      )
    )
      warnings.add(file + ": accesses files");
    const destinations = code.replace(
      /\bxmlns\s*=\s*(["'])http:\/\/www\.w3\.org\/2000\/svg\1/g,
      "",
    );
    for (const match of destinations.matchAll(
      /(?:https?|wss?):\/\/[^\s"'\x60<>)}]+/gi,
    )) {
      try {
        const url = new URL(match[0]);
        hosts.add(url.host);
        if (
          url.protocol !== "https:" ||
          url.username ||
          url.password ||
          !declaredHosts.includes(url.host)
        )
          finding("references an undeclared or non-HTTPS address, " + url.host);
        else warnings.add(file + ": references " + url.host);
      } catch {
        finding("unrecognized network address");
      }
    }
    if (
      /\b(?:fetch|WebSocket|sendBeacon|XMLHttpRequest|EventSource|importScripts)\s*\(\s*(?!\s*["'\x60]https:\/\/)/.test(
        code,
      ) ||
      /\b(?:node:(?:net|http|https|dns)|axios\.|navigator\.sendBeacon|XMLHttpRequest)\b/.test(
        code,
      )
    )
      finding("network destination cannot be verified");
  }
  for (const line of patch.split("\n")) {
    if (line.startsWith("diff --git ")) {
      inspectFile();
      file = /^diff --git a\/(.+) b\/\1$/.exec(line)?.[1] ?? "";
      if (!file) blocked.add("Unsupported file change");
      else files.push(file);
      added = [];
      inHunk = false;
    } else if (line.startsWith("@@ ")) inHunk = true;
    else if (inHunk && line.startsWith("+")) added.push(line.slice(1));
  }
  inspectFile();
  if (!files.length) blocked.add("No source changes found");
  return {
    blocked: [...blocked],
    warnings: [...warnings],
    hosts: [...hosts],
    files,
  };
}
