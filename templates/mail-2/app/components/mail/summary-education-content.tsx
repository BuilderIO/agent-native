import type { ReactNode } from "react";

/**
 * Placement markers preserved in the localized `instructionFormatted` catalog
 * text. The caller substitutes each placeholder with its own marker string, so
 * a translation can position the key cap and the line break at a natural clause
 * boundary without splitting the sentence in code.
 */
export const SUMMARY_EDUCATION_SHORTCUT_MARKER = "{{shortcut}}";
export const SUMMARY_EDUCATION_LINE_BREAK_MARKER = "{{lineBreak}}";

const DEFAULT_SHORTCUT_LABEL = "I";

export interface SummaryEducationContentProps {
  /** Localized text containing the known markers; unknown markers stay text. */
  formatted: string;
  /** Key cap label; defaults to the app's summary shortcut. */
  shortcutLabel?: string;
}

function KeyCap({ label }: { label: string }) {
  return (
    <kbd className="mail-thread-summary-key">
      <span className="mail-thread-summary-key-inner">{label}</span>
    </kbd>
  );
}

/**
 * Collapses the whitespace around each line break to at most one space so the
 * rendered text keeps its single-space assertions while the break itself does
 * not leave a double space in `textContent`.
 */
function collapseLineBreakSpacing(text: string): string {
  const parts = text.split(SUMMARY_EDUCATION_LINE_BREAK_MARKER);
  if (parts.length === 1) return text;
  let out = parts[0] ?? "";
  for (let index = 1; index < parts.length; index += 1) {
    const hadLeadingSpace = out.endsWith(" ");
    if (hadLeadingSpace) out = out.slice(0, -1);
    let next = parts[index] ?? "";
    const hadTrailingSpace = next.startsWith(" ");
    if (hadTrailingSpace) next = next.slice(1);
    out += `${
      hadLeadingSpace || hadTrailingSpace ? " " : ""
    }${SUMMARY_EDUCATION_LINE_BREAK_MARKER}${next}`;
  }
  return out;
}

/**
 * Renders the localized education sentence as inert React nodes: known markers
 * become one key cap and a line break, while every other character — including
 * HTML tags and unknown `{{marker}}` text — stays a plain text node. No HTML
 * parser and no `dangerouslySetInnerHTML` is involved.
 */
export function SummaryEducationContent({
  formatted,
  shortcutLabel = DEFAULT_SHORTCUT_LABEL,
}: SummaryEducationContentProps) {
  const collapsed = collapseLineBreakSpacing(formatted);
  const nodes: ReactNode[] = [];

  collapsed
    .split(SUMMARY_EDUCATION_SHORTCUT_MARKER)
    .forEach((part, partIndex) => {
      if (partIndex > 0) {
        nodes.push(<KeyCap key={`key-${partIndex}`} label={shortcutLabel} />);
      }
      part
        .split(SUMMARY_EDUCATION_LINE_BREAK_MARKER)
        .forEach((line, lineIndex) => {
          if (lineIndex > 0) {
            nodes.push(<br key={`break-${partIndex}-${lineIndex}`} />);
          }
          if (line.length > 0) nodes.push(line);
        });
    });

  return (
    <p className="mail-thread-summary-education-copy">
      <span className="mail-thread-summary-education-text">{nodes}</span>
    </p>
  );
}
