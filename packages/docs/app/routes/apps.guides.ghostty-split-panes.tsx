// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  GhosttyConfig,
  GhosttyReload,
} from "../components/store-site/ghostty-themes";
import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskClip,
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
        On a Mac, press <kbd>Command+D</kbd> to open a pane on the right or{" "}
        <kbd>Command+Shift+D</kbd> to open one below. Each pane runs its own
        shell.
      </TaskHero>
      <table className="w-full text-left text-sm sm:text-base [&_tr]:border-b [&_tr]:border-[var(--b-border-subtle)] [&_th]:py-3 [&_td]:py-3 [&_td]:ps-2">
        <thead>
          <tr>
            <th>Action</th>
            <th className="ps-2">Mac</th>
            <th className="ps-2">Linux</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Split right", "Command+D", "Ctrl+Shift+O"],
            ["Split below", "Command+Shift+D", "Ctrl+Shift+E"],
            ["Switch between panes", "Command+Option+arrow", "Ctrl+Alt+arrow"],
            ["Close focused pane", "Command+W", "exit"],
          ].map(([action, mac, linux]) => (
            <tr key={action}>
              <th scope="row" className="font-medium">
                {action}
              </th>
              <td>
                <kbd>{mac}</kbd>
              </td>
              <td>
                {linux === "exit" ? (
                  <span>
                    Run <code>exit</code> at an idle prompt
                  </span>
                ) : (
                  <kbd>{linux}</kbd>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <section className="grid items-start gap-8 py-8 lg:grid-cols-2">
        <div className="grid gap-4">
          <h2 className="text-2xl font-semibold">Switch between panes</h2>
          <p>
            Click a pane or use the shortcut with the arrow key pointing toward
            it. The next split divides only the focused pane. For a tall pane on
            the left and two stacked on the right, split right, focus the right
            pane and split below.
          </p>
          <p>
            Before closing a pane, check where the cursor is. On Linux,{" "}
            <kbd>Ctrl+Shift+W</kbd> closes the whole tab. Closing the last pane
            can close the tab or window.
          </p>
        </div>
        <div className="min-w-0">
          <TaskClip
            title="Split Ghostty into three panes"
            src={media + "/B05-stock-splits"}
            width={768}
            height={552}
            caption="The server logs three requests as the tests run. The lower-right pane shows Git status."
          />
        </div>
      </section>
      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2">
        <div className="grid gap-4 min-w-0">
          <h2 className="text-2xl font-semibold">Add your own shortcuts</h2>
          <GhosttyConfig />
          <p>
            Choose a line to add to your existing config. Check for conflicts
            with shortcuts you already use. In each line, the keys before the
            last <code>=</code> trigger the action after it. Press keys joined
            by <code>+</code> together. On a Mac, Alt is Option.
          </p>
          <ul className="list-disc space-y-2 ps-5">
            <li>
              <kbd>Ctrl+Alt+R</kbd> opens a new pane to the right.
            </li>
            <li>
              <kbd>Ctrl+Alt+D</kbd> opens one below the focused pane.
            </li>
            <li>
              <kbd>Ctrl+Alt+L</kbd> moves focus to the pane on the right without
              creating another one.
            </li>
          </ul>
          <p>
            <GhosttyReload /> Try your shortcut. To undo it, remove just the
            line you added and reload.
          </p>
        </div>
        <TaskCode name="splitKeys" label="config.ghostty" />
      </section>
      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2">
        <div className="grid gap-4 min-w-0">
          <h2 className="text-2xl font-semibold">
            Optional: use a two-step shortcut
          </h2>
          <p>
            If you prefer a sequence, add this line and reload. The{" "}
            <code>&gt;</code> means press <kbd>Ctrl+B</kbd>, release both keys,
            then press <kbd>V</kbd> to split right. If tmux already uses{" "}
            <kbd>Ctrl+B</kbd>, pick another prefix.
          </p>
        </div>
        <TaskCode name="split" label="config.ghostty" />
      </section>
      <FurtherReading
        links={[
          [
            "Ghostty shortcut syntax",
            "https://ghostty.org/docs/config/keybind",
          ],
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
