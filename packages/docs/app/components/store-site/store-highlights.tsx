import type { ReactNode } from "react";

/** Strips `**...**` highlight markers for plain-text consumers (SEO, social cards, search, aria). */
export function stripHighlights(text: string): string {
  return text.replace(/\*\*/g, "");
}

export function Highlights({ text }: { text: string }) {
  return text.split("**").map((part, index) =>
    index % 2 ? (
      <strong key={index} className="font-normal text-[var(--b-text-primary)]">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}

export function Recommendation({
  heading,
  text,
  children,
}: {
  heading: string;
  text: string;
  children?: ReactNode;
}) {
  const paragraphs = text.split("\n\n");
  return (
    <section
      id="recommendation"
      className="grid scroll-mt-32 gap-4 rounded-xl bg-[var(--b-bg-alternative)] p-6 sm:p-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-x-12"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight text-[var(--b-text-link)]">
        {heading}
      </h2>
      <div className="min-w-0">
        {paragraphs.length === 1 ? (
          <p className="m-0 max-w-[68ch] text-pretty text-lg leading-relaxed text-[var(--b-text-highlight)] [&_strong]:font-semibold">
            <Highlights text={text} />
          </p>
        ) : (
          <div className="grid max-w-[68ch] gap-4 text-pretty text-lg leading-relaxed text-[var(--b-text-secondary)]">
            {paragraphs.map((paragraph) => (
              <p key={paragraph} className="m-0">
                <Highlights text={paragraph} />
              </p>
            ))}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
