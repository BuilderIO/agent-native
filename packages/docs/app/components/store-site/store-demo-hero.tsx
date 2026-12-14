import {
  IconBolt,
  IconHash,
  IconMessageCircle,
  IconPencil,
  IconPlug,
  IconPointer,
  IconSearch,
  IconSparkles,
  IconSquare,
  IconTypography,
} from "@tabler/icons-react";

import { apps, mixApps } from "./store-content";
import { useSceneCopy } from "./store-demo-copy";
import {
  appName,
  Cursor,
  icon,
  IconCheck,
  phaseOf,
  Typed,
} from "./store-demo-kit";
import {
  ModDialog,
  placeIn,
  Shot,
  StoryShell,
  type Look,
} from "./store-demo-story";

/* Steps: 0 store, 1-2 connect Claude, 3-4 get FigCraft, 5 open, 6-7 prompt,
   8 edit lands, 9-10 Mod Store opens, 11-13 picks, 14 install, 15 result. */
const steps = [
  1300, 900, 1100, 1000, 1500, 1200, 2300, 1100, 1900, 1100, 900, 900, 900,
  1000, 1500, 4200,
];

const STORE_TILES = mixApps(apps).slice(0, 30);

/* FigCraft screenshot is 1280x800, overlays are placed in those pixels. */
const FW = 1280;
const FH = 800;
const at = placeIn(FW, FH);
const POSTER = { x: 352, y: 92, w: 625, h: 651 };
const HEAD = { x: 376, y: 148, w: 576, h: 144 };
const MODS_BTN = { x: 1096, y: 5, w: 100, h: 26 };

/** Evenodd clip that leaves the poster vivid when the rest of the UI goes dark. */
const hole = (() => {
  const p = (x: number, y: number) => `${(x / FW) * 100}% ${(y / FH) * 100}%`;
  const [x0, y0, x1, y1] = [
    POSTER.x - 6,
    POSTER.y - 6,
    POSTER.x + POSTER.w + 6,
    POSTER.y + POSTER.h + 6,
  ];
  return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${p(x0, y0)}, ${p(x1, y0)}, ${p(x1, y1)}, ${p(x0, y1)}, ${p(x0, y0)})`;
})();

/** Camera per step: centre (% of stage), zoom, and a stronger zoom for narrow screens. */
const look = (s: number): Look =>
  s <= 0
    ? [50, 50, 1]
    : s <= 2
      ? [72, 16, 1.7, 2.2]
      : s <= 4
        ? [14, 20, 1.9, 2.4]
        : s <= 5
          ? [50, 50, 1]
          : s <= 7
            ? [50, 8, 1.7, 2]
            : s <= 8
              ? [50, 22, 1.55, 2]
              : s <= 10
                ? [82, 12, 1.5, 1.9]
                : s <= 14
                  ? [50, 52, 1.12, 1.3]
                  : [50, 50, 1];

const tools = [
  IconPointer,
  IconHash,
  IconSquare,
  IconPencil,
  IconTypography,
  IconMessageCircle,
  IconBolt,
];

/** A small stand-in for each mod: a miniature of the editor it changes. */
function MiniMidnight() {
  return (
    <span className="st-mini" style={{ background: "#1c1c1c" }}>
      <i
        style={{
          left: "0",
          top: "0",
          width: "16%",
          height: "100%",
          background: "#141414",
        }}
      />
      <i
        style={{
          right: "0",
          top: "0",
          width: "20%",
          height: "100%",
          background: "#141414",
        }}
      />
      <i
        style={{
          left: "34%",
          top: "16%",
          width: "32%",
          height: "68%",
          background:
            "linear-gradient(#fde0af 40%, #ff5733 40% 58%, #14304a 58%)",
        }}
      />
      <i
        style={{
          left: "44%",
          bottom: "5%",
          width: "12%",
          height: "7%",
          background: "#2c2c2c",
        }}
      />
    </span>
  );
}

function MiniDock() {
  return (
    <span className="st-mini" style={{ background: "#f2f2f2" }}>
      <i
        style={{
          left: "0",
          top: "0",
          width: "16%",
          height: "100%",
          background: "#fff",
        }}
      />
      <i
        style={{
          right: "0",
          top: "0",
          width: "20%",
          height: "100%",
          background: "#fff",
        }}
      />
      <i
        style={{
          left: "34%",
          top: "16%",
          width: "32%",
          height: "68%",
          background:
            "linear-gradient(#fde0af 40%, #ff5733 40% 58%, #14304a 58%)",
        }}
      />
      <i
        style={{
          left: "22%",
          top: "22%",
          width: "6%",
          height: "52%",
          background: "#232325",
          borderRadius: "0.6em",
        }}
      />
    </span>
  );
}

function MiniFocus() {
  return (
    <span className="st-mini" style={{ background: "#f2f2f2" }}>
      <i
        style={{
          right: "0",
          top: "0",
          width: "20%",
          height: "100%",
          background: "#fff",
        }}
      />
      <i
        style={{
          left: "26%",
          top: "12%",
          width: "42%",
          height: "76%",
          background:
            "linear-gradient(#fde0af 40%, #ff5733 40% 58%, #14304a 58%)",
        }}
      />
      <i
        style={{
          left: "38%",
          bottom: "4%",
          width: "18%",
          height: "7%",
          background: "#fff",
          boxShadow: "0 0 0.4em rgba(0,0,0,.25)",
        }}
      />
    </span>
  );
}

/** App Store, connect Claude, get FigCraft, edit with a prompt, install three mods. */
export function HeroDemo() {
  const c = useSceneCopy();
  const headline = c.heroHeadline.toLocaleUpperCase();
  return (
    <StoryShell
      app={appName("figcraft")}
      label={c.heroLabel}
      durations={steps}
      look={look}
    >
      {({ step, live }) => {
        const inStore = step < 5;
        const connected = step >= 2;
        const typing = phaseOf(step, 6);
        const picked = [step >= 11, step >= 12, step >= 13] as const;
        const modded = step >= 15;
        const cursor =
          step === 0
            ? { x: 62, y: 70, on: false }
            : step === 1
              ? { x: 82.5, y: 9.2, on: true }
              : step === 2
                ? { x: 82.5, y: 9.2, on: true }
                : step === 3
                  ? { x: 8.6, y: 17.6, on: true }
                  : step === 4
                    ? { x: 8.6, y: 17.6, on: true }
                    : step <= 7
                      ? { x: 50, y: 60, on: false }
                      : step === 8
                        ? { x: 50, y: 60, on: false }
                        : step === 9
                          ? { x: 91.3, y: 2.6, on: true }
                          : step === 10
                            ? { x: 91.3, y: 2.6, on: true }
                            : step === 11
                              ? { x: 33, y: 46, on: true }
                              : step === 12
                                ? { x: 50, y: 46, on: true }
                                : step === 13
                                  ? { x: 67, y: 46, on: true }
                                  : step === 14
                                    ? { x: 74, y: 81, on: true }
                                    : { x: 74, y: 81, on: false };
        const click =
          step === 2 || step === 4 || step === 10 || (step >= 11 && step <= 14);
        return (
          <>
            {/* The App Store */}
            <div
              className="st-win"
              data-on={inStore}
              style={{ inset: "1.2em 2em 1.2em" }}
            >
              <div className="st-titlebar">
                <span className="st-dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                <b>{c.storeTitle}</b>
                <span className="st-field">
                  <IconSearch aria-hidden />
                  {c.search}
                </span>
                <span className="st-spacer" />
                <span
                  className="st-pill"
                  data-ok={connected}
                  data-press={step === 2 && !connected}
                >
                  {connected ? (
                    <IconCheck aria-hidden />
                  ) : (
                    <IconPlug aria-hidden />
                  )}
                  {connected ? c.claudeConnected : c.connectClaude}
                </span>
              </div>
              <div className="st-grid">
                {STORE_TILES.map((a, i) => (
                  <div
                    key={a.id}
                    className="st-tile"
                    data-hot={i === 0 && step >= 3 && step <= 4}
                  >
                    <img
                      src={icon(a.id)}
                      alt=""
                      width={48}
                      height={48}
                      loading="lazy"
                      decoding="async"
                    />
                    <b>{a.name}</b>
                    <small>{a.category}</small>
                    <span
                      className="st-get"
                      data-state={
                        i === 0 && step >= 4
                          ? step === 4
                            ? "busy"
                            : "open"
                          : undefined
                      }
                      data-press={i === 0 && step === 4}
                    >
                      {i === 0 && step === 4 ? (
                        <i className="st-bar" />
                      ) : i === 0 && step >= 5 ? (
                        c.open
                      ) : (
                        c.get
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* FigCraft: the real screenshot, with the story painted on top */}
            <div
              className="st-fade"
              data-on={!inStore}
              style={{ position: "absolute", inset: 0 }}
            >
              <Shot
                src="/store-preview/apps/figcraft.webp"
                w={FW}
                h={FH}
                mods={modded}
              >
                <img
                  className="st-theme"
                  src="/store-preview/apps/figcraft.webp"
                  alt=""
                  width={FW}
                  height={FH}
                  loading="lazy"
                  decoding="async"
                  style={{ clipPath: hole }}
                  aria-hidden
                />
                {/* Prompt edit: new headline over the old one */}
                <div
                  className="st-abs st-fade"
                  data-on={step >= 8}
                  style={at(HEAD.x, HEAD.y, HEAD.w, HEAD.h)}
                >
                  <svg
                    viewBox={`0 0 ${HEAD.w} ${HEAD.h}`}
                    width="100%"
                    height="100%"
                    aria-hidden
                  >
                    <rect width={HEAD.w} height={HEAD.h} fill="#fde0af" />
                    <text
                      x="0"
                      y={HEAD.h - 20}
                      textLength={HEAD.w}
                      lengthAdjust="spacingAndGlyphs"
                      fontSize="136"
                      fontWeight="900"
                      fill="#14304a"
                      fontFamily="system-ui, Helvetica, Arial, sans-serif"
                    >
                      {headline}
                    </text>
                  </svg>
                </div>
                <div
                  className="st-abs st-glow st-fade"
                  data-on={step >= 8}
                  style={at(POSTER.x, POSTER.y, POSTER.w, POSTER.h)}
                />
                <div
                  className="st-outline"
                  data-on={step === 8}
                  style={at(HEAD.x - 6, HEAD.y - 6, HEAD.w + 12, HEAD.h + 12)}
                />

                {/* Mods button in the top bar */}
                <div
                  className="st-modsbtn"
                  data-press={step === 10}
                  style={at(MODS_BTN.x, MODS_BTN.y, MODS_BTN.w, MODS_BTN.h)}
                >
                  <IconSparkles aria-hidden />
                  {c.modsButton}
                </div>

                {/* Prompt */}
                <div
                  className="st-prompt"
                  data-on={step >= 6 && step <= 7}
                  style={at(380, 44, 520, 40)}
                >
                  <IconSparkles aria-hidden />
                  <span>
                    <Typed
                      text={c.heroPrompt}
                      phase={typing}
                      live={live}
                      cps={24}
                    />
                    {typing === "typing" ? <i className="st-caret" /> : null}
                  </span>
                </div>

                {/* Mods applied: focus mode, left dock, midnight */}
                <div
                  className="st-abs st-fade"
                  data-on={step >= 15}
                  style={at(50, 36, 212, 764)}
                  aria-hidden
                >
                  <span
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "#1c1c1c",
                    }}
                  />
                </div>
                <div
                  className="st-abs st-fade"
                  data-on={step >= 15}
                  style={at(412, 745, 506, 55)}
                  aria-hidden
                >
                  <span
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "#1c1c1c",
                    }}
                  />
                </div>
                <div
                  className="st-dock"
                  data-on={step >= 15}
                  style={at(286, 230, 38, 290)}
                  aria-hidden
                >
                  {tools.map((Tool, i) => (
                    <span key={i} data-active={i === 4 ? "" : undefined}>
                      <Tool />
                    </span>
                  ))}
                </div>
              </Shot>
            </div>

            {/* Realistic Mod Store sheet */}
            <ModDialog
              on={step >= 10 && step <= 14}
              title={c.modStore}
              search={c.modsSearch}
              tab={c.modsTab}
              cards={[
                {
                  id: "midnight",
                  name: c.modMidnight,
                  author: c.modMidnightBy,
                  summary: c.modMidnightBody,
                  thumb: <MiniMidnight />,
                  picked: picked[0],
                },
                {
                  id: "dock",
                  name: c.modDock,
                  author: c.modDockBy,
                  summary: c.modDockBody,
                  thumb: <MiniDock />,
                  picked: picked[1],
                },
                {
                  id: "focus",
                  name: c.modFocus,
                  author: c.modFocusBy,
                  summary: c.modFocusBody,
                  thumb: <MiniFocus />,
                  picked: picked[2],
                },
              ]}
              footer={
                <span className="st-primary" data-pressed={step === 14}>
                  {c.installThree}
                </span>
              }
            />

            <Cursor x={cursor.x} y={cursor.y} on={cursor.on} click={click} />
          </>
        );
      }}
    </StoryShell>
  );
}
