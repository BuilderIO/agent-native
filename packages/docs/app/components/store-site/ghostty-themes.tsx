// i18n-raw-literal-disable-file: English editorial walkthrough on the English review.
import { useT } from "@agent-native/core/client/i18n";

import { GuideInstructions as Text } from "./guide-instructions";
import { TaskClip, TaskCode } from "./task-guide";

const media = "/store-preview/guides/ghostty-themes";
export function GhosttyConfig() {
  const t = useT();
  return (
    <Text
      text={t("store.howto.splitPanes.config")}
      links={{
        configpath: (
          <code
            dir="ltr"
            className="inline-block max-w-full [overflow-wrap:anywhere]"
          >
            ~/.config/ghostty/config.ghostty
          </code>
        ),
      }}
    />
  );
}

export function GhosttyReload() {
  const t = useT();
  return <Text inline text={t("store.howto.splitPanes.reload")} />;
}
const row = "grid min-w-0 gap-6 md:grid-cols-2 md:gap-10 items-start";
export function GhosttyThemes() {
  return (
    <section
      id="themes"
      className="grid min-w-0 scroll-mt-32 gap-7 border-t border-[var(--b-border-subtle)] pt-10 leading-relaxed"
    >
      <h2 className="text-2xl font-medium">
        How to preview and change Ghostty themes
      </h2>
      <p className="m-0 max-w-[68ch] text-[var(--b-text-secondary)]">
        Want to compare popular themes side by side and copy a config line?{" "}
        <a
          className="underline! underline-offset-4"
          href="/apps/guides/ghostty-themes/"
        >
          Browse our Ghostty themes gallery
        </a>
        .
      </p>
      <div className={row}>
        <div className="grid min-w-0 gap-3">
          <p>
            Run <code>ghostty +list-themes</code> in Ghostty. Press <kbd>/</kbd>{" "}
            to search, use the arrow keys to preview a theme and press{" "}
            <kbd>Esc</kbd> to exit. Copy the name exactly.
          </p>
          <p>
            If your Mac can’t find the command, run the picker from the app
            bundle.
          </p>
          <TaskCode name="themePicker" />
        </div>
        <TaskClip
          src={media + "/preview"}
          height={768}
          title="Ghostty theme picker"
          caption="Preview Frappe and Latte before changing your settings."
        />
      </div>
      <div className={row}>
        <div className="grid min-w-0 gap-3">
          <h3 className="text-xl font-medium">Set one theme</h3>
          <GhosttyConfig />
          <p>
            Keep a copy of your current theme line. Replace just that line or
            add it if it’s missing. Substitute the name you chose for Catppuccin
            Mocha.
          </p>
          <p>
            <GhosttyReload />
          </p>
        </div>
        <TaskCode label="config.ghostty" name="singleTheme" />
      </div>
      <div className={row}>
        <div className="grid min-w-0 gap-3">
          <h3 className="text-xl font-medium">
            Match your system’s light and dark modes
          </h3>
          <p>
            To switch automatically, replace the same line with a pair and
            reload. The name after <code>dark:</code> applies in dark mode. A
            comma separates it from the light theme after <code>light:</code>.
          </p>
          <p>
            To compare the colors, download{" "}
            <a className="underline" href={media + "/color-check.sh"} download>
              color-check.sh
            </a>
            , run <code>sh color-check.sh</code> in its folder and switch your
            system appearance.
          </p>
          <p>
            If nothing changes, run <code>ghostty +validate-config</code> and
            check the comma and both names. To undo the change, restore the
            previous line or remove the line you added, then reload.
          </p>
        </div>
        <div className="grid min-w-0 gap-5">
          <TaskCode label="config.ghostty" name="pairTheme" />
          <div className="max-w-[342px]">
            <TaskClip
              src={media + "/switch"}
              width={342}
              height={110}
              title="Ghostty swatches"
              caption="The same swatches change from Latte to Frappe when the system switches to dark mode."
            />
          </div>
        </div>
      </div>
    </section>
  );
}
