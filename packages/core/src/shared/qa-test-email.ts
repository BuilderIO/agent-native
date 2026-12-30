const AUTOZ_QA_EMAIL_PATTERN = /\+autoz[^@\s]*@/i;
const NUMBERED_QA_EMAIL_PATTERN =
  /^qa-fleet-[0-9]+@[a-z0-9][a-z0-9-]{1,62}[.]mailosaur[.]net$/;
const ECMA_TRIM_CODE_POINTS = [
  9, 10, 11, 12, 13, 32, 160, 5760, 8192, 8193, 8194, 8195, 8196, 8197, 8198,
  8199, 8200, 8201, 8202, 8232, 8233, 8239, 8287, 12288, 65279,
];
const ECMA_TRIM_SQL = ECMA_TRIM_CODE_POINTS.map(
  (codePoint) => `chr(${codePoint})`,
).join(" || ");

/**
 * The convention every QA harness account follows, including the beta E2E
 * account (`BETA_E2E_EMAIL` must contain `+autoz`). Harnesses assert it so a
 * run can never sign in as a real person; exclusion uses
 * `isTestIdentityEmail`, which includes this marker.
 */
export function isAutozQaEmail(value: unknown): boolean {
  return typeof value === "string" && AUTOZ_QA_EMAIL_PATTERN.test(value.trim());
}

// RFC 2606 / RFC 6761 reserve these names, so no real mailbox can exist under
// them. `.local` is deliberately absent: Active Directory tenants use it, and
// an SSO IdP can hand back a real employee as `jane@corp.local`. Bare
// example.com/net/org are absent too: unit tests and docs use them as the
// stand-in for a real user, so a deployment opts them in through
// `testIdentity.emails` instead.
const RESERVED_TLDS = ["test", "invalid", "localhost", "example"];
// `+` cannot appear in a domain, so a marker anywhere is a local-part marker.
const LOCAL_PART_MARKERS = ["+autoz", "+qa-test-bot-"];
const LOCAL_PART_PREFIXES = ["qa-test-bot-", "an-e2e-probe-"];
const PREFIXED_DOMAINS = ["example.com", "example.net", "example.org"].map(
  (domain) => ({ prefix: "e2e-", suffix: `@${domain}` }),
);

function domainSuffixes(domain: string): string[] {
  return [`@${domain}`, `.${domain}`];
}

const BUILT_IN_DOMAIN_SUFFIXES = RESERVED_TLDS.flatMap(domainSuffixes);

function normalizedExtras(extraEmails: readonly string[]): {
  addresses: string[];
  suffixes: string[];
} {
  const addresses: string[] = [];
  const suffixes: string[] = [];
  for (const raw of extraEmails) {
    const entry = raw.trim().toLowerCase();
    if (entry.startsWith("@")) suffixes.push(...domainSuffixes(entry.slice(1)));
    else if (entry) addresses.push(entry);
  }
  return { addresses, suffixes };
}

/**
 * The one rule for "this email belongs to a test identity": reserved test
 * domains, QA harness markers, and any deployment-configured extras (exact
 * addresses or `@domain` entries). Test identities keep working everywhere;
 * they are excluded from metrics and non-auth email. Server code calls
 * `isTestIdentity` from `@agent-native/core/server`, which supplies the
 * configured extras. Browser code never sees the extras; it pairs this with
 * the session response's server-resolved `testIdentity` flag.
 */
export function isTestIdentityEmail(
  value: unknown,
  extraEmails: readonly string[] = [],
): boolean {
  if (typeof value !== "string") return false;
  const email = value.trim().toLowerCase();
  if (email.indexOf("@") < 1) return false;
  const extras = normalizedExtras(extraEmails);
  return (
    NUMBERED_QA_EMAIL_PATTERN.test(email) ||
    LOCAL_PART_MARKERS.some((marker) => email.includes(marker)) ||
    LOCAL_PART_PREFIXES.some((prefix) => email.startsWith(prefix)) ||
    PREFIXED_DOMAINS.some(
      ({ prefix, suffix }) =>
        email.startsWith(prefix) && email.endsWith(suffix),
    ) ||
    [...BUILT_IN_DOMAIN_SUFFIXES, ...extras.suffixes].some((suffix) =>
      email.endsWith(suffix),
    ) ||
    extras.addresses.includes(email)
  );
}

/** @deprecated Use `isTestIdentityEmail` (or `isTestIdentity` on the server). */
export function isQaTestEmail(value: unknown): boolean {
  return isTestIdentityEmail(value);
}

function sqlLiteral(value: string): string {
  if (!/^[a-z0-9@._%+-]+$/.test(value)) {
    throw new Error(`Unsafe test identity literal: ${JSON.stringify(value)}`);
  }
  return `'${value}'`;
}

/**
 * `isTestIdentityEmail` as one boolean SQL expression over `column`, using
 * the selected SQL dialect. `column` is trusted SQL from
 * the caller; every literal is checked.
 */
export function testIdentityEmailSql(
  column: string,
  extraEmails: readonly string[] = [],
  dialect: "postgres" | "bigquery" = "postgres",
): string {
  return compileTestIdentityEmailSql(column, extraEmails, dialect);
}

export function legacyStoredTestIdentityEmailSql(column: string): string {
  return compileTestIdentityEmailSql(column, [], "legacy");
}

function numberedQaEmailSql(email: string): string {
  const normalized = `trim(${email}, ${ECMA_TRIM_SQL})`;
  const localPart = `split_part(${normalized}, '@', 1)`;
  const host = `split_part(${normalized}, '@', 2)`;
  const tenant = `split_part(${host}, '.', 1)`;
  const slot = `substr(${localPart}, 10)`;
  return `(${[
    `left(${localPart}, 9) = 'qa-fleet-'`,
    `${slot} <> ''`,
    `trim(${slot}, '0123456789') = ''`,
    `substr(${tenant}, 2, 1) <> ''`,
    `substr(${tenant}, 64, 1) = ''`,
    `left(${tenant}, 1) <> '-'`,
    `trim(${tenant}, 'abcdefghijklmnopqrstuvwxyz0123456789-') = ''`,
    `${normalized} = (${localPart} || '@' || ${tenant} || '.mailosaur.net')`,
  ].join(" AND ")})`;
}

function compileTestIdentityEmailSql(
  column: string,
  extraEmails: readonly string[],
  dialect: "postgres" | "bigquery" | "legacy",
): string {
  const email = `lower(trim(coalesce(${column}, '')))`;
  const startsWith = (prefix: string) =>
    `left(${email}, ${prefix.length}) = ${sqlLiteral(prefix)}`;
  const endsWith = (suffix: string) =>
    `right(${email}, ${suffix.length}) = ${sqlLiteral(suffix)}`;
  const extras = normalizedExtras(extraEmails);
  const clauses = [
    ...(dialect === "bigquery"
      ? [
          `regexp_contains(trim(lower(coalesce(${column}, '')), ${ECMA_TRIM_SQL}), '${NUMBERED_QA_EMAIL_PATTERN.source}')`,
        ]
      : dialect === "postgres"
        ? [numberedQaEmailSql(email)]
        : []),
    ...LOCAL_PART_MARKERS.map(
      (marker) => `strpos(${email}, ${sqlLiteral(marker)}) > 0`,
    ),
    ...LOCAL_PART_PREFIXES.map(startsWith),
    ...PREFIXED_DOMAINS.map(
      ({ prefix, suffix }) => `(${startsWith(prefix)} AND ${endsWith(suffix)})`,
    ),
    ...[...BUILT_IN_DOMAIN_SUFFIXES, ...extras.suffixes].map(endsWith),
    ...extras.addresses.map((address) => `${email} = ${sqlLiteral(address)}`),
  ];
  return `(strpos(${email}, '@') > 1 AND (${clauses.join(" OR ")}))`;
}
