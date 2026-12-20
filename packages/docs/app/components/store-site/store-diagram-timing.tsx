import { TimingChart, TimingSection } from "./store-editor-timing";
import { medianMs, diagramTrials } from "./store-performance-reading";
import { evidenceUrl } from "./store-photo-report-data";
const results = [{ name: "Mermaid" }, { name: "Excalidraw" }];
export function DiagramTiming() {
  return (
    <>
      <section className="border-t border-[var(--b-border-subtle)] pt-8">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          {article.promptHeading}
        </h2>
        <p className="lg:max-w-[75%] leading-relaxed text-[var(--b-text-secondary)]">
          {article.diagramIntro}
        </p>
        <blockquote className="mx-0 my-5 max-w-[80ch] border-s-2 border-[var(--b-border-default)] ps-4 leading-relaxed">
          Create a Mermaid flowchart for an online shop’s returns policy. Show a
          refund for damaged goods, a return label for eligible items within 30
          days and a manual review for late requests. Route each outcome to a
          customer notification. Make the decision paths and labels easy to
          read. Return only the Mermaid source.
        </blockquote>
        <div className="grid gap-6 md:grid-cols-2">
          {results.map(({ name }) => {
            const src =
              "/store-preview/samples/returns-" + name.toLowerCase() + ".webp";
            return (
              <figure className="m-0" key={name}>
                <figcaption className="mb-3">{name}</figcaption>
                <a
                  href={src}
                  className="block rounded-xl bg-[#e9eaed] p-4"
                  aria-label={"View full-size " + name + " diagram"}
                >
                  <img
                    decoding="async"
                    className="h-[clamp(250px,28vw,370px)] w-full object-contain mix-blend-multiply"
                    width={1520}
                    height={1880}
                    src={src}
                    loading="lazy"
                    alt={
                      name +
                      " showing a returns policy with four outcomes including a rejection for ineligible items"
                    }
                  />
                </a>
              </figure>
            );
          })}
        </div>
        <p className="lg:max-w-[75%] leading-relaxed text-[var(--b-text-secondary)]">
          Follow the “No” branch under “Is the item eligible for return?” Both
          diagrams decline the return. The prompt left that case open. If your
          team would review those requests instead, edit the rule in Mermaid or
          reconnect the arrow in Excalidraw.
        </p>
        <p className="lg:max-w-[75%] leading-relaxed text-[var(--b-text-secondary)]">
          {article.miroIntro}{" "}
          <a
            className="underline underline-offset-4"
            href="https://help.miro.com/hc/en-us/articles/7004628130962-Create-Mermaid-diagrams"
          >
            {article.miroEditor}
          </a>
          {article.miroSync}
        </p>
        <a
          className="text-sm underline underline-offset-4"
          href="/store-preview/samples/returns-flow.mmd"
          download
        >
          {article.sourceDownload}
        </a>
        <a
          className="ms-4 text-sm underline underline-offset-4"
          href={evidenceUrl + "#one-prompt-two-diagrams"}
        >
          {article.methodHeading}
        </a>
      </section>
    </>
  );
}
export function DiagramPerformance({
  app,
  score,
}: { app?: string; score?: number | null } = {}) {
  const names = app ? [app] : results.map((r) => r.name);
  const rows = app
    ? diagramActions.map((r) => ({
        ...r,
        values: r.values.filter(
          (_, index) => index === (app === "Excalidraw" ? 1 : 0),
        ),
      }))
    : diagramActions;
  const boards = diagramTrials.filter(
    (row) => !app || row.app === "Miro" || row.app === app,
  );
  return (
    <TimingSection
      score={score}
      summary={article.boardSummary}
      method={evidenceUrl + "#diagram-benchmark"}
      more={
        <>
          <p className="text-sm text-[var(--b-text-secondary)]">
            {article.boardMethod} {article.diagramMethod}
          </p>
          <a
            className="text-sm underline"
            href="/store-preview/samples/diagram-export.json"
            download
          >
            {article.rawDownload}
          </a>
        </>
      }
    >
      <TimingChart
        names={boards.map((row) => row.app)}
        rows={[
          { task: article.pan, values: boards.map((row) => medianMs(row.pan)) },
          {
            task: article.center,
            values: boards.map((row) => medianMs(row.center)),
          },
        ]}
      />
      <h3 className="my-3 text-lg font-medium">{article.zoom}</h3>
      <p className="text-sm text-[var(--b-text-secondary)]">
        {article.zoomMethod}{" "}
        <a
          className="underline"
          href={evidenceUrl.replace(
            "/README.md",
            "/fieldwork/boards/navigation.json",
          )}
        >
          {article.navigationData}
        </a>
      </p>
      <dl className="m-0">
        {boards.map((row) => (
          <div
            key={row.app}
            className="grid gap-1 border-t border-[var(--b-border-subtle)] py-3 sm:grid-cols-2"
          >
            <dt>
              {row.app} · {row.before} → {row.after} px
            </dt>
            <dd className="m-0 tabular-nums sm:text-end">
              {Number(medianMs(row.zoomIn).toFixed(2))} {article.zoomIn} ·{" "}
              {Number(medianMs(row.zoomOut).toFixed(2))} {article.zoomOut}
            </dd>
          </div>
        ))}
      </dl>
      <h3 className="my-3 text-lg font-medium">{article.svgTiming}</h3>
      <TimingChart names={names} rows={rows} />
    </TimingSection>
  );
}
export const diagramActions = [
  { task: "First export from text", values: [124.65, 189.1] },
  { task: "Reopen and export", values: [107.0, 10.8] },
  { task: "Recolor borders and export", values: [98.7, 10.5] },
  {
    task: "Export a larger diagram after warm-up",
    values: [206.2, 290.55],
  },
];

// Editorial content for the English comparison edition.
const article = {
  boardMethod:
    "On December 20, 2026, we used Chromium 156 on a shared M5 Pro and tested all six editor orders after warmup. Each diagram moved down 120 pixels. We restored the view with Alt+1 in Miro, Shift+1 in Excalidraw and Reset view in Mermaid Live. Timing ended within one pixel of the target. Waiting for exact edges raised Miro’s restore median to 123.8 ms. The SVG test used only the two drawing libraries.",
  zoom: "Zoom in and back out",
  zoomMethod:
    "We timed six clicks in each direction on a shared M5 Pro, from pressing the control until the diagram stopped resizing. Each editor returned to the starting width. Miro’s larger animated step makes these medians unsuitable for ranking.",
  zoomIn: "ms in",
  zoomOut: "ms out",
  pan: "Pan down 120 pixels",
  center: "Restore the fitted view",
  boardSummary:
    "We graded movement and recentering across all three editors. Each restored the original diagram position in six out of six trials. Zoom and SVG exports are separate tests.", // i18n-ignore: English benchmark edition.
  promptHeading: "AI generation comparison",
  diagramIntro:
    "We asked GPT Astra to draw a shop’s returns policy, then opened the same diagram in Mermaid and Excalidraw. Both show a decision the shop never asked for.",
  miroIntro: "Working in Miro? Paste the same source into",
  miroEditor: "Miro’s Mermaid editor",
  miroSync:
    ". You can change the diagram on the board and keep the code in sync. We haven’t tested this example in Miro.",
  sourceDownload: "Download Mermaid source",
  methodHeading: "How we compared the outputs",
  diagramMethod:
    "We ran each SVG export 12 times in Chromium on an Apple M4 Max. The first export starts on a fresh page with the libraries loaded. The first three tasks use 127 shapes. The larger diagram uses 255 shapes and warmed libraries. Timing ends when the SVG is ready, before saving to disk.",
  navigationData: "View movement and zoom trials",
  rawDownload: "Download diagrams and raw results",
  svgTiming: "Time to export an SVG",
};
