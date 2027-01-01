import keptGrades from "../../../scripts/store-evidence/activity/kept.json";
import counted from "../../../scripts/store-evidence/activity/scores.json";
import { display, letterGrade } from "./store-grade";

export const developmentTitle = "Active development";
export const developmentRule =
  "Open source apps: We look at the code merged in the last 26 weeks, or since the app started if it’s newer. 60% of the grade is how much real work landed: merged pull requests and direct changes, each counted once. 40% is how many weeks had some. Bots, generated files, translations and tiny edits don’t count. Closed source apps: We count the real improvements the maker announced from December 2025 to November 2026. 60% of the grade is how many there were, with full marks at 12. 40% is how many months had one, with full marks at six. A month with only documented fixes counts half.";
export const developmentLimits =
  "For open source apps, a change to 100 or more lines of code counts as one, and a change to 10 to 99 lines as half. One week counts for at most 20. For closed source apps, one yearly update with nothing else can’t get above a C. An app that has ended or released nothing gets an F. An app we haven’t finished counting keeps its earlier grade.";

export type ActivityRecord = {
  kind: "open" | "closed";
  status: "complete" | "ended";
  score: number;
  from: string;
  to: string;
  /** Open source: counted changes per week, oldest first. */
  weeks?: number[];
  /** The points behind the grade, by week. */
  weekPoints?: number[];
  prsOpened?: number;
  prsMerged?: number;
  repo?: string;
  /** Pull request totals cover more than this app, so we don’t show them. */
  partOfRepo?: boolean;
  /** ONLYOFFICE’s grade comes from release notes, because its code comes out in batches. */
  fromNotes?: boolean;
  /** draw.io publishes one commit a release, so its change log is counted. */
  fromChangeLog?: boolean;
  /** Ships VS Code’s editor, so that project’s work is counted. */
  shipsVsCode?: boolean;
  /** Closed source: December 2025 to November 2026. */
  improvements?: number;
  /** Improvements by month from December 2025. null means we couldn’t read that month. */
  months?: (number | null)[];
  monthsWithOne?: number;
  monthsFixOnly?: number;
  atLeast?: boolean;
  fixOnly?: boolean;
  source?: string;
  endedOn?: string;
};

type Kept = { score: number | null; discontinued?: boolean };

const records = new Map(
  Object.entries(counted as Record<string, ActivityRecord>),
);
const earlier = new Map(Object.entries(keptGrades as Record<string, Kept>));
const siteNames: Partial<Record<string, string>> = {
  "Adobe Photoshop": "Photoshop",
  "Visual Studio Code": "VS Code",
  "Brave Browser": "Brave",
  "Zen Browser": "Zen",
  Codex: "Codex CLI",
  // One download, so one history.
  "ONLYOFFICE Document Editor": "ONLYOFFICE",
  "ONLYOFFICE Spreadsheet Editor": "ONLYOFFICE",
};

export function formatDevelopmentDate(iso: string, locale: string) {
  return new Date(iso + "T00:00:00Z").toLocaleDateString(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  });
}

/** What the chart draws: counted changes by week, or improvements by month. */
function changesOf(record: ActivityRecord | undefined) {
  if (!record || record.status === "ended") return;
  const monthly = record.kind === "closed";
  const values: (number | null)[] | undefined = monthly
    ? record.months
    : record.weeks;
  // Nothing to draw when we couldn’t read any month.
  if (!values?.some((value) => value !== null)) return;
  return {
    unit: monthly ? ("month" as const) : ("week" as const),
    values,
    // With half or more of the months unread, a chart would mostly be gaps.
    sparse:
      monthly &&
      values.filter((value) => value === null).length * 2 >= values.length,
    from: record.from,
    to: record.to,
    url: monthly
      ? record.source
      : record.repo && "https://github.com/" + record.repo,
  };
}

export function development(product: string) {
  const name = siteNames[product] ?? product;
  const record = records.get(name);
  const before = earlier.get(name);
  if (!record && !before) return;
  const score = record ? record.score : (before?.score ?? null);
  return {
    name,
    record,
    score,
    status: score === null ? ("No public record" as const) : undefined,
    // An app that shut down has a grade now, so it shows that instead.
    discontinued: record?.status === "ended" ? undefined : before?.discontinued,
    changes: changesOf(record),
  };
}
export type ProductDevelopment = NonNullable<ReturnType<typeof development>>;

/** Why apps have no grade, by the name `development` gives them. */
export type DevelopmentReasons = ReadonlyMap<string, string>;

const isNew = ({ weeks = [], from }: ActivityRecord) =>
  // A count that ends early also has fewer weeks, but the app isn’t new.
  weeks.length < 26 && from > "2026-06-29";

// i18n-ignore: English comparison guides. The catalogs have the other languages.
export const takeawayText = {
  weekAll: "The code changes every week.",
  weekNew: "The code has changed every week since it started.",
  weekAlmost: "The code changes almost every week.",
  weekMost: "The code changes most weeks.",
  weekHalf: "The code changes in about half the weeks.",
  weekRare: "The code changes only now and then.",
  weekFew: "The code changed in only {{busy}} of {{total}} weeks.",
  weekNone: "No counted changes landed in these {{total}} weeks.",
  monthAll: "Improvements came every month, usually about {{usual}} a month.",
  monthAllLeast:
    "Improvements came every month, usually {{usual}} or more a month.",
  monthEvery: "Improvements came every month.",
  monthSome:
    "Improvements came in {{busy}} of {{total}} months, usually about {{usual}} in each.",
  monthSomeLeast:
    "Improvements came in at least {{busy}} of {{total}} months, usually {{usual}} or more in each.",
  monthFew: "Improvements came in only {{busy}} of {{total}} months.",
  monthLeast: "Improvements came in at least {{busy}} of {{total}} months.",
  monthGaps:
    "We found {{found}} improvements in {{busy}} of {{total}} months. We couldn’t read {{unread}} of the months, so there may be more.",
  monthFixes: "Only fixes came out, no improvements.",
  monthNone: "No improvements were announced in these {{total}} months.",
  monthUnread: "We found no improvements in the months we could read.",
};

/** What an app’s chart shows, in one sentence. Only the counts decide it. */
export function takeaway({ record, changes }: ProductDevelopment):
  | {
      key: keyof typeof takeawayText;
      values: {
        busy: number;
        total: number;
        usual: number;
        found: number;
        unread: number;
      };
    }
  | undefined {
  if (!record || !changes) return;
  const active = changes.values
    .filter((value) => value !== null && value > 0)
    .sort((a, b) => Number(a) - Number(b));
  const total = changes.values.length;
  const found = active.reduce<number>((sum, value) => sum + Number(value), 0);
  const unread = changes.values.filter((value) => value === null).length;
  const busy = active.length;
  const low = active[Math.floor((busy - 1) / 2)] ?? 0;
  const middle = (low + (active[Math.floor(busy / 2)] ?? 0)) / 2;
  const say = (key: keyof typeof takeawayText, usual = Math.round(middle)) => ({
    key,
    values: { busy, total, usual, found, unread },
  });
  // Too few to call any number usual.
  const few = busy < 3;
  if (changes.unit === "week") {
    if (!busy) return say("weekNone");
    if (few) return say("weekFew");
    const share = busy / total;
    if (share < 0.4) return say("weekRare");
    if (share < 0.6) return say("weekHalf");
    if (share < 0.85) return say("weekMost");
    if (share < 1) return say("weekAlmost");
    return say(isNew(record) ? "weekNew" : "weekAll");
  }
  // “1 improvements” would be wrong, so a single one gets the sentences below.
  if (changes.sparse && found > 1) return say("monthGaps");
  if (changes.sparse && !busy) return say("monthUnread");
  if (record.fixOnly) return say("monthFixes");
  if (!busy) return say(unread ? "monthUnread" : "monthNone");
  if (unread || record.atLeast) {
    // “1 or more” says nothing about a month that had one.
    const vague = few || low < 2;
    if (busy === total)
      return vague ? say("monthEvery") : say("monthAllLeast", low);
    return vague ? say("monthLeast") : say("monthSomeLeast", low);
  }
  if (few) return say("monthFew");
  return say(busy === total ? "monthAll" : "monthSome");
}

/** The average count, and whether it earned every point the amount can give. */
function amount({ record, changes, score }: ProductDevelopment) {
  if (!record || !changes || score === null) return;
  const read = changes.values.filter((value) => value !== null);
  const mean = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  return {
    score,
    count: mean(read),
    full:
      record.kind === "open"
        ? mean((record.weekPoints ?? [0]).map((p) => Math.min(20, p))) >= 6
        : (record.improvements ?? 0) >= 12,
  };
}

/** Whether two apps score alike though one has far more changes than count. */
export function similarScores(items: readonly ProductDevelopment[]) {
  const amounts = items.map(amount).filter((item) => item !== undefined);
  return amounts.some(
    (more) =>
      more.full &&
      amounts.some(
        (less) =>
          less.count > 0 &&
          more.count >= less.count * 5 &&
          Math.abs(more.score - less.score) <= 10,
      ),
  );
}

/** Each sentence behind one grade, as a key and values so each language can say it. */
export function activityFacts({ record, score }: ProductDevelopment): {
  key: ActivityKey;
  values: Record<string, number | string>;
}[] {
  const one = (key: ActivityKey, values = {}) => ({ key, values });
  if (!record) return [one(score === null ? "uncounted" : "kept")];
  if (record.status === "ended")
    return [
      record.endedOn ? one("ended", { date: record.endedOn }) : one("nothing"),
    ];
  if (record.kind === "open") {
    const weeks = record.weeks ?? [];
    const facts = [
      one("open", {
        changes: weeks.reduce((sum, count) => sum + count, 0),
        busy: weeks.filter((count) => count > 0).length,
        weeks: weeks.length,
      }),
    ];
    if (
      !record.partOfRepo &&
      record.prsMerged !== undefined &&
      record.prsOpened !== undefined
    )
      facts.push(
        one("pullRequests", {
          merged: record.prsMerged,
          opened: record.prsOpened,
        }),
      );
    if (isNew(record)) facts.push(one("newApp"));
    if (record.shipsVsCode) facts.push(one("shipsVsCode"));
    return facts;
  }
  if (record.fixOnly) return [one("fixOnly")];
  const facts = [
    one(record.atLeast ? "closedAtLeast" : "closed", {
      count: record.improvements ?? 0,
      months: record.monthsWithOne ?? 0,
    }),
  ];
  if (record.monthsFixOnly)
    facts.push(one("fixMonths", { months: record.monthsFixOnly }));
  if (record.fromNotes) facts.push(one("fromNotes"));
  if (record.fromChangeLog) facts.push(one("fromChangeLog"));
  return facts;
}

type ActivityKey =
  | "open"
  | "pullRequests"
  | "newApp"
  | "shipsVsCode"
  | "fromNotes"
  | "fromChangeLog"
  | "closed"
  | "closedAtLeast"
  | "fixMonths"
  | "fixOnly"
  | "ended"
  | "nothing"
  | "kept"
  | "uncounted";

function englishFact({
  key,
  values,
}: ReturnType<typeof activityFacts>[number]) {
  const count = (name: string) => Number(values[name]).toLocaleString("en-US");
  switch (key) {
    case "open":
      return `Changes counted: ${count("changes")}. Weeks with at least one: ${count("busy")} out of ${count("weeks")}.`;
    case "pullRequests":
      return `Pull requests merged in the same weeks: ${count("merged")}. Opened: ${count("opened")}.`;
    case "newApp":
      return "This app is newer than 26 weeks, so we count every full week since it started.";
    case "shipsVsCode":
      return "This app ships Microsoft’s open-source VS Code editor, so we count the work done there.";
    case "fromChangeLog":
      return "draw.io publishes each release as one code change, so we count the improvements in its change log.";
    case "fromNotes":
      return "ONLYOFFICE publishes its code in batches, so we count the improvements in its release notes.";
    case "closed":
      return `Improvements announced from December 2025 to November 2026: ${count("count")}. Months with one: ${count("months")}.`;
    case "closedAtLeast":
      return `Improvements announced from December 2025 to November 2026: at least ${count("count")}. Months with one: at least ${count("months")}.`;
    case "fixMonths":
      return `Months with only fixes: ${count("months")}.`;
    case "fixOnly":
      return "Only fixes came out from December 2025 to November 2026.";
    case "ended":
      return `It shut down on ${formatDevelopmentDate(String(values.date), "en-US")}.`;
    case "nothing":
      return "Nothing came out from December 2025 to November 2026.";
    case "kept":
      return "We haven’t finished counting its recent work, so it keeps its earlier grade.";
    case "uncounted":
      return "We haven’t counted its recent work yet.";
  }
}

export function activitySummary(
  item: ProductDevelopment,
  reasons?: DevelopmentReasons,
) {
  if (item.score === null) {
    const reason = reasons?.get(item.name);
    if (reason) return reason;
  }
  return activityFacts(item).map(englishFact).join(" ");
}

export function developmentMarkdown(
  names: readonly string[],
  reasons?: DevelopmentReasons,
) {
  const items = names.map(development).filter((item) => item !== undefined);
  return [
    ...items.map((item) => {
      const link = item.changes?.url ?? item.record?.source;
      return [
        "- " + (link ? `[${item.name}](${link})` : item.name),
        item.discontinued
          ? "No longer available"
          : item.score === null
            ? undefined
            : `${letterGrade(item.score)} (${display(item.score)})`,
        activitySummary(item, reasons),
      ]
        .filter(Boolean)
        .join(" · ");
    }),
    "",
    developmentRule + " " + developmentLimits,
    "",
  ];
}
