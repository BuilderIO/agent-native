const results = [
  { name: "Mermaid", time: 104.8 },
  { name: "Excalidraw", time: 147 },
];
export function DiagramTiming() {
  return (
    <>
      <section className="grid items-center gap-6 border-t border-[var(--b-border-subtle)] pt-8 md:grid-cols-2 md:gap-12">
        <div>
          <h2 className="m-0 text-2xl font-medium tracking-tight">
            One AI prompt, two diagrams
          </h2>
          <blockquote className="my-5 border-s-2 border-[var(--b-border-default)] ps-4 text-base leading-relaxed">
            Draw a Mermaid flowchart for a support team. When a ticket arrives,
            route outages to the on-call engineer and everything else to the
            support queue. Both paths should end with a reply to the customer.
            Use short labels.
          </blockquote>
          <p className="text-base leading-relaxed text-[var(--b-text-secondary)]">
            We gave both renderers the same text from GPT Astra. Both kept the
            right connections. In the Excalidraw export, “Outage?” broke across
            two lines. You can widen that diamond by hand.
          </p>
          <a
            className="text-sm underline underline-offset-4"
            href="/store-preview/samples/ticket-flow.mmd"
            download
          >
            Download the AI’s Mermaid source
          </a>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {results.map(({ name }) => (
            <figure className="m-0" key={name}>
              <figcaption className="mb-3">{name}</figcaption>
              <a
                href={
                  "/store-preview/samples/ticket-" +
                  name.toLowerCase() +
                  ".webp"
                }
              >
                <img
                  className="w-full rounded-lg bg-white p-2"
                  width={1100}
                  height={1100}
                  src={
                    "/store-preview/samples/ticket-" +
                    name.toLowerCase() +
                    ".webp"
                  }
                  loading="lazy"
                  alt={
                    name +
                    " flowchart routing outages to an on-call engineer and other tickets to support before replying"
                  }
                />
              </a>
            </figure>
          ))}
        </div>
      </section>
      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] pt-8 md:grid-cols-2 md:gap-12">
        <div>
          <h2 className="m-0 text-2xl font-medium tracking-tight">
            How fast is a larger diagram?
          </h2>
          <p className="mt-3 max-w-prose text-base leading-relaxed text-[var(--b-text-secondary)]">
            If you keep diagrams in Git, Mermaid can turn the text directly into
            an SVG. Excalidraw takes an extra step that’s useful in a workshop.
            You can drag individual shapes around before exporting.
          </p>
          <p className="mt-3 text-base leading-relaxed text-[var(--b-text-secondary)]">
            On a map of 127 software modules, the difference was about four
            hundredths of a second. Choose based on how you want to edit.
          </p>
        </div>
        <figure className="m-0">
          <figcaption className="mb-5 text-base">
            Median time to produce an SVG · 127 shapes
          </figcaption>
          {results.map(({ name, time }, i) => (
            <div
              key={name}
              className="mb-4 grid grid-cols-[6rem_1fr_4rem] items-center gap-3 text-sm"
            >
              <span>{name}</span>
              <div className="h-4 rounded-sm bg-white/5">
                <div
                  className={
                    "h-full rounded-sm " + (i ? "bg-violet-300" : "bg-sky-300")
                  }
                  style={{ width: (100 * time) / 160 + "%" }}
                />
              </div>
              <span className="text-end tabular-nums">
                {Math.round(time)} ms
              </span>
            </div>
          ))}
          <details className="mt-5 text-sm leading-relaxed text-[var(--b-text-secondary)]">
            <summary className="cursor-pointer text-[var(--b-text-primary)]">
              How we tested
            </summary>
            <p className="my-3">
              We ran the same text through both rendering libraries 11 times
              after a warmup, alternating the order on an M4 Max in offline
              Chromium 159. Mermaid 11.15 rendered directly. Excalidraw 0.18.1
              used mermaid-to-excalidraw 2.2.2 with font embedding off. All
              labels survived. These times exclude opening the apps, downloading
              fonts and saving to disk.
            </p>
            <a
              className="underline underline-offset-4"
              href="/store-preview/samples/diagram-export.json"
              download
            >
              Download the diagram source and timings
            </a>
          </details>
        </figure>
      </section>
    </>
  );
}
