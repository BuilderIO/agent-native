/**
 * Entry parsing for the Auto Bcc settings surface (mail-2, M0568 G2).
 *
 * These are pure helpers for the two list controls: a pasted value is split on commas/semicolons,
 * duplicates are skipped, valid emails are kept for the Auto Bcc list, and the exclusions list
 * accepts either an email or a bare domain. Values that fail validation are surfaced, never saved.
 */

import { angleBracketAddress } from "../../../shared/angle-address";
import { isValidRecipientAddress } from "../../../shared/mail-recipient";
import { FREE_MAIL_DOMAINS } from "./auto-bcc-free-mail-domains";

/** Split a pasted value on commas/semicolons, trimming and dropping blanks. */
export function splitAutoBccEntries(raw: string): string[] {
  return raw
    .trim()
    .split(/[,;]\s*/)
    .map((value) => value.trim())
    .filter((value) => value !== "");
}

/**
 * Reduce a raw entry to the bare email used for validation and comparison.
 * Mirrors the address extraction in `auto-bcc.ts` (quoted/angle display name
 * forms resolve to the address).
 */
export function normalizeAutoBccEmail(value: string): string {
  const trimmed = value.trim();
  return (angleBracketAddress(trimmed) ?? trimmed).toLowerCase();
}

/**
 * Strip the optional `*@`/`@` wildcard prefix that exclusions accept.
 */
export function stripAutoBccWildcard(value: string): string {
  return value.trim().replace(/^(\*@|@)/, "");
}

/**
 * True for a deliverable address. Validation uses the shared recipient validator, so a value this
 * control accepts is the same value the send path accepts. The `*@`/`@` wildcard belongs to
 * exclusions only, so it is NOT stripped here: `*@alex@example.com` is rejected as an address.
 */
export function isAutoBccEmail(value: string): boolean {
  return isValidRecipientAddress(normalizeAutoBccEmail(value));
}

/**
 * True for a bare domain an exclusion may match.
 */
export function isAutoBccDomain(value: string): boolean {
  const domain = value.trim().toLowerCase();
  if (domain.includes("@") || domain.length > 253) return false;
  const labels = domain.split(".");
  if (labels.length < 2 || labels[labels.length - 1]!.length < 2) return false;
  return labels.every((label) =>
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
  );
}

/** True for an email address or a bare domain (exclusions accept both). */
export function isAutoBccExclusion(value: string): boolean {
  const candidate = stripAutoBccWildcard(value);
  return (
    isValidRecipientAddress(normalizeAutoBccEmail(candidate)) ||
    isAutoBccDomain(candidate)
  );
}

/** Normalized exclusion key used to skip duplicates (lowercased). */
export function normalizeAutoBccExclusion(value: string): string {
  return stripAutoBccWildcard(value).toLowerCase();
}

/** The domain of an email address, lowercased, or "" when it has none. */
export function autoBccEmailDomain(address: string): string {
  const email = normalizeAutoBccEmail(address);
  const at = email.lastIndexOf("@");
  if (at <= 0 || at === email.length - 1) return "";
  return email.slice(at + 1);
}

/**
 * Adds the account's own email domain to exclusions the first time an Auto Bcc address is set. It
 * skips public/free-mail domains: excluding e.g. gmail.com would remove Auto Bcc for every Gmail
 * recipient. Returns the exclusions unchanged when the domain is unknown, free-mail or already
 * present.
 */
export function exclusionsWithOwnDomain(
  existing: readonly string[],
  accountEmail: string,
): string[] {
  const domain = accountEmail ? autoBccEmailDomain(accountEmail) : "";
  if (!domain) return [...existing];
  if (FREE_MAIL_DOMAINS.has(domain)) return [...existing];
  const present = existing.some(
    (value) => normalizeAutoBccExclusion(value) === domain,
  );
  return present ? [...existing] : [...existing, domain];
}

/**
 * Add `raw` to `existing`, returning the accepted entries and the rejected ones. Duplicates are
 * ignored, never rejected.
 *
 * `store` maps an accepted entry to the value that is persisted. Exclusions use it to drop the
 * optional `*@`/`@` wildcard before saving, so a stored `*@example.com` cannot miss
 * `applyAutoBcc`'s `endsWith('@' + value)` match. Addresses keep the value as typed.
 */
export function addAutoBccEntries(
  raw: string,
  existing: readonly string[],
  isValid: (value: string) => boolean,
  normalize: (value: string) => string = (value) => value.toLowerCase(),
  store: (value: string) => string = (value) => value,
): { added: string[]; invalid: string[] } {
  const seen = new Set(existing.map(normalize));
  const added: string[] = [];
  const invalid: string[] = [];
  for (const entry of splitAutoBccEntries(raw)) {
    const key = normalize(entry);
    if (seen.has(key)) continue;
    if (!isValid(entry)) {
      invalid.push(entry);
      continue;
    }
    seen.add(key);
    added.push(store(entry));
  }
  return { added, invalid };
}
