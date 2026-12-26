import { useT } from "@agent-native/core/client/i18n";

import { slideCredits } from "./guides/picture-credits";
import { fullCredits } from "./guides/works";
import type { AppPicture } from "./store-app-pictures";
import { CreditLine, creditText } from "./store-picture-credit";

/**
 * The credits for an app page’s pictures, which show no text themselves. Each
 * line starts with the places of its pictures in the gallery, such as 2/5.
 */
export function AppCredits({
  pictures,
}: {
  pictures: Pick<AppPicture, "src" | "clip" | "credit" | "note">[];
}) {
  const t = useT();
  const lines = new Map<
    string,
    ReturnType<typeof shown> & { places: string[] }
  >();
  for (const [index, picture] of pictures.entries()) {
    const line = shown(picture);
    if (!line.credits.length && !line.notes.length) continue;
    const key = JSON.stringify(line);
    const places = lines.get(key)?.places ?? [];
    places.push(`${index + 1}/${pictures.length}`);
    lines.set(key, { ...line, places });
  }
  if (!lines.size) return null;
  return (
    <section className="text-sm leading-relaxed text-[var(--b-text-secondary)]">
      <h2 className="m-0 text-sm font-medium">
        <a href={fullCredits} className="hover:underline!">
          {t("templateLanding.assets.imageCredits")}
        </a>
      </h2>
      <ul
        className={
          "m-0 mt-1 max-w-[100ch] list-none space-y-1 p-0 " + creditText
        }
      >
        {[...lines].map(([key, { credits, notes, places }]) => (
          <li key={key}>
            {pictures.length > 1 && <bdi>{places.join(", ")}</bdi>}{" "}
            {notes.map((note) => t(note) + " ")}
            <CreditLine credits={credits} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function shown(picture: Pick<AppPicture, "src" | "clip" | "credit" | "note">) {
  const { credits, note } = slideCredits(picture);
  const own = picture.note && `store.${picture.note}`;
  return { credits, notes: [...new Set([own ?? [], note ?? []].flat())] };
}
