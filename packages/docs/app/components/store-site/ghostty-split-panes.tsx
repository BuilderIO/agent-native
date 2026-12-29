import { useT } from "@agent-native/core/client/i18n";

import { GhosttyConfig, GhosttyReload } from "./ghostty-themes";
import { GuideInstructions as Text } from "./guide-instructions";
import { FurtherReading, TaskHero, TaskClip, TaskCode } from "./task-guide";

const media = "/store-preview/guides/ghostty-split-panes";
const right = "Command+D";
const below = "Command+Shift+D";

export default function GhosttySplitPanes() {
  const t = useT();
  return (
    <>
      <TaskHero app="ghostty" title={t("store.howto.splitPanes.title")}>
        <Text
          text={t("store.howto.splitPanes.lead")}
          links={{
            splitright: <kbd dir="ltr">{right}</kbd>,
            splitbelow: <kbd dir="ltr">{below}</kbd>,
          }}
        />
      </TaskHero>
      <table className="w-full table-fixed text-start text-sm [overflow-wrap:anywhere] sm:table-auto sm:text-base [&_tr]:border-b [&_tr]:border-[var(--b-border-subtle)] [&_th]:text-start [&_th]:py-3 [&_td]:py-3 [&_td]:ps-2">
        <thead>
          <tr>
            <th>{t("store.howto.splitPanes.action")}</th>
            <th className="ps-2">
              <bdi>Mac</bdi>
            </th>
            <th className="ps-2">
              <bdi>Linux</bdi>
            </th>
          </tr>
        </thead>
        <tbody>
          {[
            [t("store.howto.splitPanes.right"), right, "Ctrl+Shift+O"],
            [t("store.howto.splitPanes.below"), below, "Ctrl+Shift+E"],
            [
              t("store.howto.splitPanes.switch"),
              "Command+Option+arrow",
              "Ctrl+Alt+arrow",
            ],
            [t("store.howto.splitPanes.close"), "Command+W", "exit"],
          ].map(([action, mac, linux]) => (
            <tr key={mac}>
              <th scope="row" className="font-medium">
                {action}
              </th>
              <td>
                <kbd dir="ltr">{mac}</kbd>
              </td>
              <td>
                {linux === "exit" ? (
                  <Text
                    text={t("store.howto.splitPanes.exit")}
                    links={{ quit: <code dir="ltr">{linux}</code> }}
                  />
                ) : (
                  <kbd dir="ltr">{linux}</kbd>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <section className="grid items-start gap-8 py-8 lg:grid-cols-2">
        <div className="grid min-w-0 gap-4 [overflow-wrap:anywhere]">
          <h2 className="text-2xl font-semibold">
            {t("store.howto.splitPanes.switch")}
          </h2>
          <p>{t("store.howto.splitPanes.focus")}</p>
          <Text
            text={t("store.howto.splitPanes.warning")}
            links={{ closetab: <kbd dir="ltr">Ctrl+Shift+W</kbd> }}
          />
        </div>
        <div className="min-w-0">
          <TaskClip
            title={t("store.howto.splitPanes.clip")}
            src={media + "/B05-stock-splits"}
            width={768}
            height={552}
            caption={t("store.howto.splitPanes.caption")}
          />
        </div>
      </section>
      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2">
        <div className="grid gap-4 min-w-0 [overflow-wrap:anywhere]">
          <h2 className="text-2xl font-semibold">
            {t("store.howto.splitPanes.custom")}
          </h2>
          <GhosttyConfig />
          <Text
            text={t("store.howto.splitPanes.bind")}
            links={{
              equals: <code dir="ltr">=</code>,
              plus: <code dir="ltr">+</code>,
            }}
          />
          <ul className="list-disc space-y-2 ps-5">
            <li>
              <Text
                text={t("store.howto.splitPanes.newRight")}
                links={{ shortcut: <kbd dir="ltr">Ctrl+Alt+R</kbd> }}
              />
            </li>
            <li>
              <Text
                text={t("store.howto.splitPanes.newBelow")}
                links={{ shortcut: <kbd dir="ltr">Ctrl+Alt+D</kbd> }}
              />
            </li>
            <li>
              <Text
                text={t("store.howto.splitPanes.moveRight")}
                links={{ shortcut: <kbd dir="ltr">Ctrl+Alt+L</kbd> }}
              />
            </li>
          </ul>
          <p>
            <GhosttyReload /> {t("store.howto.splitPanes.undo")}
          </p>
        </div>
        <div dir="ltr" className="min-w-0">
          <TaskCode name="splitKeys" label="config.ghostty" />
        </div>
      </section>
      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2">
        <div className="grid gap-4 min-w-0 [overflow-wrap:anywhere]">
          <h2 className="text-2xl font-semibold">
            {t("store.howto.splitPanes.optional")}
          </h2>
          <Text
            text={t("store.howto.splitPanes.sequence")}
            links={{
              then: <code dir="ltr">&gt;</code>,
              prefix: <kbd dir="ltr">Ctrl+B</kbd>,
              second: <kbd dir="ltr">V</kbd>,
            }}
          />
        </div>
        <div dir="ltr" className="min-w-0">
          <TaskCode name="split" label="config.ghostty" />
        </div>
      </section>
      <FurtherReading
        links={[
          [
            t("store.howto.splitPanes.syntax"),
            "https://ghostty.org/docs/config/keybind",
          ],
          [
            t("store.howto.splitPanes.actions"),
            "https://ghostty.org/docs/config/keybind/reference",
          ],
          [t("store.howto.splitPanes.review"), "/apps/reviews/ghostty/"],
        ]}
      />
    </>
  );
}
