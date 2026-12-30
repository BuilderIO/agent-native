import { docsLocaleFromSegment } from "../components/docs-locale";
import { openCodeVsPi } from "../components/store-site/guides/versus/opencode-vs-pi";
import { t3CodeVsOpenCode } from "../components/store-site/guides/versus/t3-code-vs-opencode";
import { localizedEvidenceLabels } from "./evidence-labels.server";
import { walkVersusGuide } from "./guides-i18n-walk";
import { loadGuideI18n, resolveUnit } from "./guides-i18n.server";
import { storeMessages } from "./store-messages.server";
import { versusReport } from "./store-versus.server";

export function localizedVersus(
  segment: string | undefined,
  key: "openCodePi" | "t3OpenCode",
) {
  const locale = docsLocaleFromSegment(segment);
  if (!locale) return null;
  const source = key === "openCodePi" ? openCodeVsPi : t3CodeVsOpenCode;
  const bundle = loadGuideI18n(locale, "comparison", source.slug);
  const guide = walkVersusGuide(
    source,
    (id, en) => resolveUnit(bundle, id, en) ?? en,
  );
  // Keep raw task names identical across apps for timing and grade calculations.
  const labels: Record<string, string> = {};
  for (const [
    index,
    entry,
  ] of source.performance?.trial.runs[0]?.tasks.entries() ?? []) {
    labels[entry.task] =
      resolveUnit(
        bundle,
        "vs:" + source.slug + ".task[" + index + "]",
        entry.task,
      ) ?? entry.task;
  }
  if (guide.performance) guide.performance.text.shortLabels = labels;
  const en = storeMessages["en-US"].store.howto.versus;
  const local = storeMessages[locale].store.howto.versus;
  const evidenceLabels = {
    ...localizedEvidenceLabels(
      locale,
      source.apps.map((a) => a.name),
    ),
    ...Object.fromEntries(
      Object.entries(en).map(([k, v]) => [v, local[k as keyof typeof local]]),
    ),
  };
  return { ...versusReport(guide), evidenceLabels };
}
