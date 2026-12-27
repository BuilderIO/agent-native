import { useLocale, useT } from "@agent-native/core/client/i18n";

import type { PageOrders } from "./guides";
import { guideAppNames, type Comparison } from "./store-alternatives-data";
import { editorChoice } from "./store-choices";
import { guideTitle } from "./store-comparison";
import { appIcon, brandIcon, EvenIcon } from "./store-even-icon";
import { useStorePath } from "./store-site-flag";
import { rowGrid, StoreRow } from "./store-tiles";

export function useGuideTitle() {
  const { locale } = useLocale();
  const t = useT();
  return (guide: Comparison) =>
    guideTitle(
      guide,
      locale,
      guide.slug === "tldraw"
        ? t("alternatives.diagram.title")
        : t("alternatives.linkTitle", { product: guide.name }),
    );
}

export function GuideIcon({ guide }: { guide: Comparison }) {
  const { locale } = useLocale();
  const paired =
    guide.slug === "tldraw" ||
    (locale === "en-US" &&
      (editorChoice(guide.slug) ||
        [
          "claude-code",
          "google-chrome",
          "google-photos",
          "capcut",
          "amplitude",
          "superhuman",
        ].includes(guide.slug)));
  return (
    <span
      className="relative flex size-11 shrink-0 items-center justify-center"
      aria-hidden
    >
      {paired && (
        <span className="absolute start-0 top-0">
          <EvenIcon src={appIcon(guide.cover)} size={31} />
        </span>
      )}
      <span
        className={
          paired
            ? "absolute end-0 bottom-0 rounded-[22%] shadow-sm ring-2 ring-[var(--b-bg-page)]"
            : undefined
        }
      >
        <EvenIcon src={brandIcon(guide.slug)} size={paired ? 29 : 40} />
      </span>
    </span>
  );
}

export function GuideLinks({
  list,
  orders = {},
}: {
  list: Comparison[];
  orders?: PageOrders;
}) {
  const titleFor = useGuideTitle();
  const path = useStorePath();
  const t = useT();
  const { locale } = useLocale();
  return (
    <div className={rowGrid}>
      {list.map((guide) => (
        <StoreRow
          key={guide.slug}
          to={path(guide.path)}
          icon={<GuideIcon guide={guide} />}
          name={titleFor(guide)}
          summary={guideAppNames(guide, locale, orders)}
          action={t("alternatives.compare")}
        />
      ))}
    </div>
  );
}
