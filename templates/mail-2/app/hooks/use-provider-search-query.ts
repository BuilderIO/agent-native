import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  hasUnfinishedSearchOperator,
  normalizeSearchQueryForMatching,
} from "../components/mail/search-state";

function providerQueryFor(value: string) {
  const trimmed = value.trim();
  if (!trimmed || hasUnfinishedSearchOperator(trimmed)) return "";
  return normalizeSearchQueryForMatching(trimmed);
}

export function useProviderSearchQuery(query: string) {
  const [providerQuery, setProviderQuery] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancel = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => {
    cancel();
    if (!providerQueryFor(query)) {
      setProviderQuery("");
    } else {
      timer.current = setTimeout(() => {
        timer.current = null;
        startTransition(() => setProviderQuery(providerQueryFor(query)));
      }, 300);
    }
    return cancel;
  }, [query, cancel]);

  const submit = useCallback(
    (nextQuery = query) => {
      cancel();
      setProviderQuery(providerQueryFor(nextQuery));
    },
    [cancel, query],
  );

  return {
    providerQuery,
    submit,
    reset: () => {
      cancel();
      setProviderQuery("");
    },
  };
}
