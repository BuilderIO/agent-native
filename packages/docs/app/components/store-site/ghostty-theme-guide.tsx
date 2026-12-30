import { useT } from "@agent-native/core/client/i18n";

import { GhosttyConfig, GhosttyReload } from "./ghostty-themes";
import { GhosttyThemeExplorer } from "./ghostty-themes-gallery";
import { GuideInstructions as Text } from "./guide-instructions";
import { useStorePath } from "./store-site-flag";
import {
  FurtherReading,
  TaskCode,
  TaskCustomization,
  TaskHero,
} from "./task-guide";
const applyRow =
  "grid min-w-0 items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10";

export default function GhosttyThemesGuide() {
  const t = useT();
  const path = useStorePath();
  const links = {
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

      <TaskCustomization
        title={t("store.howto.ghosttyThemes.customize")}
        src="/store-preview/mods/ghostty-toggle-tabs"
        width={1280}
        height={800}
        caption={t("store.howto.ghosttyThemes.tabsCaption")}
        app="Ghostty"
        id="ghostty"
        mods={["ghostty-toggle-tabs", "ghostty-natural-language-terminal"]}
        prompt={t("store.howto.ghosttyThemes.prompt")}
      />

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
