import { useActionQuery } from "@agent-native/core/client/hooks";
import { createContext, useEffect, useMemo, useState } from "react";

import {
  mergeRecipientSuggestions,
  shouldQueryRemoteContacts,
} from "./recipient-suggestions";
import type { ComposeRecipientSuggestion } from "./RecipientAutocomplete";

export interface ComposeRecipientLookupConfig {
  accountEmail: string;
  ownAddresses: readonly string[];
  queryKeyScope: string[];
}

export interface ComposeRecipientLookupResult {
  config: ComposeRecipientLookupConfig;
  query: string;
  suggestions: readonly ComposeRecipientSuggestion[];
}

export const ComposeRecipientLookupContext =
  createContext<ComposeRecipientLookupConfig | null>(null);

export function ComposeRecipientLookup({
  config,
  query,
  suggestions,
  onResult,
}: {
  config: ComposeRecipientLookupConfig;
  query: string;
  suggestions: readonly ComposeRecipientSuggestion[];
  onResult: (result: ComposeRecipientLookupResult) => void;
}) {
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => {
    if (!query) return;
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const { data } = useActionQuery(
    "search-mail-contacts",
    { accountEmail: config.accountEmail, query: debouncedQuery },
    {
      enabled:
        query === debouncedQuery &&
        shouldQueryRemoteContacts(debouncedQuery, suggestions),
      method: "POST",
      queryKeyScope: config.queryKeyScope,
      staleTime: 60_000,
    },
  );
  const result = useMemo(() => {
    if (!data || query !== debouncedQuery) return null;
    return {
      config,
      query,
      suggestions: mergeRecipientSuggestions(
        suggestions,
        data.contacts.map(({ email, name }) =>
          name ? { email, name } : { email },
        ),
        config.ownAddresses,
      ),
    };
  }, [config, data, debouncedQuery, query, suggestions]);
  useEffect(() => {
    if (result) onResult(result);
  }, [onResult, result]);
  return null;
}
