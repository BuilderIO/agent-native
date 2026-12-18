import { useT } from "@agent-native/core/client/i18n";
import {
  IconCheck,
  IconCircle,
  IconHandStop,
  IconLock,
  IconMessageCircle,
  IconPencil,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconPointer,
  IconSparkles,
  IconSquare,
  IconTypography,
  IconArrowUp,
} from "@tabler/icons-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { apps } from "./store-content";
import { joinPlayback } from "./store-demo-playback";

import "./store-demo.css";

export type Vars = CSSProperties & Record<`--${string}`, string | number>;

export const icon = (id: string) =>
  `/store-preview/icons/${apps.find((a) => a.id === id)?.icon ?? id + ".png"}`;
export const appName = (id: string) =>
  apps.find((a) => a.id === id)?.name ?? id;

/**
 * Drives a looping, step-based story. Steps advance only while this is the most
 * centred visible demo on the page and it is not paused. With reduced motion it
 * rests on the last step until the visitor presses play. Pressing play on a
 * demo plays it right away, until the next scroll.
 */
export function useDemoSteps(
  durations: readonly number[],
  {
    suspended = false,
    reducedStep = durations.length - 1,
    restartKey = 0,
  }: { suspended?: boolean; reducedStep?: number; restartKey?: number } = {},
) {
  const frameRef = useRef<HTMLDivElement>(null);
  const last = durations.length - 1;
  const [reduced, setReduced] = useState(false);
  const [active, setActive] = useState(false);
  const playback = useRef<ReturnType<typeof joinPlayback> | null>(null);
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const joined = joinPlayback(el, setActive);
    playback.current = joined;
    return () => {
      playback.current = null;
      joined.leave();
    };
  }, []);

  const paused = userPaused ?? reduced;
  const live = active && !paused && !suspended;

  useEffect(() => {
    if (!live) return;
    const timer = window.setTimeout(
      () => setStep((s) => (s >= last ? 0 : s + 1)),
      durations[step],
    );
    return () => window.clearTimeout(timer);
  }, [live, step, durations, last, restartKey]);

  return {
    frameRef,
    step: reduced && userPaused === null ? reducedStep : step,
    live,
    paused,
    toggle: () => {
      if (paused) playback.current?.claim();
      setUserPaused(!paused);
    },
  };
}

type Camera = readonly [x: number, y: number, zoom: number];

/**
 * The shared frame: an 80em wide stage that scales with its container, a pause
 * button and a caption. Narrow containers zoom the camera into the action.
 */
export function DemoShell({
  app,
  label,
  caption,
  durations,
  ratio = "16 / 10",
  camera,
  children,
}: {
  app: string;
  label: string;
  caption: string;
  durations: readonly number[];
  ratio?: string;
  camera?: (step: number) => Camera;
  children: (state: { step: number; live: boolean }) => ReactNode;
}) {
  const t = useT();
  const { frameRef, step, live, paused, toggle } = useDemoSteps(durations);
  const cam = camera?.(step);
  const camStyle: Vars | undefined = cam
    ? { "--ox": `${cam[0]}%`, "--oy": `${cam[1]}%`, "--zs": cam[2] }
    : undefined;
  return (
    <figure className="m-0 w-full min-w-0">
      <div className="sd-frame" ref={frameRef}>
        <div
          className="sd-stage"
          role="img"
          aria-label={label}
          data-step={step}
          style={{ "--sd-ratio": ratio } as Vars}
        >
          <div className="sd-cam" style={camStyle}>
            <div className="sd-in">{children({ step, live })}</div>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 flex items-center gap-3 text-start text-[length:var(--b-t-paragraph-2)] leading-[1.45] text-[var(--b-text-secondary)]">
        <button
          type="button"
          aria-label={
            paused ? t("store.play", { app }) : t("store.pause", { app })
          }
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-solid border-[var(--b-border-default)] bg-transparent text-[var(--b-text-primary)] hover:bg-[var(--b-bg-raised)] focus-visible:outline-2 focus-visible:outline-offset-2"
          onClick={toggle}
        >
          {paused ? (
            <IconPlayerPlayFilled size={14} />
          ) : (
            <IconPlayerPauseFilled size={14} />
          )}
        </button>
        <span className="min-w-0 text-pretty">{caption}</span>
      </figcaption>
    </figure>
  );
}

/** Types `text` out while `phase` is "typing", rests on all of it afterwards. */
export function Typed({
  text,
  phase,
  live,
  cps = 28,
}: {
  text: string;
  phase: "before" | "typing" | "done";
  live: boolean;
  cps?: number;
}) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (phase === "before") setCount(0);
  }, [phase]);
  useEffect(() => {
    if (phase !== "typing" || !live) return;
    const timer = window.setInterval(
      () => setCount((n) => Math.min(n + 1, text.length)),
      1000 / cps,
    );
    return () => window.clearInterval(timer);
  }, [phase, live, text, cps]);
  return <>{phase === "done" ? text : text.slice(0, count)}</>;
}

export const phaseOf = (step: number, typing: number) =>
  step < typing ? "before" : step === typing ? "typing" : "done";

export function Cursor({
  x,
  y,
  on,
  click,
}: {
  x: number;
  y: number;
  on: boolean;
  click?: boolean;
}) {
  return (
    <div
      className="sd-cursor"
      data-on={on}
      data-click={!!click}
      style={{ "--x": `${x}%`, "--y": `${y}%` } as Vars}
    >
      <svg viewBox="0 0 24 24" aria-hidden>
        <path
          d="M5 3l14 8-6.2 1.7L9.6 19.5z"
          fill="#1d2030"
          stroke="#fff"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function Bar({ app, children }: { app?: string; children?: ReactNode }) {
  return (
    <div className="sd-bar">
      <span className="sd-dots">
        <i />
        <i />
        <i />
      </span>
      {app ? (
        <img
          src={icon(app)}
          alt=""
          width={40}
          height={40}
          loading="lazy"
          decoding="async"
        />
      ) : null}
      {children}
    </div>
  );
}

export function Poster({
  title,
  newTitle,
  sub,
  swapped,
  edit,
  pulse,
  width,
}: {
  title: string;
  newTitle: string;
  sub: string;
  swapped: boolean;
  edit: boolean;
  pulse?: boolean | undefined;
  width?: string | undefined;
}) {
  return (
    <div
      className="sd-poster"
      data-pulse={!!pulse}
      style={width ? ({ "--pw": width } as Vars) : undefined}
    >
      <div className="sd-sun" />
      <div className="sd-ttlbox" data-edit={edit}>
        <div className="sd-ttl" data-on={!swapped}>
          {title}
        </div>
        <div className="sd-ttl" data-on={swapped}>
          {newTitle}
        </div>
      </div>
      <div className="sd-sub">{sub}</div>
      <div className="sd-sea">
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
          <path
            d="M0 14 Q12 6 25 14 T50 14 T75 14 T100 14 V40 H0Z"
            fill="#4b3f9e"
            opacity="0.7"
          />
          <path
            d="M0 24 Q12 17 25 24 T50 24 T75 24 T100 24 V40 H0Z"
            fill="#2c2a78"
          />
        </svg>
      </div>
    </div>
  );
}

const toolIcons = [
  IconPointer,
  IconSquare,
  IconCircle,
  IconPencil,
  IconHandStop,
];

function Tools({
  toolState,
  docName,
}: {
  toolState: "hidden" | "shown" | "active";
  docName?: string;
}) {
  return (
    <>
      {toolIcons.map((Tool, i) => (
        <span key={i} className="sd-tool" data-active={i === 0}>
          <Tool aria-hidden />
        </span>
      ))}
      <span
        className="sd-tool sd-tool-new"
        data-shown={toolState !== "hidden"}
        data-active={toolState === "active"}
      >
        <IconTypography aria-hidden />
      </span>
      {docName ? <span className="sd-doc">{docName}</span> : null}
    </>
  );
}

export type FigCopy = {
  layers: string;
  layerNames: string[];
  posterTitle: string;
  posterTitleNew: string;
  posterSub: string;
  doc: string;
  locked: string;
  modsButton: string;
};

/** A FigCraft window that can wear the two mods and gain a new text tool. */
export function FigScene({
  copy,
  on,
  mods,
  toolState,
  swapped,
  edit,
  lock,
  lite,
  pulse,
  posterWidth,
  style,
  canvasStyle,
  modsButton,
  modsHot,
  children,
}: {
  copy: FigCopy;
  on: boolean;
  mods: boolean;
  toolState: "hidden" | "shown" | "active";
  swapped: boolean;
  edit: boolean;
  lock: boolean;
  lite?: boolean;
  pulse?: boolean | undefined;
  posterWidth?: string;
  style?: CSSProperties;
  canvasStyle?: CSSProperties;
  modsButton?: boolean;
  modsHot?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      className="sd-win sd-fig"
      data-on={on}
      data-mods={mods}
      data-lite={!!lite}
      style={style}
    >
      <Bar app="figcraft">
        <b>{appName("figcraft")}</b>
        {modsButton ? (
          <span className="sd-modbtn" data-hot={!!modsHot}>
            <IconSparkles aria-hidden />
            {copy.modsButton}
          </span>
        ) : null}
      </Bar>
      <div className="sd-fbody">
        <div className="sd-tools sd-tools-side">
          <Tools toolState={mods ? "hidden" : toolState} />
        </div>
        <div className="sd-tools sd-tools-top">
          <Tools toolState={toolState} docName={copy.doc} />
        </div>
        <div className="sd-canvas" style={canvasStyle}>
          <Poster
            title={copy.posterTitle}
            newTitle={copy.posterTitleNew}
            sub={copy.posterSub}
            swapped={swapped}
            edit={edit}
            pulse={pulse}
            width={posterWidth}
          />
          <div className="sd-lock" data-on={lock}>
            <IconLock aria-hidden />
            {copy.locked}
          </div>
        </div>
        <div className="sd-layers">
          <h4>{copy.layers}</h4>
          {copy.layerNames.map((name) => (
            <div key={name} className="sd-layer">
              <i />
              {name}
            </div>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}

export function PromptBar({
  on,
  children,
}: {
  on: boolean;
  children: ReactNode;
}) {
  return (
    <div className="sd-prompt" data-on={on}>
      <IconSparkles aria-hidden />
      <span>{children}</span>
      <i className="sd-send">
        <IconArrowUp aria-hidden />
      </i>
    </div>
  );
}

export function Chip({
  on,
  busy,
  above,
  children,
}: {
  on: boolean;
  busy?: boolean;
  above?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="sd-chip" data-on={on} data-above={!!above}>
      {busy ? (
        <span className="sd-pulse" aria-hidden>
          <i />
          <i />
          <i />
        </span>
      ) : (
        <IconCheck aria-hidden />
      )}
      {children}
    </div>
  );
}

export { IconCheck, IconMessageCircle };
