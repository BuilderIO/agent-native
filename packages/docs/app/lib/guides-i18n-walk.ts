import { createHash } from "node:crypto";

export type GuideI18nEntry = { h: string; t: string };
export type GuideI18nBundle = Record<string, GuideI18nEntry>;
export type RequiredUnit = { id: string; en: string };

export function sourceHash(en: string): string {
  return createHash("sha256").update(en.trim()).digest("hex").slice(0, 12);
}

type VisitFn = (id: string, en: string) => string;

function mapStr(id: string, v: string | undefined, visit: VisitFn): string | undefined {
  if (typeof v !== "string" || !v.trim()) return v;
  return visit(id, v);
}

function mapInline(id: string, item: any, visit: VisitFn): any {
  if (typeof item === "string") return item.trim() ? visit(id, item) : item;
  if (item && typeof item === "object" && typeof item.text === "string") {
    return { ...item, text: item.text.trim() ? visit(id, item.text) : item.text };
  }
  return item;
}

function mapInlines(id: string, arr: any[] | undefined, visit: VisitFn): any[] | undefined {
  if (!Array.isArray(arr)) return arr;
  return arr.map((item, i) => mapInline(`${id}[${i}]`, item, visit));
}

function mapClip(id: string, clip: any, visit: VisitFn): any {
  if (!clip || typeof clip !== "object") return clip;
  return {
    ...clip,
    ...(typeof clip.alt === "string" ? { alt: mapStr(`${id}.alt`, clip.alt, visit) } : {}),
    ...(typeof clip.caption === "string" ? { caption: mapStr(`${id}.caption`, clip.caption, visit) } : {}),
  };
}

function mapCredit(id: string, credit: any, visit: VisitFn): any {
  if (!credit) return credit;
  if (typeof credit === "string") return mapStr(id, credit, visit);
  if (Array.isArray(credit)) return mapInlines(id, credit, visit);
  if (typeof credit !== "object") return credit;
  return {
    ...credit,
    ...(typeof credit.text === "string" ? { text: mapStr(`${id}.text`, credit.text, visit) } : {}),
  };
}

function mapWindow(id: string, win: any, visit: VisitFn): any {
  if (!win || typeof win !== "object") return win;
  return {
    ...win,
    ...(typeof win.alt === "string" ? { alt: mapStr(`${id}.alt`, win.alt, visit) } : {}),
    ...(typeof win.caption === "string" ? { caption: mapStr(`${id}.caption`, win.caption, visit) } : {}),
  };
}

function mapSlide(id: string, slide: any, visit: VisitFn): any {
  if (!slide || typeof slide !== "object") return slide;
  return {
    ...slide,
    ...(typeof slide.alt === "string" ? { alt: mapStr(`${id}.alt`, slide.alt, visit) } : {}),
    ...(typeof slide.caption === "string" ? { caption: mapStr(`${id}.caption`, slide.caption, visit) } : {}),
    ...(slide.credit ? { credit: mapCredit(`${id}.credit`, slide.credit, visit) } : {}),
    ...(slide.credits ? { credits: mapInlines(`${id}.credits`, slide.credits, visit) } : {}),
    ...(slide.clip ? { clip: mapClip(`${id}.clip`, slide.clip, visit) } : {}),
  };
}

function mapQuote(id: string, q: any, visit: VisitFn): any {
  if (!q || typeof q !== "object") return q;
  return {
    ...q,
    ...(typeof q.text === "string" ? { text: mapStr(`${id}.text`, q.text, visit) } : {}),
    ...(typeof q.source === "string" ? { source: mapStr(`${id}.source`, q.source, visit) } : {}),
  };
}

function mapQuestion(id: string, q: any, visit: VisitFn): any {
  if (Array.isArray(q) && q.length >= 3 && typeof q[0] === "string") {
    return [
      mapStr(`${id}[0]`, q[0], visit),
      mapStr(`${id}[1]`, q[1], visit),
      mapStr(`${id}[2]`, q[2], visit),
      ...q.slice(3),
    ];
  }
  if (!q || typeof q !== "object") return q;
  return {
    ...q,
    ...(typeof q.q === "string" ? { q: mapStr(`${id}.q`, q.q, visit) } : {}),
    ...(typeof q.a === "string" ? { a: mapStr(`${id}.a`, q.a, visit) } : {}),
    ...(typeof q.question === "string" ? { question: mapStr(`${id}.question`, q.question, visit) } : {}),
    ...(typeof q.answer === "string" ? { answer: mapStr(`${id}.answer`, q.answer, visit) } : {}),
    ...(Array.isArray(q.sources)
      ? {
          sources: q.sources.map((s: any, i: number) =>
            Array.isArray(s) && typeof s[0] === "string"
              ? [mapStr(`${id}.sources[${i}]`, s[0], visit), ...s.slice(1)]
              : s && typeof s === "object" && typeof s.label === "string"
                ? { ...s, label: mapStr(`${id}.sources[${i}]`, s.label, visit) }
                : s,
          ),
        }
      : {}),
  };
}

function mapCompatibility(id: string, c: any, visit: VisitFn): any {
  if (!c || typeof c !== "object") return c;
  return {
    ...c,
    ...(typeof c.heading === "string" ? { heading: mapStr(`${id}.heading`, c.heading, visit) } : {}),
    ...(typeof c.body === "string" ? { body: mapStr(`${id}.body`, c.body, visit) } : {}),
    ...(c.evidence && typeof c.evidence.label === "string"
      ? { evidence: { ...c.evidence, label: mapStr(`${id}.evidence`, c.evidence.label, visit) } }
      : {}),
    ...(c.table
      ? {
          table: {
            ...c.table,
            ...(typeof c.table.rowLabel === "string" ? { rowLabel: mapStr(`${id}.table.rowLabel`, c.table.rowLabel, visit) } : {}),
            ...(typeof c.table.takeaway === "string" ? { takeaway: mapStr(`${id}.table.takeaway`, c.table.takeaway, visit) } : {}),
            ...(typeof c.table.caption === "string" ? { caption: mapStr(`${id}.table.caption`, c.table.caption, visit) } : {}),
            ...(Array.isArray(c.table.columns)
              ? { columns: c.table.columns.map((col: string, i: number) => mapStr(`${id}.table.col[${i}]`, col, visit)) }
              : {}),
            ...(Array.isArray(c.table.rows)
              ? {
                  rows: c.table.rows.map((row: any, r: number) => ({
                    ...row,
                    ...(typeof row.note === "string" ? { note: mapStr(`${id}.table.row[${r}].note`, row.note, visit) } : {}),
                    ...(Array.isArray(row.cells)
                      ? {
                          cells: row.cells.map((cell: any, k: number) => {
                            if (typeof cell === "string") return mapStr(`${id}.table.row[${r}].c[${k}]`, cell, visit);
                            if (cell && typeof cell === "object" && typeof cell.text === "string") {
                              return { ...cell, text: mapStr(`${id}.table.row[${r}].c[${k}]`, cell.text, visit) };
                            }
                            return cell;
                          }),
                        }
                      : {}),
                  })),
                }
              : {}),
          },
        }
      : {}),
  };
}

function mapPerformanceText(id: string, p: any, visit: VisitFn): any {
  if (!p || typeof p !== "object") return p;
  return {
    ...p,
    ...(typeof p.summary === "string" ? { summary: mapStr(`${id}.summary`, p.summary, visit) } : {}),
    ...(typeof p.scope === "string" ? { scope: mapStr(`${id}.scope`, p.scope, visit) } : {}),
    ...(typeof p.method === "string" ? { method: mapStr(`${id}.method`, p.method, visit) } : {}),
    ...(typeof p.limits === "string" ? { limits: mapStr(`${id}.limits`, p.limits, visit) } : {}),
    ...(typeof p.evidence === "string" ? { evidence: mapStr(`${id}.evidence`, p.evidence, visit) } : {}),
    ...(typeof p.note === "string" ? { note: mapStr(`${id}.note`, p.note, visit) } : {}),
    ...(p.shortLabels && typeof p.shortLabels === "object"
      ? {
          shortLabels: Object.fromEntries(
            Object.entries(p.shortLabels).map(([k, v]) => [
              k,
              typeof v === "string" ? mapStr(`${id}.short[${sourceHash(k)}]`, v, visit) : v,
            ]),
          ),
        }
      : {}),
  };
}

function mapStudy(id: string, s: any, visit: VisitFn): any {
  if (!s || typeof s !== "object") return s;
  return {
    ...s,
    ...(typeof s.heading === "string" ? { heading: mapStr(`${id}.heading`, s.heading, visit) } : {}),
    ...(typeof s.prompt === "string" ? { prompt: mapStr(`${id}.prompt`, s.prompt, visit) } : {}),
    ...(typeof s.body === "string" ? { body: mapStr(`${id}.body`, s.body, visit) } : {}),
    ...(typeof s.models === "string" ? { models: mapStr(`${id}.models`, s.models, visit) } : {}),
    ...(typeof s.result === "string" ? { result: mapStr(`${id}.result`, s.result, visit) } : {}),
    ...(typeof s.advice === "string" ? { advice: mapStr(`${id}.advice`, s.advice, visit) } : {}),
    ...(s.original
      ? {
          original: {
            ...s.original,
            ...(typeof s.original.alt === "string" ? { alt: mapStr(`${id}.orig.alt`, s.original.alt, visit) } : {}),
            ...(typeof s.original.action === "string" ? { action: mapStr(`${id}.orig.action`, s.original.action, visit) } : {}),
          },
        }
      : {}),
    ...(Array.isArray(s.images)
      ? {
          images: s.images.map((img: any, i: number) => ({
            ...img,
            ...(typeof img.alt === "string" ? { alt: mapStr(`${id}.img[${i}].alt`, img.alt, visit) } : {}),
            ...(typeof img.detail === "string" ? { detail: mapStr(`${id}.img[${i}].detail`, img.detail, visit) } : {}),
          })),
        }
      : {}),
    ...(s.evidence && typeof s.evidence.label === "string"
      ? { evidence: { ...s.evidence, label: mapStr(`${id}.evidence`, s.evidence.label, visit) } }
      : {}),
    ...(s.more
      ? {
          more: {
            ...s.more,
            ...(typeof s.more.heading === "string" ? { heading: mapStr(`${id}.more.heading`, s.more.heading, visit) } : {}),
            ...(typeof s.more.body === "string" ? { body: mapStr(`${id}.more.body`, s.more.body, visit) } : {}),
            ...(typeof s.more.label === "string" ? { label: mapStr(`${id}.more.label`, s.more.label, visit) } : {}),
          },
        }
      : {}),
    ...(Array.isArray(s.blocks)
      ? {
          blocks: s.blocks.map((b: any, bi: number) => {
            if (b.text) return { ...b, text: mapInlines(`${id}.b[${bi}].t`, b.text, visit) };
            if (Array.isArray(b.images)) {
              return {
                ...b,
                images: b.images.map((img: any, ii: number) => ({
                  ...img,
                  ...(typeof img.alt === "string" ? { alt: mapStr(`${id}.b[${bi}].img[${ii}].alt`, img.alt, visit) } : {}),
                  ...(typeof img.detail === "string" ? { detail: mapStr(`${id}.b[${bi}].img[${ii}].detail`, img.detail, visit) } : {}),
                })),
              };
            }
            return b;
          }),
        }
      : {}),
    ...(s.credit ? { credit: mapInlines(`${id}.credit`, s.credit, visit) } : {}),
    ...(s.clip ? { clip: mapClip(`${id}.clip`, s.clip, visit) } : {}),
  };
}

function mapProductSection(id: string, p: any, visit: VisitFn): any {
  if (!p || typeof p !== "object") return p;
  return {
    ...p,
    ...(typeof p.intro === "string" ? { intro: mapStr(`${id}.intro`, p.intro, visit) } : {}),
    ...(typeof p.unique === "string" ? { unique: mapStr(`${id}.unique`, p.unique, visit) } : {}),
    ...(typeof p.good === "string" ? { good: mapStr(`${id}.good`, p.good, visit) } : {}),
    ...(typeof p.bad === "string" ? { bad: mapStr(`${id}.bad`, p.bad, visit) } : {}),
    ...(Array.isArray(p.slides) ? { slides: p.slides.map((s: any, i: number) => mapSlide(`${id}.slides[${i}]`, s, visit)) } : {}),
    ...(p.review
      ? {
          review: {
            ...p.review,
            ...(typeof p.review.intro === "string" ? { intro: mapStr(`${id}.rev.intro`, p.review.intro, visit) } : {}),
            ...(Array.isArray(p.review.good)
              ? { good: p.review.good.map((g: string, i: number) => mapStr(`${id}.rev.good[${i}]`, g, visit)) }
              : {}),
            ...(Array.isArray(p.review.bad)
              ? { bad: p.review.bad.map((b: string, i: number) => mapStr(`${id}.rev.bad[${i}]`, b, visit)) }
              : {}),
            ...(Array.isArray(p.review.quotes)
              ? { quotes: p.review.quotes.map((q: any, i: number) => mapQuote(`${id}.rev.q[${i}]`, q, visit)) }
              : {}),
            ...(p.review.clip ? { clip: mapClip(`${id}.rev.clip`, p.review.clip, visit) } : {}),
            ...(Array.isArray(p.review.link) && typeof p.review.link[0] === "string"
              ? { link: [mapStr(`${id}.rev.link`, p.review.link[0], visit), ...p.review.link.slice(1)] }
              : {}),
            ...(Array.isArray(p.review.questions)
              ? { questions: p.review.questions.map((q: any, i: number) => mapQuestion(`${id}.rev.qa[${i}]`, q, visit)) }
              : {}),
          },
        }
      : {}),
  };
}

export function walkAlternativesGuide(alt: any, visit: VisitFn): any {
  if (!alt) return alt;
  const p = `alt:${alt.slug}`;
  return {
    ...alt,
    ...(typeof alt.lead === "string" ? { lead: mapStr(`${p}:lead`, alt.lead, visit) } : {}),
    ...(typeof alt.overview === "string" ? { overview: mapStr(`${p}:overview`, alt.overview, visit) } : {}),
    ...(typeof alt.heroNote === "string" ? { heroNote: mapStr(`${p}:heroNote`, alt.heroNote, visit) } : {}),
    ...(alt.original ? { original: mapProductSection(`${p}:orig`, alt.original, visit) } : {}),
    ...(alt.apps
      ? {
          apps: Object.fromEntries(
            Object.entries(alt.apps).map(([appId, sec]) => [appId, mapProductSection(`${p}:app:${appId}`, sec, visit)]),
          ),
        }
      : {}),
    ...(Array.isArray(alt.outside)
      ? {
          outside: alt.outside.map((o: any) => ({
            ...o,
            ...(typeof o.action === "string" ? { action: mapStr(`${p}:out:${o.id}.action`, o.action, visit) } : {}),
          })),
        }
      : {}),
    ...(alt.compatibility ? { compatibility: mapCompatibility(`${p}:compat`, alt.compatibility, visit) } : {}),
    ...(Array.isArray(alt.credits)
      ? { credits: alt.credits.map((c: any, i: number) => mapCredit(`${p}:cred[${i}]`, c, visit)) }
      : {}),
  };
}

export function walkOriginalGuide(orig: any, visit: VisitFn): any {
  if (!orig) return orig;
  const p = `orig:${orig.slug}`;
  return {
    ...orig,
    ...(typeof orig.plans === "string" ? { plans: mapStr(`${p}:plans`, orig.plans, visit) } : {}),
    ...(typeof orig.guideLink === "string" ? { guideLink: mapStr(`${p}:guideLink`, orig.guideLink, visit) } : {}),
    ...(orig.window ? { window: mapWindow(`${p}:win`, orig.window, visit) } : {}),
    ...(Array.isArray(orig.slides) ? { slides: orig.slides.map((s: any, i: number) => mapSlide(`${p}:slides[${i}]`, s, visit)) } : {}),
    ...(orig.interfaceLink && typeof orig.interfaceLink.text === "string"
      ? { interfaceLink: { ...orig.interfaceLink, text: mapStr(`${p}:ifLink`, orig.interfaceLink.text, visit) } }
      : {}),
    ...(Array.isArray(orig.choices)
      ? {
          choices: orig.choices.map((c: any, i: number) => ({
            ...c,
            ...(typeof c.fit === "string" ? { fit: mapStr(`${p}:ch[${i}].fit`, c.fit, visit) } : {}),
            ...(typeof c.compared === "string" ? { compared: mapStr(`${p}:ch[${i}].cmp`, c.compared, visit) } : {}),
            ...(typeof c.free === "string" ? { free: mapStr(`${p}:ch[${i}].free`, c.free, visit) } : {}),
            ...(typeof c.checked === "string" ? { checked: mapStr(`${p}:ch[${i}].chk`, c.checked, visit) } : {}),
            ...(Array.isArray(c.source) && typeof c.source[0] === "string"
              ? { source: [mapStr(`${p}:ch[${i}].src`, c.source[0], visit), ...c.source.slice(1)] }
              : {}),
          })),
        }
      : {}),
    ...(orig.performance ? { performance: mapPerformanceText(`${p}:perf`, orig.performance, visit) } : {}),
    ...(Array.isArray(orig.studies)
      ? { studies: orig.studies.map((s: any) => mapStudy(`${p}:st:${s.id}`, s, visit)) }
      : {}),
  };
}

function mapFeedbackList(prefix: string, list: any[] | undefined, visit: VisitFn): any[] | undefined {
  if (!Array.isArray(list)) return list;
  return list.map((fb: any, i: number) => ({
    ...fb,
    ...(typeof fb.love === "string" ? { love: mapStr(`${prefix}:fb[${i}].love`, fb.love, visit) } : {}),
    ...(typeof fb.miss === "string" ? { miss: mapStr(`${prefix}:fb[${i}].miss`, fb.miss, visit) } : {}),
    ...(typeof fb.takeaway === "string" ? { takeaway: mapStr(`${prefix}:fb[${i}].take`, fb.takeaway, visit) } : {}),
    ...(Array.isArray(fb.quotes)
      ? { quotes: fb.quotes.map((q: any, j: number) => mapQuote(`${prefix}:fb[${i}].q[${j}]`, q, visit)) }
      : {}),
  }));
}

function mapTrial(prefix: string, t: any, visit: VisitFn): any {
  if (!t || typeof t !== "object") return t;
  return {
    ...t,
    ...(typeof t.pairedGradeNotice === "string" ? { pairedGradeNotice: mapStr(`${prefix}.pgn`, t.pairedGradeNotice, visit) } : {}),
    ...(typeof t.scope === "string" ? { scope: mapStr(`${prefix}.scope`, t.scope, visit) } : {}),
    ...(typeof t.metric === "string" ? { metric: mapStr(`${prefix}.metric`, t.metric, visit) } : {}),
    ...(typeof t.summary === "string" ? { summary: mapStr(`${prefix}.summary`, t.summary, visit) } : {}),
    ...(typeof t.method === "string" ? { method: mapStr(`${prefix}.method`, t.method, visit) } : {}),
    ...(typeof t.untimedReviewNote === "string" ? { untimedReviewNote: mapStr(`${prefix}.urn`, t.untimedReviewNote, visit) } : {}),
    ...(t.gradeNotes && typeof t.gradeNotes === "object"
      ? {
          gradeNotes: Object.fromEntries(
            Object.entries(t.gradeNotes).map(([app, note]) => [
              app,
              typeof note === "string" ? mapStr(`${prefix}.gn[${app}]`, note, visit) : note,
            ]),
          ),
        }
      : {}),
    ...(Array.isArray(t.images)
      ? {
          images: t.images.map((img: any, i: number) => ({
            ...img,
            ...(typeof img.alt === "string" ? { alt: mapStr(`${prefix}.img[${i}].alt`, img.alt, visit) } : {}),
            ...(typeof img.caption === "string" ? { caption: mapStr(`${prefix}.img[${i}].cap`, img.caption, visit) } : {}),
          })),
        }
      : {}),
  };
}

export function walkGuideData(data: any, visit: VisitFn): any {
  if (!data) return data;
  const p = `cmp:${data.slug}`;
  return {
    ...data,
    ...(typeof data.gridIntro === "string" ? { gridIntro: mapStr(`${p}:gridIntro`, data.gridIntro, visit) } : {}),
    ...(typeof data.takeaway === "string" ? { takeaway: mapStr(`${p}:takeaway`, data.takeaway, visit) } : {}),
    ...(typeof data.method === "string" ? { method: mapStr(`${p}:method`, data.method, visit) } : {}),
    ...(data.grid && Array.isArray(data.grid.rows)
      ? {
          grid: {
            ...data.grid,
            rows: data.grid.rows.map((r: any) => ({
              ...r,
              ...(typeof r.note === "string" ? { note: mapStr(`${p}:row:${r.id}.note`, r.note, visit) } : {}),
            })),
          },
        }
      : {}),
    ...(data.feedback ? { feedback: mapFeedbackList(p, data.feedback, visit) } : {}),
    ...(data.trial ? { trial: mapTrial(`${p}:trial`, data.trial, visit) } : {}),
    ...(Array.isArray(data.additionalTrials)
      ? { additionalTrials: data.additionalTrials.map((tr: any, i: number) => mapTrial(`${p}:add[${i}]`, tr, visit)) }
      : {}),
    ...(Array.isArray(data.questions)
      ? { questions: data.questions.map((q: any, i: number) => mapQuestion(`${p}:qa[${i}]`, q, visit)) }
      : {}),
    ...(Array.isArray(data.links)
      ? { links: data.links.map((l: any, i: number) => ({ ...l, label: mapStr(`${p}:link[${i}]`, l.label, visit) })) }
      : {}),
  };
}

export function walkAppGuide(rev: any, visit: VisitFn): any {
  if (!rev) return rev;
  const p = `rev:${rev.id}`;
  return {
    ...rev,
    ...(typeof rev.title === "string" ? { title: mapStr(`${p}:title`, rev.title, visit) } : {}),
    ...(typeof rev.description === "string" ? { description: mapStr(`${p}:desc`, rev.description, visit) } : {}),
    ...(typeof rev.edition === "string" ? { edition: mapStr(`${p}:edition`, rev.edition, visit) } : {}),
    ...(typeof rev.intro === "string" ? { intro: mapStr(`${p}:intro`, rev.intro, visit) } : {}),
    ...(rev.verdict
      ? {
          verdict: {
            ...rev.verdict,
            ...(typeof rev.verdict.intro === "string" ? { intro: mapStr(`${p}:v.intro`, rev.verdict.intro, visit) } : {}),
            ...(Array.isArray(rev.verdict.good)
              ? { good: rev.verdict.good.map((g: string, i: number) => mapStr(`${p}:v.good[${i}]`, g, visit)) }
              : {}),
            ...(Array.isArray(rev.verdict.bad)
              ? { bad: rev.verdict.bad.map((b: string, i: number) => mapStr(`${p}:v.bad[${i}]`, b, visit)) }
              : {}),
          },
        }
      : {}),
    ...(typeof rev.launch === "string" ? { launch: mapStr(`${p}:launch`, rev.launch, visit) } : {}),
    ...(typeof rev.speed === "string" ? { speed: mapStr(`${p}:speed`, rev.speed, visit) } : {}),
    ...(typeof rev.choice === "string" ? { choice: mapStr(`${p}:choice`, rev.choice, visit) } : {}),
    ...(typeof rev.reason === "string" ? { reason: mapStr(`${p}:reason`, rev.reason, visit) } : {}),
    ...(rev.window ? { window: mapWindow(`${p}:win`, rev.window, visit) } : {}),
    ...(Array.isArray(rev.slides) ? { slides: rev.slides.map((s: any, i: number) => mapSlide(`${p}:slides[${i}]`, s, visit)) } : {}),
    ...(rev.clip ? { clip: mapClip(`${p}:clip`, rev.clip, visit) } : {}),
    ...(rev.pairs
      ? {
          pairs: {
            windows: rev.pairs.windows.map((w: any, i: number) => mapWindow(`${p}:pw[${i}]`, w, visit)),
            slides: rev.pairs.slides.map((s: any, i: number) => mapSlide(`${p}:ps[${i}]`, s, visit)),
          },
        }
      : {}),
    ...(typeof rev.headline === "string" ? { headline: mapStr(`${p}:headline`, rev.headline, visit) } : {}),
    ...(typeof rev.body === "string" ? { body: mapStr(`${p}:body`, rev.body, visit) } : {}),
    ...(typeof rev.result === "string" ? { result: mapStr(`${p}:result`, rev.result, visit) } : {}),
    ...(typeof rev.snag === "string" ? { snag: mapStr(`${p}:snag`, rev.snag, visit) } : {}),
    ...(typeof rev.proof === "string" ? { proof: mapStr(`${p}:proof`, rev.proof, visit) } : {}),
    ...(typeof rev.comparison === "string" ? { comparison: mapStr(`${p}:comparison`, rev.comparison, visit) } : {}),
    ...(typeof rev.tradeoff === "string" ? { tradeoff: mapStr(`${p}:tradeoff`, rev.tradeoff, visit) } : {}),
    ...(typeof rev.takeaway === "string" ? { takeaway: mapStr(`${p}:takeaway`, rev.takeaway, visit) } : {}),
    ...(typeof rev.feedback === "string" ? { feedback: mapStr(`${p}:feedback`, rev.feedback, visit) } : {}),
    ...(typeof rev.activity === "string" ? { activity: mapStr(`${p}:activity`, rev.activity, visit) } : {}),
    ...(typeof rev.performance === "string" ? { performance: mapStr(`${p}:perf`, rev.performance, visit) } : {}),
    ...(rev.performanceText ? { performanceText: mapPerformanceText(`${p}:perfText`, rev.performanceText, visit) } : {}),
    ...(Array.isArray(rev.method)
      ? { method: rev.method.map((para: any[], i: number) => mapInlines(`${p}:method[${i}]`, para, visit)) }
      : {}),
    ...(Array.isArray(rev.credits)
      ? { credits: rev.credits.map((c: any, i: number) => mapCredit(`${p}:cred[${i}]`, c, visit)) }
      : {}),
    ...(rev.compatibility ? { compatibility: mapCompatibility(`${p}:compat`, rev.compatibility, visit) } : {}),
    ...(Array.isArray(rev.stories)
      ? { stories: rev.stories.map((s: any) => mapStudy(`${p}:story:${s.id}`, s, visit)) }
      : {}),
    ...(Array.isArray(rev.questions)
      ? { questions: rev.questions.map((q: any, i: number) => mapQuestion(`${p}:qa[${i}]`, q, visit)) }
      : {}),
    ...(rev.reports ? { reports: mapFeedbackList(`${p}:rep`, rev.reports, visit) } : {}),
    ...(rev.notes && typeof rev.notes === "object"
      ? {
          notes: Object.fromEntries(
            Object.entries(rev.notes).map(([k, v]) => [k, typeof v === "string" ? mapStr(`${p}:note:${k}`, v, visit) : v]),
          ),
        }
      : {}),
    ...(rev.studies && typeof rev.studies === "object"
      ? {
          studies: Object.fromEntries(
            Object.entries(rev.studies).map(([k, v]) => [k, mapStudy(`${p}:st:${k}`, v, visit)]),
          ),
        }
      : {}),
  };
}

export function walkHighlights(id: string, quotes: any[], visit: VisitFn): any[] {
  return quotes.map((q, i) => mapQuote(`hl:${id}[${i}]`, q, visit));
}

export function walkGradeReasons(pageKey: string, map: Record<string, Record<string, any>> | undefined, visit: VisitFn): any {
  if (!map) return map;
  return Object.fromEntries(
    Object.entries(map).map(([app, reasons]) => [
      app,
      Object.fromEntries(
        Object.entries(reasons).map(([dim, r]) => [
          dim,
          {
            ...r,
            ...(typeof r.sentence === "string" ? { sentence: mapStr(`gr:${pageKey}:${app}:${dim}.s`, r.sentence, visit) } : {}),
            ...(typeof r.status === "string" ? { status: mapStr(`gr:${pageKey}:${app}:${dim}.st`, r.status, visit) } : {}),
          },
        ]),
      ),
    ]),
  );
}
