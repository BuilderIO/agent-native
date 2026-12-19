import { IconArrowDownRight } from "@tabler/icons-react";
import { evidenceUrl } from "./store-photo-report-data";
import { sentimentIndex } from "./store-community";

const marks = [
  ["interface", "Interface", "A−", "Familiar layers and curves"],
  ["matrix", "Features", "B", "Gaps in actions and plug-ins"],
  ["file-compatibility", "PSD fidelity", "B", "12 of 22 exact matches"],
  ["performance", "Performance", "C", "Slower on our large edit"],
] as const;

export function PhotoQuickReview() {
  const community = sentimentIndex("photocraft");
  return (
    <section aria-label="PhotoCraft at a glance" className="min-w-0">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 text-xl font-medium tracking-tight">
          PhotoCraft at a glance
        </h2>
        <a
          href={evidenceUrl + "#how-we-grade-photocraft"}
          className="text-sm text-[var(--b-text-secondary)] underline underline-offset-4 hover:text-white"
        >
          How we graded it
        </a>
      </div>
      <div className="grid grid-cols-2 gap-x-5 gap-y-4 lg:grid-cols-5">
        {[
          ...marks,
          [
            "reports",
            "User sentiment",
            community.score == null ? "—" : community.score + "/100",
            community.total + " forum reports",
          ] as const,
        ].map(([id, label, grade, note]) => (
          <a
            key={id}
            href={"#" + id}
            className="group border-t border-[var(--b-border-default)] pt-3 hover:border-white max-lg:last:col-span-2"
          >
            <span className="flex items-center justify-between gap-1 text-sm">
              {label}
              <IconArrowDownRight
                size={15}
                aria-hidden
                className="text-[var(--b-text-secondary)] group-hover:text-white"
              />
            </span>
            <span
              className={
                "my-1.5 block text-3xl tracking-tight " +
                (grade === "A−"
                  ? "text-emerald-300"
                  : grade === "B"
                    ? "text-sky-300"
                    : "text-amber-200")
              }
            >
              {grade}
            </span>
            <span className="block text-sm text-[var(--b-text-secondary)]">
              {note}
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
