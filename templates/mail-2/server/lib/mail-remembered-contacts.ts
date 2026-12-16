import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

export const MAIL_REMEMBERED_CONTACTS_KEY = "mail-2.remembered-contacts";
export const MAIL_REMEMBERED_CONTACT_LIMIT = 200;

const labelSchema = z.string().trim().min(1).max(80);

export const rememberedContactSchema = z
  .object({
    email: z.string().email(),
    name: z.string().trim().min(1).max(200).optional(),
    labels: z.array(labelSchema).max(20),
    updatedAt: z.string(),
  })
  .strict();

export type RememberedContact = z.infer<typeof rememberedContactSchema>;

const storedSchema = z
  .object({ contacts: z.array(rememberedContactSchema) })
  .passthrough();

function parseStored(stored: Record<string, unknown> | null) {
  if (stored === null) return [] as RememberedContact[];
  const parsed = storedSchema.safeParse(stored);
  if (!parsed.success)
    throw new Error("Stored remembered contacts are invalid.");
  return parsed.data.contacts;
}

const LEADING_WORDS =
  /^(?:(?:my|our|the|to|for|email|e-mail|address|of|me)\s+)+/;

export function normalizeContactPhrase(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’']s\b/g, "")
    .replace(/[^\p{L}\p{N}@.+\-_\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(LEADING_WORDS, "")
    .trim();
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function sameLabel(a: string, b: string) {
  return normalizeContactPhrase(a) === normalizeContactPhrase(b);
}

export async function listRememberedContacts(
  ownerEmail: string,
): Promise<RememberedContact[]> {
  return parseStored(
    await getUserSetting(ownerEmail, MAIL_REMEMBERED_CONTACTS_KEY),
  );
}

export interface RememberContactInput {
  email: string;
  name?: string;
  label?: string;
}

export async function rememberContact(
  ownerEmail: string,
  input: RememberContactInput,
): Promise<RememberedContact> {
  const email = normalizeEmail(input.email);
  const label = input.label?.trim();
  const name = input.name?.trim();
  if (label && !normalizeContactPhrase(label))
    throw new Error("The label needs a word to look it up by.");
  const updatedAt = new Date().toISOString();
  const saved = await mutateUserSetting(
    ownerEmail,
    MAIL_REMEMBERED_CONTACTS_KEY,
    (stored) => {
      const current = parseStored(stored);
      const others = current
        .filter((contact) => contact.email !== email)
        .map((contact) =>
          label
            ? {
                ...contact,
                labels: contact.labels.filter((l) => !sameLabel(l, label)),
              }
            : contact,
        )
        .filter((contact) => contact.labels.length > 0 || contact.name);
      const existing = current.find((contact) => contact.email === email);
      if (!existing && others.length >= MAIL_REMEMBERED_CONTACT_LIMIT)
        throw new Error("Remembered contacts are full. Forget one first.");
      const labels = existing?.labels ?? [];
      const next: RememberedContact = {
        email,
        ...(name ? { name } : existing?.name ? { name: existing.name } : {}),
        labels:
          label && !labels.some((l) => sameLabel(l, label))
            ? [...labels, label]
            : labels,
        updatedAt,
      };
      return { ...(stored ?? {}), contacts: [next, ...others] };
    },
  );
  const contact = parseStored(saved).find((c) => c.email === email);
  if (!contact) throw new Error("The contact was not saved.");
  return contact;
}

export interface ForgetContactInput {
  email?: string;
  label?: string;
}

export async function forgetContact(
  ownerEmail: string,
  input: ForgetContactInput,
): Promise<{ forgotten: boolean }> {
  const email = input.email ? normalizeEmail(input.email) : undefined;
  const label = input.label?.trim();
  let forgotten = false;
  await mutateUserSetting(
    ownerEmail,
    MAIL_REMEMBERED_CONTACTS_KEY,
    (stored) => {
      forgotten = false;
      const current = parseStored(stored);
      const next: RememberedContact[] = [];
      for (const contact of current) {
        const emailMatches = email === undefined || contact.email === email;
        if (!emailMatches) {
          next.push(contact);
          continue;
        }
        if (!label) {
          forgotten = true;
          continue;
        }
        const labels = contact.labels.filter((l) => !sameLabel(l, label));
        if (labels.length !== contact.labels.length) forgotten = true;
        if (labels.length > 0 || contact.name)
          next.push({ ...contact, labels });
        else forgotten = true;
      }
      return { ...(stored ?? {}), contacts: next };
    },
  );
  return { forgotten };
}

function scoreContact(contact: RememberedContact, query: string): number {
  const name = contact.name ? normalizeContactPhrase(contact.name) : "";
  const labels = contact.labels.map(normalizeContactPhrase);
  if (labels.includes(query)) return 4;
  if (name === query || contact.email === query) return 3;
  if (
    labels.some(
      (l) => l.split(" ").includes(query) || query.split(" ").includes(l),
    )
  )
    return 2;
  if (
    labels.some((l) => l.includes(query)) ||
    name.split(" ").some((part) => part.startsWith(query)) ||
    name.includes(query) ||
    contact.email.includes(query)
  )
    return 1;
  return 0;
}

export async function searchRememberedContacts(
  ownerEmail: string,
  rawQuery: string,
): Promise<RememberedContact[]> {
  const query = normalizeContactPhrase(rawQuery);
  if (!query) return [];
  const contacts = await listRememberedContacts(ownerEmail);
  return contacts
    .map((contact) => ({ contact, score: scoreContact(contact, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.contact);
}
