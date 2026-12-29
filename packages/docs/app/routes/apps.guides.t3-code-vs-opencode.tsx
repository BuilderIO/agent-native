import { useLoaderData } from "react-router";

// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import type { AppReviewText } from "../components/store-site/guides/types";
import { Differences } from "../components/store-site/store-alternatives";
import { AppReview } from "../components/store-site/store-app-review";
import {
  TimingChart,
  TimingSection,
} from "../components/store-site/store-editor-timing";
import { EvenIcon } from "../components/store-site/store-even-icon";
import { QuickTake } from "../components/store-site/store-grade-table";
import { Highlights } from "../components/store-site/store-highlights";
import { StoreActions } from "../components/store-site/store-open";
import { StoreVideo } from "../components/store-site/store-video";
import { TaskGuide } from "../components/store-site/task-guide";
import { t3OpenCodeGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: t3OpenCodeGuide.title + " | Agent-Native" },
  { name: "description", content: t3OpenCodeGuide.description },
];

const media = "/store-preview/guides/t3-code-vs-opencode/";
const icons = "/store-preview/icons/";
const hn = "https://news.ycombinator.com/item?id=";
const evidence =
  "https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence/t3-code-vs-opencode";
const clip = (name: string) => ({
  src: media + name + ".mp4",
  poster: media + name + ".webp",
  width: 1280,
  height: 800,
});

const apps: {
  id: string;
  name: string;
  icon: string;
  clip: ReturnType<typeof clip>;
  alt: string;
  text: AppReviewText;
}[] = [
  {
    id: "t3",
    name: "T3 Code",
    icon: icons + "t3.png",
    clip: clip("t3-main"),
    alt: "T3 Code shows the finished request beside its thread list, then opens the diff for index.js with the new EB lines in green",
    text: {
      intro:
        "**T3 Code is one window for several coding agents.** You bring the agents, and it gives them a shared list of chats, a diff view and a phone app.",
      good: [
        "**You can change agents partway through a chat.** Ours went from OpenCode to Pi, and Pi explained the edit without opening the file.",
        "**OpenCode’s models come with it.** Its free models and the one on our Mac appeared in the same menu as Pi’s.",
      ],
      bad: [
        "**You need an agent first.** T3 Code doesn’t include its own, so install OpenCode, Pi or another one before you start.",
        "**Undoing file changes takes a separate worktree.** T3 Code restored our file in one. In the project folder itself, it could rewind the chat but not the edit.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I always come back to OpenCode and end up using it the most. More recently for non-work stuff I've been enjoying T3 Code, which abstracts over the individual agent CLIs and has a solid iOS app.",
          emphasis: "enjoying T3 Code",
          source: "Hacker News, November 2026",
          url: hn + "50540767",
        },
        {
          kind: "bad",
          text: "I tried a T3 code for a hot second, but found it too buggy and missing features I missed from Claude Code Desktop.",
          emphasis: "too buggy",
          source: "Hacker News, November 2026",
          url: hn + "50385453",
        },
      ],
      questions: [],
    },
  },
  {
    id: "opencode",
    name: "OpenCode",
    icon: icons + "opencode.png",
    clip: clip("oc-main"),
    alt: "OpenCode shows the same finished request, then opens Review for index.js with the new EB lines in green",
    text: {
      intro:
        "**OpenCode is the agent itself.** It connects to a model and edits your project from its own desktop app or your terminal.",
      good: [
        "**Undo puts your files back.** We typed /undo and index.js returned to its original version. Then /redo brought the edit back.",
        "**You can start without an account.** OpenCode includes free models. Free models have a daily limit.",
      ],
      bad: [
        "**It only runs OpenCode.** You can change the model or switch between Build and Plan, but you can’t pass the chat to another agent.",
        "**A new session can’t show your existing changes.** The review panel appears after you send the first message.",
      ],
      quotes: [
        {
          kind: "good",
          text: "The GUI of OpenCode 2 is really nice! I prefer it to the TUI, especially on my phone and tablet.",
          emphasis: "The GUI of OpenCode 2 is really nice!",
          source: "Hacker News, December 2026",
          url: hn + "50937195",
        },
        {
          kind: "bad",
          text: "opencode v2 itelf is broken… it overrode my provider of said model and used api key instead subscription causing me to spend a lot more then i wanted.",
          emphasis: "causing me to spend a lot more then i wanted",
          source: "Hacker News, November 2026",
          url: hn + "50528171",
        },
      ],
      questions: [],
    },
  },
];

/** Milliseconds for each round, in the order they ran. The apps took turns going first. */
const rounds = [
  {
    task: "Quit and reopen the app",
    times: [
      [1792, 1611, 1550, 1582, 1525, 1549, 1524, 1625],
      [658, 483, 562, 483, 558, 474, 566, 483],
    ],
  },
  {
    task: "Open the changed code",
    times: [
      [417, 268, 250, 267, 259, 275, 259, 274],
      [573, 550, 557, 551, 542, 1073, 568, 550],
    ],
  },
];
const median = (times: number[]) => {
  const sorted = [...times].sort((a, b) => a - b);
  const half = sorted.length / 2;
  const middle = sorted.slice(Math.ceil(half) - 1, Math.floor(half) + 1);
  return middle.reduce((sum, ms) => sum + ms, 0) / middle.length;
};

const handoff = clip("t3-pi");
const heading = "m-0 mb-3 text-2xl font-medium tracking-tight";
const muted = "m-0 max-w-prose text-[var(--b-text-secondary)]";
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <div className="grid gap-12">
        <header className="grid gap-5">
          <div className="flex gap-3">
            {apps.map(({ id, icon }) => (
              <EvenIcon key={id} src={icon} size={52} />
            ))}
          </div>
          <h1 className="m-0 text-4xl font-medium tracking-tight md:text-5xl">
            {t3OpenCodeGuide.title}
          </h1>
          <p className="m-0 max-w-3xl text-lg text-[var(--b-text-secondary)]">
            <Highlights text="OpenCode can do the coding in either window. **T3 Code also lets you hand the work to a different agent without leaving the project.**" />
          </p>
          <QuickTake
            text={
              "Choose **OpenCode** if it’s the only coding agent you use.\nChoose **T3 Code** if you use more than one agent, or want to try another on the same work.\nUse **both** by adding OpenCode to T3 Code. You keep its models and get T3 Code’s window."
            }
          />
        </header>
        <section>
          <h2 className={heading}>The same request in both apps</h2>
          <p className={muted + " mb-5"}>
            <Highlights text="**Both finished the job.** We asked OpenCode to teach a small JavaScript project about exabytes, using the same prompt and model in each window." />
          </p>
          <div className="grid gap-6 md:grid-cols-2">
            {apps.map(({ id, name, icon, clip, alt }) => (
              <figure key={id} className="m-0 min-w-0">
                <figcaption className="mb-2 flex items-center gap-2 font-medium">
                  <EvenIcon src={icon} size={24} />
                  {name}
                </figcaption>
                <StoreVideo hero clip={clip} poster={clip.poster} alt={alt} />
              </figure>
            ))}
          </div>
          <p className={muted + " mt-3 text-sm"}>
            The clips start after the model finished, then zoom in on the code.
          </p>
        </section>
        <section>
          <h2 className={heading}>Hand the work to another agent</h2>
          <p className={muted + " mb-5"}>
            <Highlights text="**Only T3 Code can do this.** OpenCode made the edit, then we switched the same chat to Pi and asked what had changed." />
          </p>
          <div className="max-w-4xl">
            <StoreVideo
              hero
              clip={handoff}
              poster={handoff.poster}
              alt="In T3 Code, the model menu switches from OpenCode to Pi. A Context handoff line appears and Pi explains the earlier edit"
            />
          </div>
          <div className="mt-4 grid max-w-4xl gap-4 md:grid-cols-2">
            <p className="m-0">
              <Highlights text="**Carries over:** the chat. Pi answered from it without opening a file." />
            </p>
            <p className="m-0">
              <Highlights text="**Stays behind:** attachments, the first agent’s reasoning and raw tool results, according to T3 Code’s docs." />
            </p>
          </div>
          <p className={muted + " mt-3 text-sm"}>
            We tested OpenCode and Pi, with the wait for the model cut out. T3
            Code’s docs say it supports Claude Code and Codex too.
          </p>
        </section>
        <Differences
          open
          columns={["T3 Code", "OpenCode"]}
          rows={[
            [
              "Agents",
              "**OpenCode and Pi** in our test, with Claude Code, Codex and others in its docs",
              "OpenCode, with Build and Plan modes",
            ],
            [
              "Change agent mid-chat",
              "**Yes**",
              "No, but you can change the model",
            ],
            [
              "Undo an agent’s edit",
              "Only when the chat has its own worktree",
              "**Yes**, /undo restores your files if the project uses Git",
            ],
            [
              "Free models",
              "Through OpenCode",
              "**Included**, with a daily limit",
            ],
          ]}
        />
        <TimingSection
          heading="Speed"
          summary="**OpenCode reopened faster and T3 Code showed the code faster.** That held in all eight rounds of each test, but both steps took less than two seconds."
          method={evidence}
          more={
            <div className="grid gap-3 pb-4 text-sm leading-relaxed text-[var(--b-text-secondary)]">
              <p className="m-0">
                Same Mac, window size and project, with the model idle. The apps
                took turns going first. We timed until the window stopped
                changing.
              </p>
              <p className="m-0">
                T3 Code reopens to a new chat and OpenCode to your last one.
                OpenCode also keeps a small background process running after you
                quit.
              </p>
              {rounds.map(({ task, times }) => (
                <div key={task}>
                  <p className="m-0 font-medium">{task}</p>
                  {apps.map(({ name }, i) => (
                    <p key={name} className="m-0">
                      {name}:{" "}
                      {times[i]?.map((ms) => (ms / 1000).toFixed(2)).join(", ")}{" "}
                      s
                    </p>
                  ))}
                </div>
              ))}
            </div>
          }
        >
          <TimingChart
            names={apps.map(({ name }) => name)}
            rows={rounds.map(({ task, times }) => ({
              task,
              values: times.map(median),
            }))}
          />
        </TimingSection>
        {apps.map(({ id, name, icon, text }) => (
          <section
            key={id}
            id={"option-" + id}
            className="border-t border-[var(--b-border-subtle)] pt-10"
          >
            <h2 className="m-0 inline-flex items-center gap-3 text-2xl font-medium tracking-tight">
              <EvenIcon src={icon} size={36} />
              {name}
            </h2>
            <AppReview
              text={text}
              slides={[]}
              feedbackId={"reports-" + id}
              actions={<StoreActions guide type="app" id={id} link />}
            />
          </section>
        ))}
        <p className={muted + " text-sm"}>
          Agent-Native’s desktop app is a fork of T3 Code. We tested T3 Code
          0.1.18, OpenCode 2.7.0 and Pi 1.12.0 on an M4 Mac in December 2026.
          Every agent used MiMo V2.6 9B with the same settings.
        </p>
      </div>
    </TaskGuide>
  );
}
