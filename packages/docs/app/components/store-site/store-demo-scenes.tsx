import { IconSparkles } from "@tabler/icons-react";

import { useSceneCopy, type SceneCopy } from "./store-demo-copy";
import {
  appName,
  Bar,
  Chip,
  Cursor,
  DemoShell,
  FigScene,
  IconMessageCircle,
  phaseOf,
  PromptBar,
  Poster,
  Typed,
  type FigCopy,
} from "./store-demo-kit";

/**
 * Camera for narrow containers: centre the view on (cx, cy), as a percentage of
 * the stage, at the given zoom. Wide containers ignore it.
 */
const look = (cx: number, cy: number, zoom: number) => {
  const origin = (c: number) =>
    Math.min(100, Math.max(0, ((c - 50 / zoom) / (1 - 1 / zoom)) * 1));
  return [origin(cx), origin(cy), zoom] as const;
};

const figCopy = (c: SceneCopy): FigCopy => ({
  layers: c.layers,
  layerNames: c.layerNames,
  posterTitle: c.posterTitle,
  posterTitleNew: c.posterTitleNew,
  posterSub: c.posterSub,
  doc: c.doc,
  locked: c.locked,
  modsButton: c.modsButton,
});

export { HeroDemo } from "./store-demo-hero";
export { InstallDemo } from "./store-demo-install";

/* -------------------------------------------------------------- prompt --- */

const promptSteps = [1200, 2800, 1600, 1500, 3200];

/** Prompt in, a new tool and a locked poster out. */
export function PromptDemo() {
  const c = useSceneCopy();
  return (
    <DemoShell
      app={appName("figcraft")}
      label={c.promptLabel}
      caption={c.promptCaption}
      durations={promptSteps}
      camera={(s) => (s <= 1 ? look(50, 78, 1.5) : look(40, 40, 1.5))}
    >
      {({ step, live }) => {
        const typing = phaseOf(step, 1);
        return (
          <>
            <FigScene
              copy={figCopy(c)}
              on
              mods={false}
              toolState={step < 3 ? "hidden" : step === 3 ? "shown" : "active"}
              swapped={false}
              edit={step === 3}
              lock={step >= 4}
              lite
              posterWidth="19em"
            >
              <PromptBar on={step >= 1 && step <= 3}>
                <Typed
                  text={c.promptText}
                  phase={typing}
                  live={live}
                  cps={30}
                />
                {typing === "typing" ? <i className="sd-caret" /> : null}
              </PromptBar>
              <Chip on={step === 2} busy above>
                {c.promptBuilding}
              </Chip>
              <Chip on={step >= 4}>{c.promptDone}</Chip>
            </FigScene>
          </>
        );
      }}
    </DemoShell>
  );
}

/* --------------------------------------------------------------- agent --- */

const agentSteps = [1200, 1100, 2600, 1300, 1900, 1300, 3200];

/** One comment, one agent, two apps: the poster changes and lands in the deck. */
export function AgentDemo() {
  const c = useSceneCopy();
  return (
    <DemoShell
      app={appName("figcraft")}
      label={c.agentLabel}
      caption={c.agentCaption}
      durations={agentSteps}
      camera={(s) => (s <= 4 ? look(35, 50, 1.4) : look(68, 40, 1.4))}
    >
      {({ step, live }) => {
        const typing = phaseOf(step, 2);
        const cursor =
          step === 0
            ? { x: 40, y: 82, on: false }
            : step === 1
              ? { x: 25.5, y: 28, on: true }
              : { x: 30, y: 52, on: false };
        return (
          <>
            <FigScene
              copy={figCopy(c)}
              on
              mods={false}
              toolState="hidden"
              swapped={step >= 4}
              edit={false}
              lock={false}
              lite
              posterWidth="13em"
              style={{ inset: "4em auto 4em 2em", width: "44em" }}
              pulse={step === 4}
            >
              <div
                className="sd-pin"
                style={{ left: "22em", top: "9em" }}
                aria-hidden
              >
                <IconMessageCircle />
              </div>
              <div
                className="sd-thread"
                data-on={step >= 1 && step <= 4}
                style={{ left: "12em", top: "11em" }}
              >
                <p>
                  <Typed text={c.comment} phase={typing} live={live} cps={32} />
                </p>
                <div className="sd-reply" data-on={step >= 3}>
                  <span className="sd-avatar">
                    <IconSparkles aria-hidden />
                  </span>
                  <span>{step >= 4 ? c.replied : c.working}</span>
                </div>
              </div>
            </FigScene>

            <div className="sd-win sd-deck">
              <Bar app="deckcraft">
                <b>{appName("deckcraft")}</b>
              </Bar>
              <div className="sd-dbody">
                <div className="sd-slide">
                  <h5>{c.deckTitle}</h5>
                  <div className="sd-bars">
                    <i />
                    <i />
                    <i />
                  </div>
                  <div className="sd-slot" data-filled={step >= 5}>
                    <Poster
                      title={c.posterTitle}
                      newTitle={c.posterTitleNew}
                      sub={c.posterSub}
                      swapped
                      edit={false}
                      width="100%"
                    />
                  </div>
                </div>
                <div className="sd-thumbs">
                  <i className="sd-thumb" />
                  <i className="sd-thumb" data-active={step >= 5} />
                  <i className="sd-thumb" />
                </div>
              </div>
              <Chip on={step >= 5}>{c.deckAdded}</Chip>
            </div>

            <Cursor
              x={cursor.x}
              y={cursor.y}
              on={cursor.on}
              click={step === 1}
            />
          </>
        );
      }}
    </DemoShell>
  );
}
