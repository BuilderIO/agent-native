import { useT } from "@agent-native/core/client/i18n";

import { GhosttyConfig, GhosttyReload } from "./ghostty-themes";
import { GhosttyThemeExplorer } from "./ghostty-themes-gallery";
import { GuideInstructions as Text } from "./guide-instructions";
import { ModRows } from "./store-mod-rows";
import { useModCopy } from "./store-mods-copy";
import { isReleasedMod, modsForApp } from "./store-mods-data";
import { StoreActions } from "./store-open";
import { useStorePath } from "./store-site-flag";
import { FurtherReading, TaskCode, TaskHero, TaskStep } from "./task-guide";
const featuredGhosttyModIds = new Set([
  "ghostty-toggle-tabs",
  "ghostty-natural-language-terminal",
]);

const extraGhosttyMods = modsForApp("ghostty").filter(
  (mod) =>
    isReleasedMod(mod) &&
    !featuredGhosttyModIds.has(mod.id) &&
    mod.id !== "ghostty-tag-agent",
);

const applyRow =
  "grid min-w-0 items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10";

export default function GhosttyThemesGuide() {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  const tabs = copy.name("ghostty-toggle-tabs");
  const suggest = copy.name("ghostty-natural-language-terminal");
  const links = {
    agent: (
      <a href="/" target="_blank" rel="noopener noreferrer">
        {"Agent-Native"}
      </a>
    ),
    community: (
      <a
        href={path("/apps/store/ghostty/") + "#mods"}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("store.howto.ghosttyThemes.community")}
      </a>
    ),
    tabs: <a href={path("/apps/mods/ghostty-toggle-tabs/")}>{tabs}</a>,
    suggest: (
      <a href={path("/apps/mods/ghostty-natural-language-terminal/")}>
        {suggest}
      </a>
    ),
    shaders: (
      <a href={path("/apps/guides/ghostty-shaders/")}>
        {t("store.howto.ghosttyThemes.shadersLink")}
      </a>
    ),
  };
  return (
    <>
      <TaskHero app="ghostty" title={t("store.howto.ghosttyThemes.title")}>
        <p>
          <Text inline text={t("store.howto.ghosttyThemes.lead")} />
        </p>
      </TaskHero>

      <GhosttyThemeExplorer />

      <section
        id="apply"
        aria-labelledby="apply-heading"
        className="mt-10 grid min-w-0 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <h2
          id="apply-heading"
          className="mb-6 text-2xl font-semibold tracking-tight"
        >
          {t("store.howto.ghosttyThemes.apply")}
        </h2>

        <div className={applyRow + " border-t-0 pt-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              {t("store.howto.ghosttyThemes.pair")}
            </h3>
            <GhosttyConfig />
            <p className="m-0">
              <Text inline text={t("store.howto.ghosttyThemes.set")} />
            </p>
            <p className="m-0">
              <GhosttyReload />{" "}
              <Text inline text={t("store.howto.ghosttyThemes.undo")} />
            </p>
            <p className="m-0">
              <Text
                inline
                text={t("store.howto.ghosttyThemes.shaders")}
                links={links}
              />
            </p>
          </div>
          <div className="grid min-w-0 gap-4">
            <TaskCode label="config.ghostty" name="singleTheme" />
            <TaskCode label="config.ghostty" name="catppuccinPair" />
          </div>
        </div>

        <div className={applyRow + " pb-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              {t("store.howto.ghosttyThemes.browse")}
            </h3>
            <p className="m-0">
              <Text inline text={t("store.howto.ghosttyThemes.picker")} />
            </p>
          </div>
          <TaskCode name="themePicker" framed />
        </div>
      </section>

      <section
        id="customize"
        aria-labelledby="customize-heading"
        className="mt-10 grid min-w-0 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <div className="grid max-w-[74ch] gap-3 pb-6">
          <h2
            id="customize-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            {t("store.howto.ghosttyThemes.customize")}
          </h2>
          <p className="m-0">
            <Text
              inline
              text={t("store.howto.ghosttyThemes.agent")}
              links={links}
            />
          </p>
          <p className="m-0">
            <Text inline text={t("store.howto.ghosttyThemes.prompt")} />
          </p>
          <p className="m-0">
            <Text
              inline
              text={t("store.howto.ghosttyThemes.mods")}
              links={links}
            />
          </p>
          <StoreActions
            type="app"
            id="ghostty"
            guide="task"
            agentNativeLabel={t("store.howto.customization.get", {
              app: "Ghostty",
            })}
            agentNativeDescription={t("store.howto.customization.description")}
          />
        </div>

        <TaskStep
          title={tabs}
          src="/store-preview/mods/ghostty-toggle-tabs"
          poster="/store-preview/mods/ghostty-toggle-tabs-result.webp?v=bebae6b820"
          width={1280}
          height={800}
          caption={t("store.howto.ghosttyThemes.tabsCaption")}
        >
          <p className="m-0">
            <Text
              inline
              text={t("store.howto.ghosttyThemes.tabs")}
              links={links}
            />
          </p>
          <p className="m-0">
            <Text inline text={t("store.howto.ghosttyThemes.disable")} />
          </p>
          <StoreActions
            type="mod"
            id="ghostty-toggle-tabs"
            outline
            align="start"
          />
        </TaskStep>

        <TaskStep
          title={suggest}
          src="/store-preview/mods/ghostty-natural-language-terminal.webp"
          alt={t("store.howto.ghosttyThemes.alt")}
          width={1536}
          height={960}
          caption={t("store.howto.ghosttyThemes.suggestCaption")}
        >
          <p className="m-0">
            <Text
              inline
              text={t("store.howto.ghosttyThemes.suggest")}
              links={links}
            />
          </p>
          <p className="m-0">
            <Text inline text={t("store.howto.ghosttyThemes.manual")} />
          </p>
          <StoreActions
            type="mod"
            id="ghostty-natural-language-terminal"
            outline
            align="start"
          />
        </TaskStep>

        {extraGhosttyMods.length > 0 && (
          <div className="grid gap-3 border-t border-[var(--b-border-subtle)] pt-6">
            <h3 className="m-0 text-lg font-semibold">
              {t("store.howto.ghosttyThemes.more")}
            </h3>
            <ModRows list={extraGhosttyMods} />
          </div>
        )}
      </section>

      <FurtherReading
        links={[
          [
            t("store.howto.splitPanes.title"),
            "/apps/guides/ghostty-split-panes/",
          ],
          [
            t("store.howto.ghosttyThemes.docs"),
            "https://ghostty.org/docs/features/theme",
          ],
          [t("store.howto.splitPanes.review"), "/apps/reviews/ghostty/"],
        ]}
      />
    </>
  );
}
