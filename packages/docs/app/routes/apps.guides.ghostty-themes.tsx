// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import { useStorePath } from "../components/store-site/store-site-flag";
import {
  TaskGuide,
  TaskHero,
  TaskStep,
  TaskCode,
  FurtherReading,
} from "../components/store-site/task-guide";
import { themeGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: themeGuide.title + " | Agent-Native" },
  { name: "description", content: themeGuide.description },
];
const media = "/store-preview/guides/ghostty-themes";
export default function Page() {
  const path = useStorePath();
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="ghostty" title={themeGuide.title}>
        Choose a light theme and a dark theme once. Ghostty can switch between
        them whenever your system appearance changes.
      </TaskHero>
      <TaskStep
        title="1. Preview the available themes"
        height={768}
        src={media + "/preview"}
        caption="Ghostty previews Catppuccin Frappe and Catppuccin Latte."
      >
        <p>
          Run this command in{" "}
          <a
            href={path("/apps/store/ghostty/")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Ghostty
          </a>{" "}
          to open the theme browser.
        </p>
        <TaskCode name="previewThemes" />
        <p>
          Press <strong>/</strong> to search for a name like{" "}
          <code>Catppuccin</code>. Use the arrow keys to compare the previews.
          Note the exact names of a dark and a light theme, then press{" "}
          <strong>Esc</strong> to exit.
        </p>
        <p>
          If your Mac says <code>command not found</code>, use the executable
          inside the app instead.
        </p>
        <TaskCode name="macThemes" />
      </TaskStep>
      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2">
        <div className="grid min-w-0 gap-4">
          <h2 className="text-2xl font-semibold tracking-tight">
            2. Pair the themes in your config
          </h2>
          <p>
            On a Mac, press <strong>Command+,</strong> in Ghostty. On Linux,
            open your existing config. The default path is{" "}
            <code className="inline-block max-w-full break-all text-sm">
              ~/.config/ghostty/config.ghostty
            </code>{" "}
            (just <code>config</code> before 1.2.3).
          </p>
          <p>
            Keep a copy of your current <code>theme</code> line. Replace just
            that line or add one if it’s missing. Substitute your two names,
            keep the comma between them and save.
          </p>
          <TaskCode name="themePair" />
        </div>
        <figure>
          <img
            loading="lazy"
            decoding="async"
            src={media + "/settings.webp"}
            width={500}
            height={60}
            className="h-auto max-w-full"
            alt="Saved Ghostty config with font size 14, horizontal padding 8 and the two Catppuccin themes."
          />
          <figcaption className="mt-2 text-sm">
            The theme changes. Font size and padding stay the same.
          </figcaption>
        </figure>
      </section>
      <TaskStep
        title="3. Check both appearances"
        width={342}
        height={110}
        src={media + "/switch"}
        caption="The same swatches change from Latte to Frappe when the system switches to dark mode."
      >
        <p>
          Reload Ghostty with <strong>Command+Shift+,</strong> on a Mac or{" "}
          <strong>Ctrl+Shift+,</strong> on Linux. Leave some colored output in
          view and switch your system appearance from light to dark.
        </p>
        <p>
          The same lines should stay in place as the background and text colors
          change. Check that you can still read dim text and distinguish
          additions from deletions. Switch back to your usual appearance.
        </p>
        <p>
          If nothing changes, check the spelling and comma in your theme line.
          On a Mac, a later setting in{" "}
          <code className="break-all">
            ~/Library/Application Support/com.mitchellh.ghostty/
          </code>{" "}
          can override the one in <code>~/.config/ghostty/</code>.
        </p>
      </TaskStep>
      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2">
        <div className="grid min-w-0 gap-4">
          <h2 className="text-2xl font-semibold tracking-tight">
            Restore your previous theme
          </h2>
          <p>
            To undo the change, put your original theme line back. If you didn’t
            have one, remove only the line you added. Save and reload as before.
          </p>
          <p>
            Run this check for configuration errors. If it prints a message,
            check the line it names, correct it and reload.
          </p>
          <TaskCode name="validateTheme" />
        </div>
        <figure>
          <img
            loading="lazy"
            decoding="async"
            src={media + "/restore.webp"}
            width={500}
            height={60}
            className="h-auto max-w-full"
            alt="Saved Ghostty config with font size 14, horizontal padding 8 and Catppuccin Mocha."
          />
          <figcaption className="mt-2 text-sm">
            The example restores Catppuccin Mocha and keeps the other settings.
          </figcaption>
        </figure>
      </section>
      <section className="max-w-[78ch] space-y-3 py-6">
        <h2 className="text-2xl font-semibold">Try the color sample</h2>
        <p>
          For the two rows of colors in the video, download and inspect{" "}
          <a href={media + "/color-check.sh"} download>
            color-check.sh
          </a>
          . Run it from the folder where you saved it. The script prints color
          samples and an example diff without editing your config.
        </p>
        <TaskCode name="swatches" />
      </section>
      <FurtherReading
        links={[
          ["Ghostty’s theme guide", "https://ghostty.org/docs/features/theme"],
          ["Set up Ghostty split panes", "/apps/guides/ghostty-split-panes/"],
          ["Ghostty review", "/apps/reviews/ghostty/"],
        ]}
      />
    </TaskGuide>
  );
}
