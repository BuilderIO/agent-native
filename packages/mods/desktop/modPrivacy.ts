import { required } from "./required.ts";
/**
 * Scans text that is about to leave this computer (or has just arrived) inside a shared mod.
 * It reports where something sensitive sits, never what it is, so a finding is safe to show,
 * log and send back over RPC.
 */
const MOD_PRIVACY_BLOCKING_KINDS = [
  "private-key",
  "secret-token",
  "password-value",
] as const;
const MOD_PRIVACY_WARNING_KINDS = [
  "email-address",
  "personal-path",
  "private-network-address",
  "web-address",
  "env-file",
] as const;
export type ModPrivacyKind =
  | (typeof MOD_PRIVACY_BLOCKING_KINDS)[number]
  | (typeof MOD_PRIVACY_WARNING_KINDS)[number];

export interface ModPrivacyFinding {
  readonly kind: ModPrivacyKind;
  readonly file: string;
  /** 1-based line in the new version of the file. 0 when the finding is not in a file. */
  readonly line: number;
}
export interface ModPrivacyReport {
  readonly blocking: ReadonlyArray<ModPrivacyFinding>;
  readonly warnings: ReadonlyArray<ModPrivacyFinding>;
}

const blockingRules: ReadonlyArray<readonly [ModPrivacyKind, RegExp]> = [
  ["private-key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  [
    "secret-token",
    new RegExp(
      [
        String.raw`\bgh[pousr]_[A-Za-z0-9]{30,}`,
        String.raw`\bgithub_pat_[A-Za-z0-9_]{40,}`,
        String.raw`\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{24,}`,
        String.raw`\bAKIA[0-9A-Z]{16}\b`,
        String.raw`\bAIza[0-9A-Za-z_-]{35}\b`,
        String.raw`\bxox[abprs]-[A-Za-z0-9-]{10,}`,
        String.raw`\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}`,
        String.raw`\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{24,}`,
        String.raw`[a-z][a-z0-9+.-]*://[^\s/:@"']+:[^\s/@"']+@`,
      ].join("|"),
    ),
  ],
  [
    "password-value",
    /\b(?:pass(?:word|wd)?|secret|api[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key)["']?\s*[:=]\s*["'`][^"'`\s]{8,}["'`]/i,
  ],
];
const warningRules: ReadonlyArray<readonly [ModPrivacyKind, RegExp]> = [
  [
    "email-address",
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/,
  ],
  ["personal-path", /(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)[^\s/\\"']+/],
  [
    "private-network-address",
    /\b(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/,
  ],
];
const urlPattern = /\bhttps?:\/\/([^\s/:"'`)<>]+)/gi;
const localHosts = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "[::1]",
  "example.com",
]);
const envFile = /(?:^|\/)\.env(?:\.[\w.-]+)?$/;

const firstMatch = (
  rules: ReadonlyArray<readonly [ModPrivacyKind, RegExp]>,
  text: string,
) => rules.flatMap(([kind, pattern]) => (pattern.test(text) ? [kind] : []));
const hasOutsideAddress = (text: string) =>
  [...text.matchAll(urlPattern)].some(
    (match) => !localHosts.has(required(match[1]).toLowerCase()),
  );

/** Scan one block of text, such as a mod's intent or context. */
export function scanModText(text: string, file = ""): ModPrivacyReport {
  return scanLines(
    text.split("\n").map((value, index) => ({ file, line: index + 1, value })),
  );
}

/** Scan only the lines a unified diff adds: that is all a recipient would receive. */
export function scanPatchPrivacy(patch: string): ModPrivacyReport {
  const lines: Array<{ file: string; line: number; value: string }> = [];
  let file = "";
  let line = 0;
  for (const value of patch.split("\n")) {
    const header = /^diff --git a\/.+ b\/(.+)$/.exec(value);
    if (header) {
      file = required(header[1]);
      line = 0;
      continue;
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(value);
    if (hunk) {
      line = Number(hunk[1]) - 1;
      continue;
    }
    if (!file || value.startsWith("+++") || value.startsWith("---")) continue;
    if (value.startsWith("+"))
      lines.push({ file, line: ++line, value: value.slice(1) });
    else if (value.startsWith(" ")) line++;
  }
  const report = scanLines(lines);
  const added = new Set(lines.map((entry) => entry.file));
  const envFindings = [...added]
    .filter((name) => envFile.test(name))
    .map((name) => ({ kind: "env-file" as const, file: name, line: 0 }));
  return {
    blocking: report.blocking,
    warnings: [...envFindings, ...report.warnings],
  };
}

function scanLines(
  lines: ReadonlyArray<{ file: string; line: number; value: string }>,
): ModPrivacyReport {
  const blocking: ModPrivacyFinding[] = [];
  const warnings: ModPrivacyFinding[] = [];
  const seen = new Set<string>();
  const add = (
    into: ModPrivacyFinding[],
    kind: ModPrivacyKind,
    file: string,
    line: number,
  ) => {
    const key = `${kind}\0${file}\0${line}`;
    if (seen.has(key)) return;
    seen.add(key);
    into.push({ kind, file, line });
  };
  for (const { file, line, value } of lines) {
    for (const kind of firstMatch(blockingRules, value))
      add(blocking, kind, file, line);
    for (const kind of firstMatch(warningRules, value))
      add(warnings, kind, file, line);
    if (hasOutsideAddress(value)) add(warnings, "web-address", file, line);
  }
  return { blocking, warnings };
}

export const mergeModPrivacy = (
  ...reports: ReadonlyArray<ModPrivacyReport>
): ModPrivacyReport => ({
  blocking: reports.flatMap((report) => report.blocking),
  warnings: reports.flatMap((report) => report.warnings),
});
