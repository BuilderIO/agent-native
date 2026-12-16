import { z } from "zod";

export const GOOGLE_CONTACTS_SCOPE =
  "https://www.googleapis.com/auth/contacts.readonly";
export const GOOGLE_OTHER_CONTACTS_SCOPE =
  "https://www.googleapis.com/auth/contacts.other.readonly";
export const GOOGLE_CONTACTS_SCOPES = [
  GOOGLE_CONTACTS_SCOPE,
  GOOGLE_OTHER_CONTACTS_SCOPE,
] as const;

export const CONTACT_PROFILE_PEOPLE_FIELDS =
  "names,emailAddresses,photos,organizations,phoneNumbers,addresses,locations,urls,biographies";
export const OTHER_CONTACT_PEOPLE_FIELDS =
  "names,emailAddresses,photos,phoneNumbers";

const MAX_LINKS = 8;
const MAX_PHONES = 3;
const MAX_BIO_LENGTH = 1000;
const PHOTO_HOST_SUFFIXES = [".googleusercontent.com", ".ggpht.com"];
const LINK_PROTOCOLS = new Set(["http:", "https:"]);

export const ContactProfileLinkSchema = z.object({
  url: z.string().url().max(2048),
  label: z.string().min(1).max(120),
});

export const ContactProfileSchema = z.object({
  source: z.enum(["contact", "otherContact"]),
  name: z.string().min(1).max(200).optional(),
  photoUrl: z.string().url().max(2048).optional(),
  title: z.string().min(1).max(200).optional(),
  organization: z.string().min(1).max(200).optional(),
  location: z.string().min(1).max(240).optional(),
  bio: z.string().min(1).max(MAX_BIO_LENGTH).optional(),
  phones: z.array(z.string().min(1).max(60)).max(MAX_PHONES),
  links: z.array(ContactProfileLinkSchema).max(MAX_LINKS),
});

export type ContactProfile = z.infer<typeof ContactProfileSchema>;
export type ContactProfileLink = z.infer<typeof ContactProfileLinkSchema>;

export const ContactProfileResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("found"), profile: ContactProfileSchema }),
  // `partial`: the last consent left out a Contacts scope Mail asked for.
  z.object({ status: z.literal("not_found"), partial: z.boolean().optional() }),
  z.object({
    status: z.literal("scope_required"),
    partial: z.boolean().optional(),
  }),
]);

export type ContactProfileResult = z.infer<typeof ContactProfileResultSchema>;

// Only the People API fields the readMask asks for; everything is optional
// because the provider omits empty fields.
const PersonSchema = z
  .object({
    names: z.array(z.object({ displayName: z.string().optional() })).optional(),
    emailAddresses: z
      .array(z.object({ value: z.string().optional() }))
      .optional(),
    photos: z
      .array(
        z.object({
          url: z.string().optional(),
          default: z.boolean().optional(),
        }),
      )
      .optional(),
    organizations: z
      .array(
        z.object({
          name: z.string().optional(),
          title: z.string().optional(),
          current: z.boolean().optional(),
        }),
      )
      .optional(),
    phoneNumbers: z
      .array(z.object({ value: z.string().optional() }))
      .optional(),
    addresses: z
      .array(
        z.object({
          city: z.string().optional(),
          region: z.string().optional(),
          country: z.string().optional(),
          formattedValue: z.string().optional(),
        }),
      )
      .optional(),
    locations: z.array(z.object({ value: z.string().optional() })).optional(),
    urls: z
      .array(
        z.object({ value: z.string().optional(), type: z.string().optional() }),
      )
      .optional(),
    biographies: z.array(z.object({ value: z.string().optional() })).optional(),
  })
  .passthrough();

export type PeoplePerson = z.infer<typeof PersonSchema>;

export const PeopleSearchResponseSchema = z
  .object({
    results: z.array(z.object({ person: PersonSchema.optional() })).optional(),
  })
  .passthrough();

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.replace(/\s+/g, " ").trim();
  return trimmed ? trimmed : undefined;
}

export function personHasEmail(person: PeoplePerson, email: string): boolean {
  const wanted = email.trim().toLowerCase();
  return (person.emailAddresses ?? []).some(
    (entry) => entry.value?.trim().toLowerCase() === wanted,
  );
}

function photoUrlOf(person: PeoplePerson): string | undefined {
  for (const photo of person.photos ?? []) {
    if (photo.default || !photo.url) continue;
    let url: URL;
    try {
      url = new URL(photo.url);
    } catch {
      continue;
    }
    if (
      url.protocol === "https:" &&
      PHOTO_HOST_SUFFIXES.some((suffix) => url.hostname.endsWith(suffix))
    ) {
      return url.toString();
    }
  }
  return undefined;
}

function locationOf(person: PeoplePerson): string | undefined {
  for (const address of person.addresses ?? []) {
    const parts = [address.city, address.region, address.country]
      .map(clean)
      .filter((part): part is string => !!part);
    if (parts.length) return parts.join(", ");
    const formatted = clean(address.formattedValue?.split("\n").at(-1));
    if (formatted) return formatted;
  }
  return clean(person.locations?.find((entry) => clean(entry.value))?.value);
}

function hostLabel(url: URL): string {
  return url.hostname.replace(/^www\./i, "");
}

const NETWORK_NAMES: readonly (readonly [string, string])[] = [
  ["linkedin.com", "LinkedIn"],
  ["wellfound.com", "Wellfound"],
  ["github.com", "GitHub"],
  ["dribbble.com", "Dribbble"],
  ["behance.net", "Behance"],
  ["medium.com", "Medium"],
  ["facebook.com", "Facebook"],
  ["instagram.com", "Instagram"],
];

// Known networks show their name; X shows the handle; any other site shows
// its host.
function linkLabel(url: URL): string {
  const host = url.hostname.toLowerCase();
  if (hostMatches(host, "x.com") || hostMatches(host, "twitter.com")) {
    const handle = url.pathname.split("/").find(Boolean);
    return handle ? `@${handle}` : hostLabel(url);
  }
  return (
    NETWORK_NAMES.find(([domain]) => hostMatches(host, domain))?.[1] ??
    hostLabel(url)
  );
}

// Display order of profile links: known networks first, then the contact's
// own website, phone numbers, other sites, and X last.
const LINK_ORDER: readonly string[] = [
  "linkedin.com",
  "wellfound.com",
  "github.com",
  "dribbble.com",
  "behance.net",
  "medium.com",
  "facebook.com",
  "instagram.com",
];
const RANK_WEBSITE = 9;
const RANK_PHONE = 12;
const RANK_OTHER = 13;
const RANK_X = 14;

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

export function contactLinkRank(url: string): number {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return RANK_OTHER;
  }
  if (hostMatches(host, "twitter.com") || hostMatches(host, "x.com")) {
    return RANK_X;
  }
  const index = LINK_ORDER.findIndex((domain) => hostMatches(host, domain));
  return index === -1 ? RANK_OTHER : index;
}

export function normalizeContactLinkUrl(url: string): string {
  return url.replace(
    /^(https?:\/\/)?(www\.)?twitter\.com(?=[/?#:]|$)/i,
    "https://x.com",
  );
}

export function contactLinksOf(person: PeoplePerson): ContactProfileLink[] {
  const seen = new Set<string>();
  const links: ContactProfileLink[] = [];
  for (const entry of person.urls ?? []) {
    const raw = clean(entry.value);
    if (!raw) continue;
    let parsed: URL;
    try {
      parsed = new URL(normalizeContactLinkUrl(raw));
    } catch {
      continue;
    }
    if (!LINK_PROTOCOLS.has(parsed.protocol)) continue;
    const url = parsed.toString();
    if (seen.has(url)) continue;
    seen.add(url);
    links.push({ url, label: linkLabel(parsed) });
  }
  return links
    .map((link, index) => ({ link, index }))
    .sort(
      (a, b) =>
        contactLinkRank(a.link.url) - contactLinkRank(b.link.url) ||
        a.index - b.index,
    )
    .map(({ link }) => link)
    .slice(0, MAX_LINKS);
}

export type ContactLinkRow =
  | { kind: "link"; url: string; label: string }
  | { kind: "phone"; value: string }
  | { kind: "domain"; domain: string };

/** One ordered list for the panel's links section. */
export function orderContactLinks(input: {
  links: readonly ContactProfileLink[];
  phones: readonly string[];
  domain?: string;
}): ContactLinkRow[] {
  const rows: { rank: number; row: ContactLinkRow }[] = [
    ...input.links.map((link) => ({
      rank: contactLinkRank(link.url),
      row: { kind: "link", ...link } as const,
    })),
    ...input.phones.map((value) => ({
      rank: RANK_PHONE,
      row: { kind: "phone", value } as const,
    })),
  ];
  if (input.domain) {
    rows.push({
      rank: RANK_WEBSITE,
      row: { kind: "domain", domain: input.domain },
    });
  }
  return rows
    .map((entry, index) => ({ ...entry, index }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ row }) => row);
}

export function mapPersonToContactProfile(
  person: PeoplePerson,
  source: ContactProfile["source"],
): ContactProfile {
  const organization =
    person.organizations?.find((entry) => entry.current !== false) ??
    person.organizations?.[0];
  const phones = [
    ...new Set(
      (person.phoneNumbers ?? [])
        .map((entry) => clean(entry.value))
        .filter((value): value is string => !!value),
    ),
  ].slice(0, MAX_PHONES);
  return {
    source,
    name: clean(
      person.names?.find((entry) => clean(entry.displayName))?.displayName,
    ),
    photoUrl: photoUrlOf(person),
    title: clean(organization?.title)?.slice(0, 200),
    organization: clean(organization?.name)?.slice(0, 200),
    location: locationOf(person),
    bio: clean(person.biographies?.[0]?.value)?.slice(0, MAX_BIO_LENGTH),
    phones,
    links: contactLinksOf(person),
  };
}

export function contactProfileHasDetails(profile: ContactProfile): boolean {
  return !!(
    profile.photoUrl ||
    profile.title ||
    profile.organization ||
    profile.location ||
    profile.bio ||
    profile.phones.length ||
    profile.links.length
  );
}
