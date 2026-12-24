// Says why the guard stopped: for every line it stopped on, the status code and the server that was asked first. It never reports the text,
// an address, a path or a token from the logs. Every value is a word from this file, 401, 403 or 429, or "unknown".
import { stripVTControlCharacters } from "node:util";

const hosts = [
  "api.github.com",
  "raw.githubusercontent.com",
  "release-assets.githubusercontent.com",
  "objects.githubusercontent.com",
  "codeload.github.com",
  "github.com",
  "registry.npmjs.org",
  "electronjs.org",
  "nodejs.org",
  "cdn.playwright.dev",
  "playwright.download.prss.microsoft.com",
  "storage.googleapis.com",
  "api.nuget.org",
  "packagefeedproxy.microsoft.io",
  "pkgs.dev.azure.com",
];
// The public repositories whose releases VS Code's build looks up. Named only for exactly this server, owner and name.
const repositories = [
  "microsoft/vscode-js-debug-companion",
  "microsoft/vscode-js-debug",
  "microsoft/vscode-js-profile-visualizer",
  "microsoft/ripgrep-prebuilt",
  "electron/electron",
];
const places = {
  "api.github.com": /^\/repos\/([\w.-]+\/[\w.-]+)\/releases\//,
  "github.com": /^\/([\w.-]+\/[\w.-]+)\/releases\//,
};
// What the command prints before each of its build steps.
const stages = [
  "Installing dependencies",
  "Downloading Electron",
  "Downloading built-in extensions",
  "Compiling VS Code",
];
const address = /\bhttps?:\/\/[^\s"'<>()[\]{},;]+/gi;
// The one package in VS Code's lockfile with such a name. It is no refusal, even though the guard stops on it.
const packageName = /\bexpress-rate-limit\b/gi;
const time = String.raw`(?:\[\d\d:\d\d:\d\d\] )?`;
const link = String.raw`(https:\/\/\S+)`;
// Two lines that build/lib/fetch.ts in VS Code writes, whole and nothing else. The first has no address, and several
// requests run at once, so it gives a status and never a server.
const answered = RegExp(
  `^${time}Fetch completed: Status (401|403|429)\\. Took \\d+ ms$`,
);
const failed = RegExp(
  `^${time}(?:Fetching ${link} failed: )?Error: Request ${link} failed with status code: (401|403|429)(?: \\(you may be rate limited\\))?$`,
);

function server(url) {
  // A second address or a sign-in name inside the address leaves the server open.
  if (/https?(?::|%3a)/i.test(url.slice(5))) return {};
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return {};
  }
  if (parsed.username || parsed.password || parsed.port) return {};
  if (!hosts.includes(parsed.hostname)) return {};
  const repo = places[parsed.hostname]?.exec(parsed.pathname)?.[1];
  return {
    // The address in the log is the one that was asked for. The refusal can have come from a redirect behind it.
    requestedHost: parsed.hostname,
    part: repositories.includes(repo) ? repo : undefined,
  };
}

// Any other line. Server and status belong together only if the line has one address, no second server and no other
// number like a status.
function other(record, rules) {
  const addresses = [...new Set(record.match(address))];
  const rest = record.replace(address, " ");
  const numbers = new Set(rest.match(/(?<![\d.])[1-5]\d\d(?![\d.]*\d)/g));
  const mixed =
    numbers.size > 1 ||
    [...numbers].some((number) => !/^(?:401|403|429)$/.test(number));
  const found = rules.map((rule) => rule.exec(record)?.[0]).filter(Boolean);
  const reason = found.some((text) => text.startsWith("Could not download"))
    ? "EXTENSION_WARNING"
    : found.some((text) => /401|403|429/.test(text))
      ? "EXPLICIT_STATUS"
      : /too many requests|rate[ -]limit/i.test(rest.replace(packageName, " "))
        ? "RATE_TEXT"
        : "PACKAGE_NAME";
  const alone =
    reason !== "PACKAGE_NAME" &&
    !mixed &&
    addresses.length === 1 &&
    !hosts.some((name) => rest.toLowerCase().includes(name));
  return {
    reason,
    status:
      reason === "EXPLICIT_STATUS" && !mixed && numbers.size === 1
        ? Number([...numbers][0])
        : undefined,
    ...(alone ? server(addresses[0]) : {}),
    // Its own prefix. The step doesn't log the address with the status, so this names the step, not a server.
    ...(record.includes("@vscode/ripgrep postinstall:")
      ? { part: "ripgrep postinstall" }
      : {}),
  };
}

function describe(record, rules) {
  const failure = failed.exec(record);
  if (failure) {
    const [, first, second, status] = failure;
    return {
      reason: "EXPLICIT_STATUS",
      status: Number(status),
      ...(!first || first === second ? server(second) : {}),
    };
  }
  const answer = answered.exec(record);
  if (answer)
    return {
      reason: "EXPLICIT_STATUS",
      status: Number(answer[1]),
      from: "status line",
    };
  return other(record, rules);
}

// logs: the texts by name, null for one that couldn't be read.
export function why(logs, rules) {
  const lastStage = stages
    .map((name) => ({
      name,
      at: (logs.errors ?? "").lastIndexOf(name + "..."),
    }))
    .reduce((a, b) => (b.at > a.at ? b : a), { name: "unknown", at: -1 }).name;
  const matches = [];
  for (const [source, raw] of Object.entries(logs)) {
    if (raw === null) {
      matches.push({ source, reason: "UNREADABLE" });
      continue;
    }
    const log = stripVTControlCharacters(raw);
    if (!rules.some((rule) => rule.test(log))) continue;
    const lines = new Map();
    for (const record of log.split(/\r\n|\r|\n/)) {
      if (!rules.some((rule) => rule.test(record))) continue;
      const { reason, status, requestedHost, part, from } = describe(
        record,
        rules,
      );
      const line = {
        source,
        reason,
        status: status ?? "unknown",
        requestedHost: requestedHost ?? "unknown",
        part: part ?? "unknown",
        ...(from ? { from } : {}),
      };
      const key = JSON.stringify(line);
      lines.set(key, { ...line, lines: (lines.get(key)?.lines ?? 0) + 1 });
    }
    // The guard reads a log as one text, so a word at the end of a line and a number on the next can match too.
    if (!lines.size) matches.push({ source, reason: "ACROSS_LINES" });
    else matches.push(...[...lines.values()].slice(0, 12));
  }
  return { lastStage, matches };
}
