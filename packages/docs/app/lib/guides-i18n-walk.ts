import { createHash } from "node:crypto";

export type GuideI18nEntry = { h: string; t: string };
export type GuideI18nBundle = Record<string, GuideI18nEntry>;
export type RequiredUnit = { id: string; en: string };

export function sourceHash(en: string): string {
  return createHash("sha256").update(en.trim()).digest("hex").slice(0, 12);
}

type VisitFn = (id: string, en: string) => string;
type Rule = (value: unknown, key: string, visit: VisitFn) => unknown;
type Fields = Record<string, Rule | [string, Rule]>;

const text: Rule = (value, key, visit) =>
  typeof value === "string" && value.trim() ? visit(key, value) : value;

const fields =
  (rules: Fields, separator = "."): Rule =>
  (value, key, visit) => {
    if (!value || typeof value !== "object") return value;
    const copy: Record<string, unknown> = { ...value };
    for (const [field, rule] of Object.entries(rules)) {
      if (!Object.hasOwn(copy, field)) continue;
      const [suffix, map] = Array.isArray(rule)
        ? rule
        : ([separator + field, rule] as const);
      copy[field] = map(copy[field], key + suffix, visit);
    }
    return copy;
  };
const list =
  (rule: Rule): Rule =>
  (value, key, visit) =>
    Array.isArray(value)
      ? value.map((item, i) => rule(item, key + "[" + i + "]", visit))
      : value;
const byKey =
  (rule: Rule, suffix: (name: string) => string = (name) => ":" + name): Rule =>
  (value, key, visit) =>
    !value || typeof value !== "object"
      ? value
      : Object.fromEntries(
          Object.entries(value).map(([name, item]) => [
            name,
            rule(item, key + suffix(name), visit),
          ]),
        );
const byId =
  (rule: Rule): Rule =>
  (value, key, visit) =>
    Array.isArray(value)
      ? value.map((item: unknown) =>
          item &&
          typeof item === "object" &&
          "id" in item &&
          typeof item.id === "string"
            ? rule(item, key + ":" + item.id, visit)
            : item,
        )
      : value;
const words = (...names: string[]): Fields =>
  Object.fromEntries(names.map((name) => [name, text]));
const inline: Rule = (v, k, f) =>
  typeof v === "string" ? text(v, k, f) : fields({ text: ["", text] })(v, k, f);
const credit: Rule = (v, k, f) =>
  Array.isArray(v)
    ? list(inline)(v, k, f)
    : typeof v === "string"
      ? text(v, k, f)
      : fields({ text })(v, k, f);
const picture = fields(words("alt", "caption"));
const slide = fields({
  ...words("alt", "caption"),
  credit,
  credits: list(inline),
  clip: picture,
});
const quote = fields(words("text", "source"));
const first: Rule = (v, k, f) =>
  Array.isArray(v)
    ? v.map((item, i) => (i === 0 ? text(item, k, f) : item))
    : fields({ label: ["", text] })(v, k, f);
const question: Rule = (v, k, f) =>
  Array.isArray(v)
    ? v.map((item, i) => (i < 3 ? text(item, k + "[" + i + "]", f) : item))
    : fields({
        ...words("q", "a", "question", "answer"),
        sources: list(first),
      })(v, k, f);
const compatibility = fields({
  ...words("warning", "sampleDetails"),
  heading: text,
  body: text,
  evidence: fields({ label: ["", text] }),
  table: fields({
    ...words("rowLabel", "takeaway", "caption"),
    columns: [".col", list(text)],
    rows: [".row", list(fields({ note: text, cells: [".c", list(inline)] }))],
  }),
});
const performanceText = fields({
  ...words("summary", "scope", "method", "limits", "evidence", "note"),
  shortLabels: [".short", byKey(text, (k) => "[" + sourceHash(k) + "]")],
});
const images = list(fields(words("alt", "detail")));
const study = fields({
  ...words("heading", "prompt", "body", "models", "result", "advice"),
  original: [".orig", fields(words("alt", "action"))],
  images: [".img", images],
  evidence: fields({ label: ["", text] }),
  more: fields(words("heading", "body", "label")),
  blocks: [
    ".b",
    list(fields({ text: [".t", list(inline)], images: [".img", images] })),
  ],
  credit: list(inline),
  clip: picture,
});
const verdict = { intro: text, good: list(text), bad: list(text) };
const product = fields({
  ...words("intro", "unique", "good", "bad"),
  slides: list(slide),
  review: [
    ".rev",
    fields({
      ...verdict,
      quotes: [".q", list(quote)],
      clip: picture,
      link: first,
      questions: [".qa", list(question)],
    }),
  ],
});
const alternatives = fields(
  {
    ...words("lead", "quickTake", "overview", "heroNote", "modPrompt"),
    original: [":orig", product],
    apps: [":app", byKey(product)],
    outside: [":out", byId(fields({ action: text }))],
    compatibility: [":compat", compatibility],
    credits: [":cred", list(credit)],
  },
  ":",
);
const original = fields(
  {
    plans: text,
    guideLink: text,
    window: [":win", picture],
    slides: list(slide),
    interfaceLink: [":ifLink", fields({ text: ["", text] })],
    choices: [
      ":ch",
      list(
        fields({
          fit: text,
          compared: [".cmp", text],
          free: text,
          checked: [".chk", text],
          source: [".src", first],
        }),
      ),
    ],
    performance: [":perf", performanceText],
    studies: [":st", byId(study)],
  },
  ":",
);
const feedback = list(
  fields({
    love: text,
    miss: text,
    takeaway: [".take", text],
    quotes: [".q", list(quote)],
  }),
);
const trial = fields({
  ...words("scope", "metric", "summary", "method", "timesNote", "tableNote"),
  pairedGradeNotice: [".pgn", text],
  untimedReviewNote: [".urn", text],
  gradeNotes: [".gn", byKey(text, (k) => "[" + k + "]")],
  detailNotes: [".dn", byKey(text, (k) => "[" + k + "]")],
  images: [".img", list(fields({ alt: text, caption: [".cap", text] }))],
});
const comparison = fields(
  {
    ...words("gridIntro", "takeaway", "method"),
    grid: [
      "",
      fields({
        rows: [
          ":row",
          byId(fields({ note: text, reasons: [".why", list(text)] })),
        ],
      }),
    ],
    feedback: [":fb", feedback],
    trial,
    additionalTrials: [":add", list(trial)],
    speedNotes: [":speed", byKey(text, (name) => "[" + name + "]")],
    questions: [":qa", list(question)],
    links: [":link", list(fields({ label: ["", text] }))],
  },
  ":",
);
const review = fields(
  {
    ...words(
      "title",
      "edition",
      "intro",
      "launch",
      "speed",
      "choice",
      "reason",
      "headline",
      "body",
      "result",
      "snag",
      "proof",
      "comparison",
      "tradeoff",
      "takeaway",
      "feedback",
      "activity",
      "gradeNote",
    ),
    description: [":desc", text],
    verdict: [":v", fields(verdict)],
    window: [":win", picture],
    slides: list(slide),
    clip: picture,
    pairs: [
      "",
      fields({ windows: [":pw", list(picture)], slides: [":ps", list(slide)] }),
    ],
    performance: [":perf", text],
    performanceText: [":perfText", performanceText],
    method: list(list(inline)),
    credits: [":cred", list(credit)],
    compatibility: [":compat", compatibility],
    stories: [":story", byId(study)],
    questions: [":qa", list(question)],
    reports: [":rep:fb", feedback],
    notes: [":note", byKey(text)],
    studies: [":st", byKey(study)],
  },
  ":",
);
const reasons = byKey(
  byKey(fields({ sentence: [".s", text], status: [".st", text] })),
);

export function walkAlternativesGuide<T extends { slug: string }>(
  value: T,
  visit: VisitFn,
): T {
  return alternatives(value, "alt:" + value.slug, visit) as T;
}
export function walkOriginalGuide<T extends { slug: string }>(
  value: T,
  visit: VisitFn,
): T {
  return original(value, "orig:" + value.slug, visit) as T;
}
export function walkGuideData<T extends { slug: string }>(
  value: T,
  visit: VisitFn,
): T {
  return comparison(value, "cmp:" + value.slug, visit) as T;
}
export function walkAppGuide<T extends { id: string }>(
  value: T,
  visit: VisitFn,
): T {
  return review(value, "rev:" + value.id, visit) as T;
}
export function walkHighlights<T>(id: string, value: T, visit: VisitFn): T {
  return list(quote)(value, "hl:" + id, visit) as T;
}
export function walkGradeReasons<T>(id: string, value: T, visit: VisitFn): T {
  return reasons(value, "gr:" + id, visit) as T;
}

// Only translate editorial copy. App names, feature marks, timing samples and
// URLs remain the identifiers used by the comparison and scoring components.
const versus = fields({
  ...words(
    "heading",
    "lead",
    "disclosure",
    "quickTake",
    "interfaceIntro",
    "gridIntro",
    "prices",
    "recommendation",
  ),
  apps: list(
    fields({
      opening: picture,
      interfaceClip: picture,
      outside: fields({ action: text, price: fields(words("note")) }),
      reports: fields(words("period", "love", "miss")),
      text: fields({
        intro: text,
        good: list(text),
        bad: list(text),
        clip: picture,
        quotes: list(fields(words("text", "source", "emphasis"))),
      }),
    }),
  ),
  stories: list(
    fields({
      heading: text,
      blocks: list(fields({ text: list(inline) })),
      credit,
      clip: picture,
    }),
  ),
  grid: fields({ rows: list(fields(words("name", "note"))) }),
  performance: fields({
    summary: text,
    text: fields(words("scope", "method", "limits")),
    trial: fields(words("summary", "method")),
  }),
  method: list(list(inline)),
});

export function walkVersusGuide<T extends { slug: string }>(
  value: T,
  visit: VisitFn,
): T {
  return versus(value, "vs:" + value.slug, visit) as T;
}
