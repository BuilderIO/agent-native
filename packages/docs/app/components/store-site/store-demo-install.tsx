import { IconSparkles } from "@tabler/icons-react";

import { useSceneCopy } from "./store-demo-copy";
import { Cursor, IconCheck } from "./store-demo-kit";
import {
  ModDialog,
  placeIn,
  Shot,
  StoryShell,
  type Look,
} from "./store-demo-story";
import { useModCopy } from "./store-mods-copy";

/* Steps: 0 before, 1 open Mods, 2 browse, 3 press Install, 4 installed,
   5 after (zoom on the new sidebar), 6 hold. */
const steps = [1800, 1100, 1300, 1000, 1400, 1700, 4200];

/* T3 screenshot is 2200x1708; overlays are placed in 1x pixels. */
const W = 1100;
const H = 854;
const at = placeIn(W, H);

const look = (s: number): Look =>
  s <= 0
    ? [50, 50, 1]
    : s === 1
      ? [84, 8, 1.8, 2.2]
      : s <= 4
        ? [50, 52, 1.1, 1.25]
        : s === 5
          ? [14, 24, 1.9, 2.3]
          : [50, 50, 1];

const THUMBS: Record<string, [string, number, number]> = {
  "simple-sidebar": ["/store-preview/mods/simple-sidebar.webp", 960, 600],
  "browser-element-picker": [
    "/store-preview/mods/browser-element-picker.webp",
    960,
    600,
  ],
  "merge-review-draft-tray": [
    "/store-preview/mods/merge-review-draft-tray.webp",
    640,
    400,
  ],
};

const AUTHORS: Record<string, string> = {
  "simple-sidebar": "@maya",
  "browser-element-picker": "@devon",
  "merge-review-draft-tray": "@priya",
};

const THREAD_TIMES = ["3m", "3m", "26m", "26m", "26m", "27m", "8m"];
const THREAD_DOTS = [false, false, false, true, true, true, false];

/** Install a mod someone else made and watch the app change, before and after. */
export function InstallDemo() {
  const c = useSceneCopy();
  const m = useModCopy();
  const threads = c.sidebarThreads;
  return (
    <StoryShell
      app="T3 Code"
      label={c.installLabel}
      durations={steps}
      look={look}
      ratio={`${W} / ${H}`}
    >
      {({ step }) => {
        const open = step >= 2 && step <= 4;
        const after = step >= 5;
        const cursor =
          step === 0
            ? { x: 60, y: 60, on: false }
            : step === 1
              ? { x: 83.4, y: 3.1, on: true }
              : step === 2
                ? { x: 31.5, y: 60, on: true }
                : step <= 4
                  ? { x: 31.5, y: 60, on: true }
                  : { x: 31.5, y: 60, on: false };
        return (
          <>
            <Shot src="/store-preview/apps/t3.webp" w={2200} h={1708} space={W}>
              {/* Simple Sidebar, applied: a calm flat list under a blueprint header */}
              <div
                className="st-abs st-side st-fade"
                data-on={after}
                style={at(0, 100, 255, 660)}
                aria-hidden
              >
                <ul>
                  {threads.map((name, i) => (
                    <li key={name} data-active={i === 4 ? "" : undefined}>
                      <span>{name}</span>
                      <time>
                        {THREAD_DOTS[i] ? <i /> : null}
                        {THREAD_TIMES[i]}
                      </time>
                    </li>
                  ))}
                </ul>
              </div>
              <div
                className="st-abs st-sidehead st-fade"
                data-on={after}
                style={at(0, 0, 255, 74)}
                aria-hidden
              />
              <div
                className="st-modsbtn"
                data-press={step === 1}
                data-dark=""
                style={at(868, 12, 104, 28)}
              >
                <IconSparkles aria-hidden />
                {c.modsButton}
              </div>
            </Shot>

            <span className="st-tag" data-on={!after}>
              {c.installBefore}
            </span>
            <span className="st-tag" data-on={after}>
              {c.installAfter}
            </span>

            <ModDialog
              on={open}
              title={c.modStore}
              search={c.modsSearch}
              tab={c.modsTab}
              cards={Object.keys(THUMBS).map((id) => {
                const [src, w, h] = THUMBS[id];
                const first = id === "simple-sidebar";
                const state = first
                  ? step === 3
                    ? "busy"
                    : step >= 4
                      ? "done"
                      : undefined
                  : undefined;
                return {
                  id,
                  name: m.name(id),
                  author: AUTHORS[id],
                  summary: m.summary(id),
                  picked: state === "done",
                  thumb: (
                    <img
                      src={src}
                      alt=""
                      width={w}
                      height={h}
                      loading="lazy"
                      decoding="async"
                    />
                  ),
                  action: (
                    <span
                      className="st-install"
                      data-state={state}
                      data-press={first && step === 3}
                    >
                      {state === "done" ? <IconCheck aria-hidden /> : null}
                      {state === "done"
                        ? c.installed
                        : state === "busy"
                          ? c.installing
                          : c.installButton}
                    </span>
                  ),
                };
              })}
            />

            <Cursor
              x={cursor.x}
              y={cursor.y}
              on={cursor.on}
              click={step === 1 || step === 3}
            />
          </>
        );
      }}
    </StoryShell>
  );
}
