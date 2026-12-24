// Says in fixed words why the guard stopped. It never reports text, addresses or paths from the logs.
// Every value is a word from this file, a number of 401, 403 or 429, or "unknown".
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

const only = (values) => {
  const different = new Set(values);
  return different.size === 1 ? [...different][0] : "unknown";
};

// Host and status belong together only if the record has one address, no second host and no other number like a status.
function describe(record, rules) {
  const addresses = [...new Set(record.match(address))];
  const rest = record.replace(address, " ");
  const numbers = new Set(rest.match(/(?<![\d.])[1-5]\d\d(?![\d.]*\d)/g));
  const mixed =
    numbers.size > 1 ||
    [...numbers].some((number) => !/^(?:401|403|429)$/.test(number));
  const found = rules.map((rule) => rule.exec(record)?.[0]).filter(Boolean);
  const plain = record.replace(address, " ").replace(packageName, " ");
  const reason = found.some((text) => text.startsWith("Could not download"))
    ? "EXTENSION_WARNING"
    : found.some((text) => /401|403|429/.test(text))
      ? "EXPLICIT_STATUS"
      : /too many requests|rate[ -]limit/i.test(plain)
        ? "RATE_TEXT"
        : "PACKAGE_NAME";
  let host = "unknown";
  if (
    reason !== "PACKAGE_NAME" &&
    !mixed &&
    addresses.length === 1 &&
    !/https?(?::|%3a)/i.test(addresses[0].slice(5)) &&
    !hosts.some((name) => rest.toLowerCase().includes(name))
  ) {
    const name = new URL(addresses[0]).hostname;
    if (hosts.includes(name)) host = name;
  }
  return {
    reason,
    status:
      reason === "EXPLICIT_STATUS" && !mixed && numbers.size === 1
        ? Number([...numbers][0])
        : "unknown",
    host,
    // Its own prefix. The step doesn't log the address with the status, so this names the step, not a host.
    component: record.includes("@vscode/ripgrep postinstall:")
      ? "ripgrep"
      : "unknown",
  };
}

// logs: the texts by name, null for one that couldn't be read. Says "unknown" wherever two records disagree.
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
      matches.push({ source, reasons: ["UNREADABLE"] });
      continue;
    }
    const log = stripVTControlCharacters(raw);
    if (!rules.some((rule) => rule.test(log))) continue;
    const records = log
      .split(/\r\n|\r|\n/)
      .filter((record) => rules.some((rule) => rule.test(record)))
      .map((record) => describe(record, rules));
    // The guard reads a log as one text, so a word at the end of a line and a number on the next can match too.
    if (!records.length) {
      matches.push({ source, reasons: ["ACROSS_LINES"] });
      continue;
    }
    matches.push({
      source,
      reasons: [...new Set(records.map(({ reason }) => reason))].sort(),
      status: only(records.map(({ status }) => status)),
      host: only(records.map(({ host }) => host)),
      component: only(records.map(({ component }) => component)),
    });
  }
  return { lastStage, matches };
}
