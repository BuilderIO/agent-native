import { evidenceUrl, reportCopy } from "./store-photo-report-data";
const results = [
  { name: "Mermaid", times: [7.3, 25.1, 96.35, 202.75, 99.55] },
  { name: "Excalidraw", times: [9.25, 32.1, 122.65, 265.65, 9.9] },
];
const tasks = [
  "7 shapes",
  "31 shapes",
  "127 shapes",
  "255 shapes",
  "Recolor 127 shapes",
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
            Download Mermaid source
          </a>{" "}
          <a
            className="ms-3 text-sm underline underline-offset-4"
            href={evidenceUrl + "#one-prompt-two-diagrams"}
          >
            Prompt and outputs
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
      <section
        id="performance"
        className="min-w-0 scroll-mt-24 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-y-2">
          <h2 className="m-0 text-2xl font-medium tracking-tight">
            Performance comparison
          </h2>
          <time
            className="text-sm text-[var(--b-text-secondary)]"
            dateTime="2026-12-19"
          >
            Tested {reportCopy.date}
          </time>
        </div>
        <p className="my-4 max-w-[76ch] leading-relaxed text-[var(--b-text-secondary)]">
          Mermaid produced an SVG faster at every size. Excalidraw took longer
          to import the text, but once the shapes were on the canvas, changing
          all their outlines and exporting again was much faster.
        </p>
        <figure className="m-0">
          <figcaption className="mb-5 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>Median time to SVG · Lower is faster</span>
            <span className="inline-flex gap-5">
              {results.map(({ name }, i) => (
                <span className="inline-flex items-center gap-2" key={name}>
                  <span
                    className={
                      "size-3 rounded-sm " +
                      (i ? "bg-violet-300" : "bg-sky-300")
                    }
                  />
                  {name}
                </span>
              ))}
            </span>
          </figcaption>
          {tasks.map((task, index) => (
            <div
              key={task}
              className="grid items-center gap-2 border-t border-[var(--b-border-subtle)] py-4 md:grid-cols-[12rem_1fr]"
            >
              <span>{task}</span>
              <div className="space-y-2">
                {results.map(({ name, times }, i) => (
                  <div
                    key={name}
                    className="grid grid-cols-[1fr_5rem] items-center gap-3 text-sm tabular-nums"
                  >
                    <span className="sr-only">{name}</span>
                    <div className="h-3 rounded-sm bg-white/5">
                      <div
                        className={
                          "h-full rounded-sm " +
                          (i ? "bg-violet-300" : "bg-sky-300")
                        }
                        style={{ width: (100 * times[index]!) / 300 + "%" }}
                      />
                    </div>
                    <span className="text-end">
                      {times[index]!.toFixed(1)} ms
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </figure>
        <p className="mt-4 text-sm leading-relaxed text-[var(--b-text-secondary)]">
          12 runs per task on an Apple M4 Max in Chromium 159. We timed the
          rendering libraries, excluding app startup and file writes.
        </p>
        <div className="mt-4 flex flex-wrap gap-5 text-sm underline-offset-4">
          <a className="underline" href={evidenceUrl + "#diagram-benchmark"}>
            Method and code
          </a>
          <a
            className="underline"
            href="/store-preview/samples/diagram-export.json"
            download
          >
            Diagrams and raw results
          </a>
          <a className="underline" href="#performance">
            Link to performance
          </a>
        </div>
      </section>
    </>
  );
}
