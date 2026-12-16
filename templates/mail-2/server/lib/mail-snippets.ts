import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";

import {
  mailSnippetListSchema,
  type MailSnippetRecord,
} from "../../shared/mail-snippets.js";
import {
  parseSnippetCreateReceipts,
  SNIPPET_CREATE_RECEIPTS_KEY,
  snippetCreateFingerprint,
  type SnippetCreateReceipts,
} from "./snippet-create-receipts.js";

const MAIL_SNIPPETS_SETTING_KEY = "mail-2.snippets";
// Mirrors `mailSnippetListSchema`'s `.max(500)`; enforced before persistence so
// a create can never commit a list the read schema then refuses.
const MAIL_SNIPPET_LIMIT = 500;

export class MailSnippetLibraryFullError extends Error {
  constructor() {
    super("Your snippet library is full. Delete a snippet to add another.");
    this.name = "MailSnippetLibraryFullError";
  }
}

export interface MailSnippetDraft {
  id?: string;
  requestId?: string;
  name: string;
  body: string;
}

interface MailSnippetState {
  snippets: MailSnippetRecord[];
  receipts: SnippetCreateReceipts;
}

function parseSnippetState(
  stored: Record<string, unknown> | null,
): MailSnippetState {
  if (stored === null) return { snippets: [], receipts: {} };

  const parsed = mailSnippetListSchema.safeParse(stored.snippets);
  if (!parsed.success) {
    throw new Error("Stored mail snippets are invalid.");
  }
  return {
    snippets: parsed.data,
    receipts: parseSnippetCreateReceipts(stored[SNIPPET_CREATE_RECEIPTS_KEY]),
  };
}

function readStoredSnippets(
  value: Record<string, unknown>,
): MailSnippetRecord[] {
  const parsed = mailSnippetListSchema.safeParse(value.snippets);
  if (!parsed.success) {
    throw new Error("Stored mail snippets are invalid.");
  }
  return parsed.data;
}

/**
 * Rebuild the stored setting value without dropping unknown legacy metadata.
 * The receipt key is only materialized when it carries data or already existed.
 */
function nextStoredValue(
  stored: Record<string, unknown> | null,
  snippets: MailSnippetRecord[],
  receipts: SnippetCreateReceipts,
): Record<string, unknown> {
  const base = stored ?? {};
  const keepsReceipts =
    Object.keys(receipts).length > 0 ||
    Object.prototype.hasOwnProperty.call(base, SNIPPET_CREATE_RECEIPTS_KEY);
  return keepsReceipts
    ? { ...base, snippets, [SNIPPET_CREATE_RECEIPTS_KEY]: receipts }
    : { ...base, snippets };
}

function assertHasCapacity(snippets: readonly MailSnippetRecord[]): void {
  if (snippets.length >= MAIL_SNIPPET_LIMIT) {
    throw new MailSnippetLibraryFullError();
  }
}

export async function readMailSnippets(
  email: string,
): Promise<MailSnippetRecord[]> {
  const stored = await getUserSetting(email, MAIL_SNIPPETS_SETTING_KEY);
  return parseSnippetState(stored).snippets;
}

export async function saveMailSnippet(
  email: string,
  draft: MailSnippetDraft,
): Promise<MailSnippetRecord[]> {
  if (draft.id !== undefined && draft.requestId !== undefined) {
    throw new Error("Provide either a snippet id or a create requestId.");
  }

  // The mutation updater can rerun under compare-and-swap, so every freshly
  // generated identity is created before the transaction and stays pure.
  const generatedId =
    draft.id === undefined && draft.requestId === undefined
      ? crypto.randomUUID()
      : undefined;
  const createFingerprint =
    draft.requestId === undefined
      ? undefined
      : snippetCreateFingerprint(draft.name, draft.body);
  const modifiedAt = new Date().toISOString();

  const result = await mutateUserSetting(
    email,
    MAIL_SNIPPETS_SETTING_KEY,
    (stored) => {
      const { snippets, receipts } = parseSnippetState(stored);

      if (draft.id !== undefined) {
        if (!snippets.some((snippet) => snippet.id === draft.id)) {
          throw new Error(`Unknown mail snippet: ${draft.id}`);
        }
        const updated = snippets.map((snippet) =>
          snippet.id === draft.id
            ? {
                ...snippet,
                id: draft.id,
                name: draft.name,
                body: draft.body,
                modifiedAt,
              }
            : snippet,
        );
        return nextStoredValue(stored, updated, receipts);
      }

      if (draft.requestId !== undefined) {
        const receipt = Object.hasOwn(receipts, draft.requestId)
          ? receipts[draft.requestId]
          : undefined;
        if (receipt) {
          if (receipt.deletedAt) {
            throw new Error(`Mail snippet was deleted: ${draft.requestId}`);
          }
          // A replay of the exact frozen create is read-only: it must never
          // roll back a later explicit edit. A different intent is refused
          // rather than silently overwriting the resolved item.
          if (
            receipt.fingerprint === undefined ||
            receipt.fingerprint !== createFingerprint
          ) {
            throw new Error(
              `Mail snippet create request does not match: ${draft.requestId}`,
            );
          }
          if (!snippets.some((snippet) => snippet.id === receipt.id)) {
            throw new Error(
              "Stored mail snippet create receipt is inconsistent.",
            );
          }
          return nextStoredValue(stored, snippets, receipts);
        }

        if (snippets.some((snippet) => snippet.id === draft.requestId)) {
          throw new Error(`Mail snippet id already exists: ${draft.requestId}`);
        }
        assertHasCapacity(snippets);

        const created: MailSnippetRecord = {
          id: draft.requestId,
          name: draft.name,
          body: draft.body,
          modifiedAt,
        };
        const createdReceipts: SnippetCreateReceipts = {
          ...receipts,
          [draft.requestId]: {
            id: created.id,
            fingerprint: createFingerprint as string,
          },
        };
        return nextStoredValue(stored, [...snippets, created], createdReceipts);
      }

      assertHasCapacity(snippets);

      const created: MailSnippetRecord = {
        id: generatedId as string,
        name: draft.name,
        body: draft.body,
        modifiedAt,
      };
      return nextStoredValue(stored, [...snippets, created], receipts);
    },
  );

  return readStoredSnippets(result);
}

export async function recordMailSnippetUse(
  email: string,
  snippetId: string,
): Promise<MailSnippetRecord[]> {
  const lastSentAt = new Date().toISOString();

  const result = await mutateUserSetting(
    email,
    MAIL_SNIPPETS_SETTING_KEY,
    (stored) => {
      const { snippets, receipts } = parseSnippetState(stored);
      if (!snippets.some((snippet) => snippet.id === snippetId)) {
        throw new Error(`Unknown mail snippet: ${snippetId}`);
      }
      const updated = snippets.map((snippet) =>
        snippet.id === snippetId
          ? {
              ...snippet,
              sends: (snippet.sends ?? 0) + 1,
              lastSentAt,
            }
          : snippet,
      );
      return nextStoredValue(stored, updated, receipts);
    },
  );

  return readStoredSnippets(result);
}

export async function deleteMailSnippet(
  email: string,
  snippetId: string,
): Promise<MailSnippetRecord[]> {
  // Generated before the transaction so the updater stays pure across reruns.
  const deletedAt = new Date().toISOString();

  const result = await mutateUserSetting(
    email,
    MAIL_SNIPPETS_SETTING_KEY,
    (stored) => {
      const { snippets, receipts } = parseSnippetState(stored);
      if (!snippets.some((snippet) => snippet.id === snippetId)) {
        throw new Error(`Unknown mail snippet: ${snippetId}`);
      }
      const remaining = snippets.filter((snippet) => snippet.id !== snippetId);
      const tombstoned: SnippetCreateReceipts = Object.fromEntries(
        Object.entries(receipts).map(([requestId, receipt]) => [
          requestId,
          receipt.id === snippetId ? { ...receipt, deletedAt } : receipt,
        ]),
      );
      return nextStoredValue(stored, remaining, tombstoned);
    },
  );

  return readStoredSnippets(result);
}
