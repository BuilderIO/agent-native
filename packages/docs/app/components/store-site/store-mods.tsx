import { useLocale, useT } from "@agent-native/core/client/i18n";
import { IconArrowRight } from "@tabler/icons-react";
import { Link } from "react-router";

import { sitePathForLocale } from "../docs-locale";
import { apps } from "./store-content";

const mods = [
  ["simple-sidebar", "Simple Sidebar", "sidebarMod"],
  ["browser-element-picker", "Browser Element Picker", "pickerMod"],
  ["corners", "Squarer controls", "cornersMod"],
  ["scrollbar", "Wider scrollbars", "scrollMod"],
] as const;

export function StoreMods() {
  const t = useT();
  const { locale } = useLocale();
  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="m-0 text-2xl font-medium tracking-tight">
          {t("store.mods")}
        </h3>
        <Link
          to={sitePathForLocale("/docs/mods", locale)}
          className="inline-flex items-center gap-1 text-sm font-medium"
        >
          {t("guides.modTitle")} <IconArrowRight size={16} aria-hidden />
        </Link>
      </div>
      <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2">
        {mods.map(([icon, name, copy]) => (
          <li
            key={icon}
            className="flex items-start gap-5 rounded-2xl border border-solid border-[var(--b-border-default)] p-5"
          >
            <div className="relative shrink-0">
              <img
                src={`/store-preview/icons/${icon}.svg`}
                width={56}
                height={56}
                loading="lazy"
                decoding="async"
                className="size-14 rounded-xl"
                alt=""
              />
              <img
                src="/store-preview/icons/t3.png"
                width={24}
                height={24}
                loading="lazy"
                decoding="async"
                className="absolute -right-1 -bottom-1 size-6 rounded-lg ring-2 ring-[var(--b-bg-raised)]"
                alt=""
              />
            </div>
            <div>
              <h4 className="m-0 text-[17px] font-semibold">{name}</h4>
              <p className="my-1 text-[15px] leading-snug text-[var(--b-text-secondary)]">
                {t(`store.${copy}`)}
              </p>
              <span className="text-xs text-[var(--b-text-secondary)]">
                {apps.find((app) => app.id === "t3")?.name}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
