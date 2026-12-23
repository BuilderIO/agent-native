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
const article = {
  promptHeading: "AI generation comparison",
  diagramIntro:
    "We asked GPT Astra to draw a shop’s returns policy, then opened the same diagram in Mermaid and Excalidraw. Both show a decision the shop never asked for.",
  miroIntro: "Working in Miro? Paste the same source into",
  miroEditor: "Miro’s Mermaid editor",
  miroSync:
    ". You can change the diagram on the board and keep the code in sync. We haven’t tested this example in Miro.",
  sourceDownload: "Download Mermaid source",
  methodHeading: "How we compared the outputs",
};
