import { IconArrowDown, IconArrowUpRight } from "@tabler/icons-react";

import { options } from "./store-comparison-sources";
import { EditorLabel } from "./store-editor-label";
import { useEvidenceLabel } from "./store-evidence-labels";

export function Customization({
  names,
  modLinks,
}: {
  names: readonly string[];
  modLinks?: ReadonlyMap<
    string,
    { href: "#editor-mods" | "#mods"; onClick?: () => void }
  >;
}) {
  const label = useEvidenceLabel();
  const items = names.flatMap((name) => {
    const item = options[name];
    return item ? [{ name, item, modLink: modLinks?.get(name) }] : [];
  });
  const grid =
    items.length === 1
      ? "max-w-[68ch]"
      : items.length === 2 || items.length === 4
        ? "md:grid-cols-2 md:gap-x-12"
        : "sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-10";
  return (
    <section
      id="customization"
      className="scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {label(article.custom)}
      </h2>
      <div className={"mt-6 grid gap-8 " + grid}>
        {items.map(({ name, item, modLink }) => (
          <div key={name} className="flex flex-col items-start">
            <h3 className="m-0 text-base font-medium">
              <a href={item.url} className="underline underline-offset-4">
                <EditorLabel name={name} />
              </a>
            </h3>
            <p className="mt-2 mb-0 max-w-[68ch] grow leading-relaxed text-[var(--b-text-secondary)]">
              {label(item.note)}
            </p>
            {item.docs && (
              <a
                className="mt-2.5 inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4"
                href={item.docs.url}
              >
                {label(item.docs.label)}{" "}
                <IconArrowUpRight size={15} aria-hidden />
              </a>
            )}
            {modLink && (
              <a
                className="mt-2.5 inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline! focus-visible:underline!"
                href={modLink.href}
                aria-label={label(article.mods) + " · " + name}
                onClick={modLink.onClick}
              >
                {label(article.mods)} <IconArrowDown size={15} aria-hidden />
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

const article = {
  custom: "Customization",
  mods: "Customize with mods",
};
