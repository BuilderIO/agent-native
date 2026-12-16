function domainOf(email: string): string {
  return email
    .slice(email.lastIndexOf("@") + 1)
    .replace(/[>\s]+$/, "")
    .toLowerCase();
}

// A free-mail sender has no organization, so nobody counts as external.
const PERSONAL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "yahoo.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
]);

/** True when any recipient is outside the sender's organization domain. */
export function hasExternalRecipients(
  recipients: readonly string[],
  senderEmail: string,
): boolean {
  if (!senderEmail.includes("@")) return false;
  const own = domainOf(senderEmail);
  if (PERSONAL_DOMAINS.has(own)) return false;
  return recipients.some(
    (email) => email.includes("@") && domainOf(email.trim()) !== own,
  );
}

function hasOrganization(senderEmail: string): boolean {
  return (
    senderEmail.includes("@") && !PERSONAL_DOMAINS.has(domainOf(senderEmail))
  );
}

function isAddress(email: string): boolean {
  return email.includes("@");
}

/** Recipients outside the sender's organization domain. */
export function externalRecipientsOf(
  recipients: readonly string[],
  senderEmail: string,
): string[] {
  if (!hasOrganization(senderEmail)) return [];
  const own = domainOf(senderEmail);
  return recipients.filter(
    (email) => isAddress(email) && domainOf(email.trim()) !== own,
  );
}

/** Recipients on the sender's own organization domain. */
export function internalRecipientsOf(
  recipients: readonly string[],
  senderEmail: string,
): string[] {
  if (!hasOrganization(senderEmail)) return [];
  const own = domainOf(senderEmail);
  return recipients.filter(
    (email) => isAddress(email) && domainOf(email.trim()) === own,
  );
}

/** Unique recipient domains in first-seen order. */
export function recipientDomainsOf(recipients: readonly string[]): string[] {
  const domains: string[] = [];
  for (const email of recipients) {
    if (!isAddress(email)) continue;
    const domain = domainOf(email.trim());
    if (domain && !domains.includes(domain)) domains.push(domain);
  }
  return domains;
}

export function recipientsOnDomain(
  recipients: readonly string[],
  domain: string,
): string[] {
  return recipients.filter(
    (email) => isAddress(email) && domainOf(email.trim()) === domain,
  );
}
