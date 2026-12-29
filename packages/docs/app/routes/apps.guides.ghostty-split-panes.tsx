// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskCode,
} from "../components/store-site/task-guide";
import { ghosttyGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: ghosttyGuide.title + " | Agent-Native" },
  { name: "description", content: ghosttyGuide.description },
];
const media = "/store-preview/guides/ghostty-split-panes";
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="ghostty" title={ghosttyGuide.title}>
        Keep your server output visible while you run tests. Set up three panes
        in one Ghostty window, then switch between them without reaching for the
        mouse.
      </TaskHero>
      <TaskStep
        title="1. Add shortcuts to your config"
        height={768}
        src={media + "/B05-1"}
        caption="The example adds split shortcuts and dims inactive panes."
      >
        <p>
          On a Mac, press <strong>Command+,</strong> in Ghostty. On Linux, open
          your existing config. The default file is{" "}
          <code className="inline-block max-w-full break-all text-sm">
            ~/.config/ghostty/config.ghostty
          </code>{" "}
          (just <code>config</code> before 1.2.3).
        </p>
        <p>
          Check whether your terminal, shell or tmux already uses{" "}
          <strong>Ctrl+B</strong>. If so, replace <code>ctrl+b</code> throughout
          the example with a free shortcut. Keep your other settings. If you
          already dim inactive panes, skip the last line.
        </p>
        <p>
          Add these lines and save. Reload with <strong>Command+Shift+,</strong>{" "}
          on a Mac or <strong>Ctrl+Shift+,</strong> on Linux.
        </p>
        <TaskCode name="splits" />
      </TaskStep>
      <TaskStep
        title="2. Split the window into three panes"
        height={768}
        src={media + "/B05-2"}
        caption="One full-height pane sits beside two smaller panes."
      >
        <p>
          Start in your project folder. Press <strong>Ctrl+B</strong>, release
          both keys, then press <strong>V</strong> to open a pane on the right.
          Use your own prefix if you changed it.
        </p>
        <p>
          With the right pane active, press <strong>Ctrl+B</strong> then{" "}
          <strong>S</strong> to split it into two. The lower-right pane should
          have focus. If the layout looks different, check which pane had the
          cursor when you split it.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Run your server and tests in separate panes"
        height={768}
        src={media + "/B05-3"}
        caption="The server listens on port 4173 above the passing test."
      >
        <p>
          From the lower-right pane, press <strong>Ctrl+B</strong>, release,
          then press <strong>K</strong> to move up. Check that you’re in your
          project folder and start your server.
        </p>
        <p>
          Press <strong>Ctrl+B</strong> then <strong>J</strong> to move down.
          Check the folder here too, then run your tests. You can read the
          results while the server keeps running above.
        </p>
        <p>
          Use the same prefix with <strong>H</strong> and <strong>L</strong> to
          move left and right. Try <strong>Z</strong> after the prefix to
          enlarge a pane, then repeat to return to the layout.
        </p>
      </TaskStep>
      <section className="max-w-[78ch] space-y-3 py-6">
        <h2 className="text-2xl font-semibold">Try the example project</h2>
        <p>
          To follow the video with Node.js, unzip the{" "}
          <a href={media + "/practice.zip"} download>
            practice project and shortcuts
          </a>
          . In both right panes, open the extracted <code>demo-project</code>{" "}
          folder. Run <code>node server.mjs</code> in the upper-right pane and{" "}
          <code>node --test</code> in the lower-right pane.
        </p>
        <TaskCode name="server" />
        <TaskCode name="tests" />
        <h2 className="pt-4 text-2xl font-semibold">Restore your shortcuts</h2>
        <p>
          Click the server pane before pressing <strong>Ctrl+C</strong> to stop
          the server. Save your work and close any extra panes. Remove only the
          lines you added, restore any previous bindings or opacity setting and
          reload Ghostty. Try your original shortcuts again.
        </p>
      </section>
      <FurtherReading
        links={[
          ["Ghostty configuration files", "https://ghostty.org/docs/config"],
          [
            "Ghostty shortcut actions",
            "https://ghostty.org/docs/config/keybind/reference",
          ],
          ["Ghostty review", "/apps/reviews/ghostty/"],
        ]}
      />
    </TaskGuide>
  );
}
