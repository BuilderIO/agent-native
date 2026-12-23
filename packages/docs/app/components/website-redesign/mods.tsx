import { useLocale, useT } from "@agent-native/core/client/i18n";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import { sitePathForLocale } from "../docs-locale";
import { GridInner, PageSection } from "./page-grid";
import { SectionIntro } from "./section-intro";

const picture = (name: string) =>
  `/store-preview/framework/calendar/${name}.webp`;
const VERSIONS = [
  ["original", "original"],
  ["family", "mix-1111"],
  ["freelancer", "freelancer"],
  ["day", "day"],
] as const;
const PARTS = [
  { id: "panel", color: "text-[var(--c-green-400)]" },
  { id: "layout", color: "text-[var(--c-blue-500)]" },
  { id: "button", color: "text-[var(--c-pink-400)]" },
  { id: "look", color: "text-[var(--c-red-400)]" },
] as const;
type Part = (typeof PARTS)[number]["id"];

const small =
  "m-0 font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-2)] leading-[1.4]";

function ringPlace(id: Part, on: Record<Part, boolean>) {
  if (id === "look") return "inset-0 rounded-[var(--b-radius-lg)]";
  if (id === "layout")
    return `left-[1.7%] top-[12%] h-[85%] rounded-[20px] ${on.panel ? "w-[70.7%]" : "w-[96.6%]"}`;
  if (id === "panel")
    return `left-[80.6%] top-[6.4%] h-[92.4%] w-[18.8%] rounded-[16px] ${on.layout ? "!left-[73.1%] !top-[12%] !h-[85%] !w-[25.2%] !rounded-[20px]" : ""}`;
  if (on.layout)
    return "left-[76.3%] top-[2.9%] h-[6.8%] w-[11%] rounded-[16px]";
  return `top-[0.6%] h-[4.3%] w-[7.2%] rounded-[7px] ${on.panel ? "left-[58.1%]" : "left-[77.9%]"}`;
}

function Screen({ name, eager }: { name: string; eager?: boolean }) {
  return (
    <img
      src={picture(name)}
      alt=""
      width={1600}
      height={1000}
      loading={eager ? undefined : "lazy"}
      className="block h-auto w-full rounded-[var(--b-radius-lg)] outline outline-1 outline-[var(--b-border-title-row)]"
    />
  );
}

function Versions() {
  const t = useT();
  return (
    <GridInner className="grid grid-cols-2 gap-px border border-b-0 border-solid border-[var(--b-border-subtle)] bg-[var(--b-border-subtle)] mobile:grid-cols-1">
      {VERSIONS.map(([id, name]) => (
        <figure
          key={id}
          className="m-0 flex flex-col gap-[var(--spacing-4)] bg-[var(--b-bg-page)] p-[var(--spacing-10)] pb-[var(--spacing-8)] mobile:p-[var(--spacing-6)]"
        >
          <Screen name={name} />
          <figcaption
            className={`${small} font-medium text-[var(--b-text-primary)]`}
          >
            {t(`homepage.mods.versions.${id}`)}
          </figcaption>
        </figure>
      ))}
    </GridInner>
  );
}

function Switches() {
  const t = useT();
  const [on, setOn] = useState<Record<Part, boolean>>({
    look: true,
    layout: true,
    panel: true,
    button: true,
  });
  const mix = [on.look, on.layout, on.panel, on.button].map(Number).join("");
  return (
    <GridInner className="grid grid-cols-3 border-t border-solid border-[var(--b-border-subtle)] mobile:grid-cols-1">
      <div className="col-span-2 p-[var(--spacing-10)] mobile:col-span-1 mobile:p-[var(--spacing-6)]">
        <div className="relative">
          <Screen name={`mix-${mix}`} eager />
          {PARTS.map(
            ({ id, color }) =>
              on[id] && (
                <div
                  key={id}
                  aria-hidden="true"
                  className={`pointer-events-none absolute border-[3px] border-solid border-current mobile:border-2 ${color} ${ringPlace(id, on)}`}
                />
              ),
          )}
        </div>
      </div>
      <div className="flex flex-col p-[var(--spacing-10)] mobile:p-[var(--spacing-6)] mobile:pt-0">
        <p
          className={`${small} pb-[var(--spacing-3)] text-[var(--b-text-secondary)]`}
        >
          {t("homepage.mods.parts.title")}
        </p>
        {PARTS.map(({ id, color }) => (
          <button
            key={id}
            type="button"
            role="switch"
            aria-checked={on[id]}
            onClick={() => setOn({ ...on, [id]: !on[id] })}
            className="flex h-[48px] w-full cursor-pointer items-center gap-[var(--spacing-3)] border-0 border-t border-solid border-[var(--b-border-default)] bg-transparent p-0 text-start font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-heading-6)] font-medium text-[var(--b-text-primary)]"
          >
            <span
              aria-hidden="true"
              className={`size-[18px] shrink-0 rounded-[5px] border-[3px] border-solid border-current ${color}`}
            />
            <span className="flex-1">{t(`homepage.mods.parts.${id}`)}</span>
            <span
              aria-hidden="true"
              className={`flex h-[26px] w-[44px] items-center rounded-full p-[3px] ${on[id] ? "justify-end bg-[var(--b-text-primary)]" : "justify-start bg-[var(--b-border-title-row)]"}`}
            >
              <span className="size-[20px] rounded-full bg-[var(--b-bg-page)]" />
            </span>
          </button>
        ))}
        <figure className="m-0 mt-auto flex flex-col gap-[var(--spacing-3)] pt-[var(--spacing-6)] mobile:hidden">
          <Screen name="original" />
          <figcaption className={`${small} text-[var(--b-text-secondary)]`}>
            {t("homepage.mods.versions.original")}
          </figcaption>
        </figure>
      </div>
    </GridInner>
  );
}

export function Mods() {
  const t = useT();
  const { locale } = useLocale();
  const [params] = useSearchParams();

  return (
    <PageSection>
      <SectionIntro title={t("homepage.mods.title")}>
        {t("homepage.mods.body")}{" "}
        <Link
          to={sitePathForLocale("/docs/mod-cli-publish", locale)}
          className="whitespace-nowrap text-[var(--b-text-primary)] underline decoration-[var(--b-text-muted)] underline-offset-4 hover:decoration-[var(--b-text-primary)]"
        >
          {t("homepage.mods.link")}
        </Link>
      </SectionIntro>
      {params.get("take") === "b" ? <Switches /> : <Versions />}
    </PageSection>
  );
}
