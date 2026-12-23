import type { ReactNode } from "react";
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
      className="scroll-mt-32 rounded-xl bg-[var(--b-bg-alternative)] p-5 sm:p-8"
    >
      <h2 className="mt-0 mb-3 text-2xl font-medium tracking-tight text-[var(--b-text-link)]">
        {heading}
      </h2>
      {paragraphs.length === 1 ? (
        <p className="m-0 max-w-[72ch] text-pretty text-lg leading-relaxed text-[var(--b-text-highlight)] [&_strong]:font-semibold">
          <Highlights text={text} />
        </p>
      ) : (
        <div className="grid max-w-[72ch] gap-4 text-pretty text-lg leading-relaxed text-[var(--b-text-secondary)]">
          {paragraphs.map((paragraph) => (
            <p key={paragraph} className="m-0">
              <Highlights text={paragraph} />
            </p>
          ))}
        </div>
      )}
      {children}
    </section>
  );
}
