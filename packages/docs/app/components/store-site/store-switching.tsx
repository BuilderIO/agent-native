import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { noteSource, type Switching } from "./guides/switching";
import type { Inline } from "./guides/types";
import { BesideTable } from "./store-beside-table";
import { useEvidenceLabel } from "./store-evidence-labels";
import { FileTable } from "./store-file-table";
import { GradedHeading } from "./store-grade";
import { Highlights } from "./store-highlights";

// i18n-ignore: English comparison guides and reviews.
const details = "What we checked";

function Note({ parts: source }: { parts: Inline[] }) {
  const translate = useEvidenceLabel();
  const english = noteSource(source);
  const local = translate(english);
  // Split a translated note back into its words and links.
  const parts: Inline[] =
    local === english
      ? source
      : local.split(/(\[[^\]]+\]\([^)]+\))/).map((piece) => {
          if (!/^\[[^\]]+\]\([^)]+\)$/.test(piece)) return piece;
          const middle = piece.indexOf("](");
          return {
            text: piece.slice(1, middle),
            href: piece.slice(middle + 2, -1),
          };
        });
  return (
    <p className="mt-3 mb-0">
      {parts.map((part, i) =>
        typeof part === "string" ? (
          <Highlights key={i} text={part} />
        ) : (
          <a key={i} className="underline! underline-offset-4" href={part.href}>
            {part.text}
          </a>
        ),
      )}
    </p>
  );
}

/** What people can take along to another app: the consequence, a small table, then how we know. */
export function SwitchingAnswer({
  switching: { heading, from, names, table, rest, notes, unlettered },
  score,
  method,
  children,
}: {
  switching: Switching;
  /** A review shows its app’s Compatibility grade. */
  score?: number | null | undefined;
  /** How the page’s own test worked, first in the details. */
  method?: string | undefined;
  /** More results, under the table. */
  children?: ReactNode;
}) {
  const i18n = useOptionalLocale();
  const t = useT();
  const translate = useEvidenceLabel();
  // Photoshop pages already pass a translated heading.
  const title =
    i18n && i18n.locale !== "en-US" && heading.startsWith("What can I bring")
      ? t("guideSections.switchHeading", {
          from,
          apps: new Intl.ListFormat(i18n.locale, {
            type: "disjunction",
          }).format(names),
        })
      : heading;
  const detailsLabel =
    i18n && i18n.locale !== "en-US" ? t("psdFidelity.whatWeChecked") : details;
  return (
    <>
      {unlettered ? (
        <h2 className="m-0 text-2xl font-medium tracking-tight">{title}</h2>
      ) : (
        <GradedHeading value={score} field="Compatibility">
          {title}
        </GradedHeading>
      )}
      <BesideTable
        lead={
          <p className="m-0 max-w-[68ch] text-base leading-relaxed">
            <Highlights text={translate(table.takeaway)} />
          </p>
        }
        rest={
          (method || notes.length > 0) && (
            <details className="group max-w-[68ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
              <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
                {detailsLabel}
                <IconChevronDown
                  size={16}
                  aria-hidden
                  className="shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              {method && <Note parts={[method]} />}
              {notes.map((parts, i) => (
                <Note key={i} parts={parts} />
              ))}
            </details>
          )
        }
      >
        <div className="grid sm:gap-4">
          <FileTable {...table} />
          {rest && (
            <div className="max-sm:-mt-px">
              <FileTable {...rest} />
            </div>
          )}
        </div>
        {children}
      </BesideTable>
    </>
  );
}
