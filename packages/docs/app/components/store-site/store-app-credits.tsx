import { useT } from "@agent-native/core/client/i18n";

import { pictureCredit } from "./guides/picture-credits";
import type { AppPicture } from "./store-app-pictures";
import { CreditLine } from "./store-guide-parts";
import { creditText, PictureCredit } from "./store-picture-credit";

/**
 * The credits for an app page’s pictures, which show no text themselves. Each
 * line starts with the places of its pictures in the gallery, such as 2/5.
 */
type Line = {
  credit: AppPicture["credit"] | undefined;
  note: AppPicture["note"] | undefined;
  shared: string | undefined;
  places: string[];
};

export function AppCredits({
  pictures,
}: {
  pictures: Pick<AppPicture, "src" | "clip" | "credit" | "note">[];
}) {
  const t = useT();
  const lines = new Map<string, Line>();
  for (const [index, { src, clip, credit, note }] of pictures.entries()) {
    // A clip's credit is filed under its MP4 without the `?v=` version.
    const file = clip?.src.split("?").at(0) ?? src;
    const filed = pictureCredit(file);
    const shared =
      filed &&
      (!credit ||
        (filed.href ? filed.href !== credit.href : filed.maker !== credit.text))
        ? file
        : undefined;
    if (!credit && !shared && !note) continue;
    const key = JSON.stringify([credit, shared && filed, note]);
    const line: Line = lines.get(key) ?? { credit, shared, note, places: [] };
    line.places.push(`${index + 1}/${pictures.length}`);
    lines.set(key, line);
  }
  if (!lines.size) return null;
  return (
    <section className="text-sm leading-relaxed text-[var(--b-text-secondary)]">
      <h2 className="m-0 text-sm font-medium">
        {t("templateLanding.assets.imageCredits")}
      </h2>
      <ul
        className={
          "m-0 mt-1 max-w-[100ch] list-none space-y-1 p-0 " + creditText
        }
      >
        {[...lines].map(([key, { credit, shared, note, places }]) => (
          <li key={key}>
            {pictures.length > 1 && <bdi>{places.join(", ")}</bdi>}{" "}
            {credit && <CreditLine {...credit} />}{" "}
            {shared && <PictureCredit src={shared} prefixed={false} />}{" "}
            {note && t(`store.${note}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
