import { IconSearch } from "@tabler/icons-react";
import { useEffect, useState } from "react";

export function StoreSearchBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  // The URL holds the query, and each navigation settles after the keystroke.
  // Show the typed text until the URL catches up, or fast typing loses letters.
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => {
    setDraft((typed) => (typed === value ? null : typed));
  }, [draft, value]);
  return (
    <label className="flex w-full items-center gap-3 rounded-lg border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-4 py-3 focus-within:ring-2">
      <IconSearch size={20} aria-hidden />
      <input
        aria-label={label}
        type="search"
        value={draft ?? value}
        onChange={(event) => {
          setDraft(event.target.value);
          onChange(event.target.value);
        }}
        onBlur={() => setDraft(null)}
        placeholder={label}
        className="min-w-0 w-full border-0 bg-transparent text-base outline-none"
      />
    </label>
  );
}
