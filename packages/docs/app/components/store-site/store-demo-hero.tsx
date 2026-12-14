import {
  IconArrowUp,
  IconCheck,
  IconLayoutSidebar,
  IconLock,
  IconMicrophone,
  IconPaperclip,
  IconPencil,
  IconPlus,
  IconPuzzle,
  IconSearch,
  IconX,
  IconPointer,
  IconFrame,
  IconSquare,
  IconVector,
  IconTypography,
  IconMessageCircle,
  IconInbox,
  IconFolder,
  IconTerminal2,
  IconLayoutSidebarRight,
  IconBrandOpenai,
  IconChevronDown,
  IconChevronRight,
  IconStar,
  IconArrowBackUp,
  IconDots,
  IconLoader2,
} from "@tabler/icons-react";

import { useSceneCopy } from "./store-demo-copy";
import { Cursor, icon, Typed, appName } from "./store-demo-kit";
import { StoryShell, type Look } from "./store-demo-story";
import sample from "./store-walkthrough.json";

import "./store-walkthrough.css";

type AppId = "figcraft" | "mail" | "t3";
const sequence: readonly AppId[] = ["figcraft", "mail", "t3"];
function Mark({ id }: { id: string }) {
  return (
    <img
      loading="lazy"
      decoding="async"
      className="wt-icon"
      width={48}
      height={48}
      alt=""
      src={id === "mail" ? "/store-preview/icons/app-mail.png" : icon(id)}
    />
  );
}
function Lights() {
  return (
    <div className="wt-dots">
      <i />
      <i />
      <i />
    </div>
  );
}
function Welcome({ step }: { step: number }) {
  const c = useSceneCopy();
  return (
    <div className="wt-welcome">
      <Lights />
      <div className="wt-account">
        <img
          loading="lazy"
          decoding="async"
          src="/agent-native-icon-dark.svg"
          width={48}
          height={48}
          alt=""
        />
        {step === 2 ? (
          <>
            <strong>{c.ready}</strong>
            <span className="wt-primary">{c.next}</span>
          </>
        ) : (
          <>
            <strong>{c.connect}</strong>
            <div>{c.connectInfo}</div>
            <div className="wt-plan">
              <IconBrandOpenai /> ChatGPT <IconChevronRight />
            </div>
            <div className="wt-plan" data-selected={step === 1}>
              <IconBrandClaude className="wt-orange" /> Claude{" "}
              {step === 1 ? <IconLoader2 /> : <IconChevronRight />}
            </div>
            <small>{c.explore}</small>
          </>
        )}
      </div>
    </div>
  );
}
function Library({ step }: { step: number }) {
  const c = useSceneCopy();
  return (
    <div className="wt-library">
      <div className="wt-nav">
        <div>
          <Lights />
          <IconLayoutSidebar />
        </div>
        <div>
          <IconPencil />
          {c.newChat}
        </div>
        <div>
          <IconLayoutSidebar />
          {c.myApps}
        </div>
        <div className="wt-selected">
          <IconSearch />
          {c.store}
        </div>
        <hr />
        <small>{c.recent}</small>
        {sequence.map((id) => (
          <div key={id}>
            <Mark id={id} />
            {sample[id].name}
          </div>
        ))}
      </div>
      <div className="wt-catalog">
        <div className="wt-title">
          {c.store}
          <span>
            <IconSearch />
            {c.search}
          </span>
        </div>
        <div className="wt-tabs">
          <b>{c.discover}</b>
          {c.apps}
          <span>{c.modsButton}</span>
          {c.installed}
        </div>
        <div className="wt-promos">
          {sequence.map((id) => (
            <div key={id} className="wt-promo">
              <div className="wt-art">
                {id === "t3" ? (
                  <CodeLight />
                ) : (
                  <img
                    loading="lazy"
                    decoding="async"
                    alt=""
                    src={"/store-preview/apps/" + id + ".webp"}
                    width={960}
                    height={600}
                  />
                )}
              </div>
              <div className="wt-row">
                <Mark id={id} />
                <div>
                  <b>{sample[id].name}</b>
                  <small>{sample[id].tagline}</small>
                </div>
                <span className="wt-get">
                  {id === "figcraft" && step === 5 ? (
                    c.open
                  ) : id === "figcraft" && step === 4 ? (
                    <IconLoader2 />
                  ) : (
                    c.get
                  )}
                </span>
              </div>
            </div>
          ))}
        </div>
        <strong>{c.more}</strong>
        <div className="wt-grid">
          {[
            "excalidraw",
            "photocraft",
            "squoosh",
            "deckcraft",
            "mermaid",
            "jspaint",
            "pdfcraft",
            "stackedit",
            "svgedit",
          ].map((id) => (
            <div key={id} className="wt-row">
              <Mark id={id} />
              <b>{appName(id)}</b>
              <span className="wt-get">{c.get}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
function Agent({
  id,
  phase,
  live,
}: {
  id: AppId;
  phase: number;
  live: boolean;
}) {
  const c = useSceneCopy(),
    app = sample[id];
  return (
    <div className="wt-agent">
      <div className="wt-chatbar">
        <IconBrandClaude className="wt-orange" />
        Claude
        <IconPencil />
        <IconX />
      </div>
      {phase >= 2 && <div className="wt-bubble">{app.prompt}</div>}
      {phase >= 2 && (
        <div className="wt-answer">
          {phase === 2 ? (
            <>
              <IconLoader2 />
              {c.editing}
            </>
          ) : (
            app.reply
          )}
        </div>
      )}
      <div className="wt-input">
        {phase === 1 ? (
          <Typed live={live} text={app.prompt} phase="typing" cps={34} />
        ) : (
          c.ask
        )}
        <div>
          <IconPaperclip />
          <IconLock />
          <IconMicrophone />
          <IconArrowUp />
        </div>
      </div>
    </div>
  );
}
const tools = [
  IconPointer,
  IconFrame,
  IconSquare,
  IconVector,
  IconTypography,
  IconMessageCircle,
];
function Fig({ edited, installed }: { edited: boolean; installed: boolean }) {
  return (
    <div className="wt-fig">
      <img
        loading="lazy"
        decoding="async"
        className="wt-shot"
        src="/store-preview/apps/figcraft.webp"
        alt=""
        width={1280}
        height={800}
      />
      {edited && <b className="wt-export">{sample.export}</b>}
      {installed && (
        <>
          <div className="wt-cover" />
          <div className="wt-tools">
            {tools.map((Tool, i) => (
              <span key={i}>
                <Tool />
                {sample.labels.at(i)}
                <IconChevronDown />
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
function Mail({ edited, installed }: { edited: boolean; installed: boolean }) {
  return (
    <div className="wt-mail">
      <img
        loading="lazy"
        decoding="async"
        className="wt-shot"
        src="/store-preview/apps/mail.webp"
        alt=""
        width={960}
        height={600}
      />
      {edited && <b className="wt-needs">{sample.needs} · 3</b>}
      {installed && (
        <div className="wt-reader">
          <div>
            <IconArrowBackUp />
            <IconStar />
            <IconDots />
          </div>
          <strong>{sample.subject}</strong>
          <div>
            <i>AM</i>
            <b>{sample.from}</b>
            <small>9:41 AM</small>
          </div>
          <p>{sample.greeting}</p>
          <p>{sample.message}</p>
          <span>{sample.reply}</span>
          <div className="wt-compose">
            {sample.draft}
            <IconX />
          </div>
        </div>
      )}
    </div>
  );
}
export function CodeLight({
  edited = false,
  installed = false,
}: {
  edited?: boolean;
  installed?: boolean;
}) {
  return (
    <div className="wt-code">
      <div className="wt-projects">
        <div>
          <IconPencil />
          {sample.new}
          {edited && <kbd>{sample.shortcut}</kbd>}
        </div>
        {installed ? (
          <>
            <div className="wt-selected">
              <IconInbox />
              Inbox <b>2</b>
            </div>
            <small>{sample.pinned}</small>
            {sample.threads.map((name, i) => (
              <div key={name}>
                <i />
                {name}
                <small>{i + 2}m</small>
              </div>
            ))}
          </>
        ) : (
          sample.projects.map((name, i) => (
            <div className="wt-group" key={name}>
              <div>
                <IconFolder />
                {name}
                <IconPlus />
              </div>
              {sample.threads.slice(i * 2, i * 2 + 2).map((t) => (
                <div key={t}>{t}</div>
              ))}
            </div>
          ))
        )}
      </div>
      <div className="wt-thread">
        <div>
          <IconLayoutSidebar /> {sample.projects.at(0)} <IconTerminal2 />
          <IconLayoutSidebarRight />
        </div>
        <strong>{sample.question}</strong>
        <div className="wt-input">
          {sample.input}
          <div>
            <IconPlus />
            <IconBrandOpenai /> Codex <IconChevronDown />
            <IconMicrophone />
            <IconArrowUp />
          </div>
        </div>
      </div>
    </div>
  );
}
function Mods({ id, phase }: { id: AppId; phase: number }) {
  const c = useSceneCopy(),
    app = sample[id];
  return (
    <div className="wt-mods">
      <div className="wt-title">
        {c.store}
        <span>
          <IconSearch />
          {c.searchMods}
        </span>
      </div>
      <div className="wt-tabs">
        <span>{c.discover}</span>
        <span>{c.apps}</span>
        <b>{c.modsButton}</b>
        {c.installed}
      </div>
      <div className="wt-filter">
        <Mark id={id} />
        {app.name}
        <IconChevronDown />
      </div>
      {app.mods.map(([name, description], i) => (
        <div className="wt-row" key={name}>
          <span className="wt-check" data-on={phase >= 5 + i}>
            {phase >= 5 + i && <IconCheck />}
          </span>
          <Mark id={id} />
          <div>
            <b>{name}</b>
            <small>{description}</small>
          </div>
        </div>
      ))}
      <div className="wt-primary">
        {phase === 7 ? (
          <>
            <IconLoader2 />
            {c.installing}
          </>
        ) : (
          c.install +
          " (" +
          Math.min(app.mods.length, Math.max(0, phase - 4)) +
          ")"
        )}
      </div>
    </div>
  );
}
function Workspace({
  id,
  phase,
  live,
}: {
  id: AppId;
  phase: number;
  live: boolean;
}) {
  const c = useSceneCopy(),
    state = { edited: phase >= 3, installed: phase >= 8 };
  return (
    <>
      <div className="wt-bar">
        <Lights />
        <IconLayoutSidebar />
        {sequence.slice(0, sequence.indexOf(id) + 1).map((key) => (
          <span key={key} data-active={key === id}>
            <Mark id={key} />
            {sample[key].name}
            {key === id && <IconX />}
          </span>
        ))}
        <IconPlus />
        <b>
          <IconPuzzle />
          {c.modsButton}
        </b>
        <IconX />
      </div>
      <div className="wt-body">
        {phase < 4 && <Agent id={id} phase={phase} live={live} />}
        <div className="wt-app">
          {id === "figcraft" ? (
            <Fig {...state} />
          ) : id === "mail" ? (
            <Mail {...state} />
          ) : (
            <CodeLight {...state} />
          )}
        </div>
      </div>
      {phase >= 4 && phase < 8 && (
        <div className="wt-glass">
          <Mods id={id} phase={phase} />
        </div>
      )}
    </>
  );
}
const intro = [1300, 900, 1050, 1600, 950, 850];
const flow = [750, 2450, 1700, 2600, 900, 800, 850, 950, 3200];
const promptSteps = flow.slice(0, 4);
const installSteps = flow.slice(4);
const durations = [...intro, ...flow, ...flow, ...flow];
const focus = (id: AppId, p: number): Look =>
  p === 2
    ? [18, 22, 1.55, 2.3]
    : p === 1
      ? [16, 80, 1.65, 2.35]
      : p === 3
        ? id === "figcraft"
          ? [89, 9, 1.75, 2.3]
          : id === "mail"
            ? [66, 12, 1.47, 1.98]
            : [28, 18, 1.25, 1.95]
        : p >= 4 && p < 8
          ? [50, 50, 1.28, 1.55]
          : p === 8
            ? id === "t3"
              ? [12, 26, 1.45, 2]
              : id === "figcraft"
                ? [50, 12, 1.22, 1.55]
                : [60, 50, 1, 1.25]
            : [50, 50, 1];
function scene(step: number) {
  const index = step - intro.length;
  return {
    id: sequence.at(Math.floor(index / flow.length)) ?? "figcraft",
    phase: index % flow.length,
  };
}
function look(step: number): Look {
  if (step < 3) return [50, 50, 1.25, 1.9];
  if (step < 6) return step === 3 ? [50, 50, 1] : [35, 41, 1.3, 1.75];
  const { id, phase } = scene(step);
  return focus(id, phase);
}
function Walkthrough({ step, live }: { step: number; live: boolean }) {
  const { id, phase } = scene(step);
  const point =
    step < 3
      ? [63, 64]
      : step < 6
        ? [45, 53]
        : phase === 3
          ? [94, 3]
          : phase === 4 || phase === 5
            ? [22, 52]
            : phase === 6 && id !== "figcraft"
              ? [23, 60]
              : [74, 74];
  return (
    <div className="wt-window" aria-hidden>
      {step < 3 ? (
        <Welcome step={step} />
      ) : step < 6 ? (
        <Library step={step} />
      ) : (
        <Workspace key={id} id={id} phase={phase} live={live} />
      )}
      <Cursor
        x={point.at(0) ?? 50}
        y={point.at(1) ?? 50}
        on={step < 2 || step === 3 || step === 4 || (phase >= 3 && phase < 8)}
        click={step === 1 || step === 4 || phase === 5 || phase === 7}
      />
    </div>
  );
}
export function HeroDemo() {
  const c = useSceneCopy();
  return (
    <StoryShell
      app="Agent-Native"
      label={c.heroLabel}
      durations={durations}
      look={look}
    >
      {(state) => <Walkthrough {...state} />}
    </StoryShell>
  );
}
export function PromptDemo() {
  const c = useSceneCopy();
  return (
    <StoryShell
      app="FigCraft"
      label={c.promptLabel}
      durations={promptSteps}
      look={(step) => focus("figcraft", step)}
    >
      {({ step, live }) => (
        <div className="wt-window" aria-hidden>
          <Workspace id="figcraft" phase={step} live={live} />
        </div>
      )}
    </StoryShell>
  );
}
export function InstallDemo() {
  const c = useSceneCopy();
  return (
    <StoryShell
      app="T3 Code"
      label={c.installLabel}
      durations={installSteps}
      look={(step) => focus("t3", step + 4)}
    >
      {({ step, live }) => (
        <div className="wt-window" aria-hidden>
          <Workspace id="t3" phase={step + 4} live={live} />
        </div>
      )}
    </StoryShell>
  );
}

function IconBrandClaude({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 256 257" fill="currentColor">
      <path d="m50.228 170.321 50.357-28.257.843-2.463-.843-1.361h-2.462l-8.426-.518-28.775-.778-24.952-1.037-24.175-1.296-6.092-1.297L0 125.796l.583-3.759 5.12-3.434 7.324.648 16.202 1.101 24.304 1.685 17.629 1.037 26.118 2.722h4.148l.583-1.685-1.426-1.037-1.101-1.037-25.147-17.045-27.22-18.017-14.258-10.37-7.713-5.25-3.888-4.925-1.685-10.758 7-7.713 9.397.649 2.398.648 9.527 7.323 20.35 15.75L94.817 91.9l3.889 3.24 1.555-1.102.195-.777-1.75-2.917-14.453-26.118-15.425-26.572-6.87-11.018-1.814-6.61c-.648-2.723-1.102-4.991-1.102-7.778l7.972-10.823L71.42 0 82.05 1.426l4.472 3.888 6.61 15.101 10.694 23.786 16.591 32.34 4.861 9.592 2.592 8.879.973 2.722h1.685v-1.556l1.36-18.211 2.528-22.36 2.463-28.776.843-8.1 4.018-9.722 7.971-5.25 6.222 2.981 5.12 7.324-.713 4.73-3.046 19.768-5.962 30.98-3.889 20.739h2.268l2.593-2.593 10.499-13.934 17.628-22.036 7.778-8.749 9.073-9.657 5.833-4.601h11.018l8.1 12.055-3.628 12.443-11.342 14.388-9.398 12.184-13.48 18.147-8.426 14.518.778 1.166 2.01-.194 30.46-6.481 16.462-2.982 19.637-3.37 8.88 4.148.971 4.213-3.5 8.62-20.998 5.184-24.628 4.926-36.682 8.685-.454.324.519.648 16.526 1.555 7.065.389h17.304l32.21 2.398 8.426 5.574 5.055 6.805-.843 5.184-12.962 6.611-17.498-4.148-40.83-9.721-14-3.5h-1.944v1.167l11.666 11.406 21.387 19.314 26.767 24.887 1.36 6.157-3.434 4.86-3.63-.518-23.526-17.693-9.073-7.972-20.545-17.304h-1.36v1.814l4.73 6.935 25.017 37.59 1.296 11.536-1.814 3.76-6.481 2.268-7.13-1.297-14.647-20.544-15.1-23.138-12.185-20.739-1.49.843-7.194 77.448-3.37 3.953-7.778 2.981-6.48-4.925-3.436-7.972 3.435-15.749 4.148-20.544 3.37-16.333 3.046-20.285 1.815-6.74-.13-.454-1.49.194-15.295 20.999-23.267 31.433-18.406 19.702-4.407 1.75-7.648-3.954.713-7.064 4.277-6.286 25.47-32.405 15.36-20.092 9.917-11.6-.065-1.686h-.583L44.07 198.125l-12.055 1.555-5.185-4.86.648-7.972 2.463-2.593 20.35-13.999-.064.065Z" />
    </svg>
  );
}
