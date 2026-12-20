import comments from "../../../scripts/store-evidence/coding-tools/comparison/comments.json";
import terminal from "../../../scripts/store-evidence/coding-tools/comparison/opencode.png";
import threads from "../../../scripts/store-evidence/coding-tools/comparison/t3.webp";
import codingTools from "../../../scripts/store-evidence/coding-tools/summary.json";
import { evidenceUrl } from "./store-photo-report-data";

const source = evidenceUrl.replace(
  "/README.md",
  "/coding-tools/comparison/README.md",
);
const link = "underline! underline-offset-4";
const clients = [
  {
    name: "OpenCode",
    image: terminal,
    alt: "OpenCode searches several files for a homepage button and asks which one to change.",
    caption: "Follow a search in the terminal", // i18n-ignore: English research edition.
    liked: "Easy setup with Ollama",
    positive: 47754880,
    concern: "Accidental command approval",
    negative: 46361349,
  },
  {
    name: "T3 Code", // i18n-ignore: English research edition.
    image: threads,
    alt: "T3 Code shows a completed desktop thread and a phone asking for permission to run a command.",
    caption: "Check a waiting thread from a phone", // i18n-ignore: English research edition.
    liked: "Inbox for threads awaiting input",
    positive: 50495888,
    concern: "Missed easier worktree cleanup",
    negative: 50477897,
  },
] as const;

const features = [
  [
    "Start a task",
    "Run a prompt in the terminal",
    "Start a thread in a project",
  ],
  [
    "Choose a model",
    "Connect a provider or local model",
    "Choose an agent such as OpenCode, then its model",
  ],
  ["Separate changes", "Run with --worktree", "Give a thread its own worktree"],
  [
    "Approvals",
    "Set rules by tool or command",
    "Choose a permission mode per thread",
  ],
];
const copy = {
  codingEvidence: "See both repairs",
  codingMedian: "Median time",
  codingFresh: "Fresh profile",
  codingRestart: "Restart",
  codingReload: "Pairing page reload",
  codingNote: `These separate startup tests measure the first JavaScript download and the first paint on reload. Across six rounds on an M4 Max, median reload times differed by ${Math.abs(codingTools.tc.reload.firstContentfulPaintMs.median - codingTools.oc.reload.firstContentfulPaintMs.median)} ms. Neither test measures typing latency or coding ability.`,
  recovery:
    "Both command-line clients recovered from a failed CSV edit without losing the existing filename or an untracked note. We supplied the repair steps and used the same OpenCode backend.",
  choice:
    "Use OpenCode directly if you want to script a task from the terminal. Choose T3 Code if you need to track several projects and handle approvals from your phone. You can run OpenCode inside T3 Code.",
  heading: "Workflow",
  comments: "User feedback",
  note: "We screened 40 Hacker News comments per client for firsthand use. These small, selected samples don’t support a rating.",
  method: "Sources and method",
  screenshots:
    "The projects supplied these interface examples. The tests ran from the command line.",
};
const commentUrl = (id: number) => "https://news.ycombinator.com/item?id=" + id;

export function CodingComparison() {
  return (
    <div className="min-w-0 space-y-4 text-sm leading-relaxed lg:col-span-2">
      <p className="m-0">{copy.choice}</p>
      <p>
        {copy.recovery}{" "}
        <a
          className={link}
          href={evidenceUrl.replace("/README.md", "/coding-tools/README.md")}
        >
          {copy.method}
        </a>
      </p>
      <CodingToolsTable />
      <div className="grid gap-4 sm:grid-cols-2">
        {clients.map(({ name, image, alt, caption }) => (
          <figure key={name} className="m-0 min-w-0">
            <a href={image} className="block cursor-zoom-in">
              <img
                className="aspect-[5/4] w-full rounded-lg bg-[var(--b-border-subtle)] object-contain"
                src={image}
                alt={alt}
                decoding="async"
                loading="lazy"
              />
            </a>
            <figcaption className="mt-2 text-xs">
              <strong className="block text-sm font-medium">{name}</strong>
              {caption}
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="m-0 text-xs text-[var(--b-text-secondary)]">
        {copy.screenshots}
      </p>
      <table className="w-full table-fixed text-start text-xs sm:text-sm">
        <thead>
          <tr>
            {[copy.heading, ...clients.map(({ name }) => name)].map(
              (heading) => (
                <th
                  key={heading}
                  scope="col"
                  className="w-[36%] py-2 pe-2 text-start font-medium first:w-[28%]"
                >
                  {heading}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {features.map(([label, ...values]) => (
            <tr
              key={label}
              className="border-y border-[var(--b-border-subtle)] align-top"
            >
              <th
                scope="row"
                className="py-2 pe-2 text-start font-normal text-[var(--b-text-secondary)]"
              >
                {label}
              </th>
              {values.map((value) => (
                <td key={value} className="py-2 pe-2 text-start wrap-anywhere">
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <h4 className="mt-6 mb-2 text-base font-medium">{copy.comments}</h4>
      <div className="grid gap-4 sm:grid-cols-2">
        {clients.map(({ name, positive, negative, liked, concern }) => {
          const p = comments[name].positive.length;
          const m = comments[name].mixed.length;
          const n = comments[name].negative.length;
          const counts = `${p} positive, ${m} mixed, ${n} negative`;
          const total = `${name} · ${p + m + n} accounts`;
          return (
            <div key={name} className="min-w-0">
              <strong className="font-medium">{total}</strong>
              <div className="text-xs text-[var(--b-text-secondary)] tabular-nums">
                {counts}
              </div>
              <a href={commentUrl(positive)} className={`mt-2 block ${link}`}>
                {liked}
              </a>
              <a href={commentUrl(negative)} className={`block ${link}`}>
                {concern}
              </a>
            </div>
          );
        })}
      </div>
      <p className="m-0 text-xs leading-relaxed text-[var(--b-text-secondary)]">
        {copy.note}{" "}
        <a href={source} className={link}>
          {copy.method}
        </a>
      </p>
    </div>
  );
}

function CodingToolsTable() {
  const { oc, tc } = codingTools;
  const rows = [
    { label: copy.codingFresh, oc: oc.fresh.entryMs, tc: tc.fresh.entryMs },
    {
      label: copy.codingRestart,
      oc: oc.restart.entryMs,
      tc: tc.restart.entryMs,
    },
    {
      label: copy.codingReload,
      oc: oc.reload.firstContentfulPaintMs,
      tc: tc.reload.firstContentfulPaintMs,
    },
  ];
  return (
    <div>
      <table className="w-full text-end text-xs sm:text-sm tabular-nums">
        <thead>
          <tr>
            <th scope="col" className="text-start font-medium">
              {copy.codingMedian}
            </th>
            <th scope="col" className="font-medium">
              {clients[0].name}
            </th>
            <th scope="col" className="font-medium">
              {clients[1].name}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, oc, tc }) => (
            <tr
              key={label}
              className="border-b border-[var(--b-border-subtle)]"
            >
              <th
                scope="row"
                className="py-2 text-start font-normal text-[var(--b-text-secondary)]"
              >
                {label}
              </th>
              <td className="ps-2 whitespace-nowrap">{oc.median} ms</td>
              <td className="ps-2 whitespace-nowrap">{tc.median} ms</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2.5 mb-0 text-xs leading-relaxed text-[var(--b-text-secondary)]">
        {copy.codingNote}{" "}
        <a
          className="underline! underline-offset-4"
          href={evidenceUrl.replace(
            "/README.md",
            "/coding-tools/controls/README.md",
          )}
        >
          {copy.codingEvidence}
        </a>
      </p>
    </div>
  );
}
