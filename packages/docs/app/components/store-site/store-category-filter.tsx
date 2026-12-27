export type CategoryId = "all" | "creative" | "editors" | "office" | "data";

const categoryOptions: { id: CategoryId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "creative", label: "Creative" },
  { id: "editors", label: "Coding tools" }, // i18n-ignore: English-only pages.
  { id: "office", label: "Office" },
  { id: "data", label: "Data, diagrams & web" }, // i18n-ignore: English-only pages.
];

/** The category in the address, or every category. */
export const categoryFrom = (value: string | null): CategoryId =>
  categoryOptions.find(({ id }) => id === value)?.id ?? "all";

const pill =
  "cursor-pointer border-b-2 border-transparent py-2 text-sm font-medium text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)] aria-pressed:border-current aria-pressed:text-[var(--b-text-primary)]";

/** The category buttons on Benchmarks and Reviews. */
export function CategoryFilter({
  label,
  value,
  onChange,
}: {
  label: string;
  value: CategoryId;
  onChange: (category: CategoryId) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-x-4">
      {categoryOptions.map((option) => (
        <button
          type="button"
          key={option.id}
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={pill}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
