import { useActionQuery } from "../../lib/mail-action-hooks";
import type { MailSnippet } from "./SnippetLibrary";

type MailSnippetListResult = { snippets?: MailSnippet[] };

function readSnippetList(data: unknown): readonly MailSnippet[] | undefined {
  return (data as MailSnippetListResult | undefined)?.snippets;
}

/**
 * The saved snippet list. Kept in its own module (not the settings page) so the
 * workspace's snippet surface and the palette never pull the whole settings
 * bundle into their chunk.
 */
export function useMailSnippets(
  defaults: readonly MailSnippet[] = [],
): readonly MailSnippet[] {
  const query = useActionQuery("list-mail-snippets", {});
  return readSnippetList(query.data) ?? defaults;
}

/** The saved list plus whether it has loaded, for surfaces that show an empty state. */
export function useMailSnippetList(): {
  snippets: readonly MailSnippet[];
  loaded: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => Promise<unknown>;
} {
  const query = useActionQuery("list-mail-snippets", {});
  const snippets = readSnippetList(query.data);
  return {
    snippets: snippets ?? [],
    loaded: snippets !== undefined,
    isError: query.isError,
    error: query.error,
    refetch: () => query.refetch(),
  };
}
