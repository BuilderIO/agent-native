import { IconArrowDown } from "@tabler/icons-react";

import { options } from "./store-comparison-sources";
import { EditorLabel } from "./store-editor-label";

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
  return (
    <section
      id="customization"
      className="scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {article.custom}
      </h2>
      <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {names.map((name) => {
          const item = options[name],
            modLink = modLinks?.get(name);
          if (!item) return null;
          return (
            <div key={name} className="flex flex-col items-start">
              <h3 className="m-0 text-base font-medium">
                <a href={item.url} className="underline underline-offset-4">
                  <EditorLabel name={name} />
                </a>
              </h3>
              <p className="mt-2 mb-0 grow leading-relaxed text-[var(--b-text-secondary)]">
                {item.note}
              </p>
              {modLink && (
                <a
                  className="mt-2 inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline! focus-visible:underline!"
                  href={modLink.href}
                  aria-label={article.mods + " · " + name}
                  onClick={modLink.onClick}
                >
                  {article.mods} <IconArrowDown size={15} aria-hidden />
                </a>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

const article = {
  custom: "Customization",
  mods: "Customize with mods",
};
