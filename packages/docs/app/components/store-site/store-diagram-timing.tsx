import { TimingChart, TimingSection } from "./store-editor-timing";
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
export function DiagramPerformance({ app }: { app?: string } = {}) {
  const names = app ? [app] : results.map((r) => r.name);
  const rows = app
    ? diagramActions.map((r) => ({
        ...r,
        values: r.values.filter(
          (_, index) => index === (app === "Excalidraw" ? 1 : 0),
        ),
      }))
    : diagramActions;
  return (
    <TimingSection
      summary={
        app
          ? article.single
          : "**Mermaid was faster at turning text into a diagram.** For repeat exports, **Excalidraw reused the layout** and took about a tenth of the time. We timed the two libraries in a browser. Miro’s hosted board wasn’t part of this test."
      }
      method={evidenceUrl + "#diagram-benchmark"}
      more={
        <>
          <p className="text-sm text-[var(--b-text-secondary)]">
            {article.diagramMethod}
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
  single:
    "We timed SVG exports with the drawing library in a browser. We have no matched Miro measurement, so these times don’t contribute to the score.", // i18n-ignore: English benchmark edition.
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
    "We ran each task 12 times in Chromium on an Apple M4 Max. The first export starts on a fresh page with the libraries loaded. The first three tasks use 127 shapes. The larger diagram uses 255 shapes and warmed libraries. Timing ends when the SVG is ready, before saving to disk.",
  rawDownload: "Download diagrams and raw results",
  svgTiming: "Time to export an SVG",
};
