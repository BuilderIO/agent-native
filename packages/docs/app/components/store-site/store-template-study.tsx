import {
  templateStudies,
  colorStudies,
  originalPoster,
  layerStudy,
} from "./store-template-study-data";
import { StoreScreenshot } from "./store-tiles";

export function TemplateStudy({
  editor,
}: {
  editor: keyof typeof templateStudies;
}) {
  const study = templateStudies[editor];
  return (
    <section
      id="template-test"
      className="grid scroll-mt-32 gap-5 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {study.question}
      </h2>
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-9">
        <a
          href={originalPoster.file}
          className="mx-auto w-full max-w-[19rem] md:max-w-none"
        >
          <StoreScreenshot
            hero={false}
            src={originalPoster.file}
            alt={originalPoster.alt}
            width={1100}
            height={1260}
            className="block w-full rounded-lg"
          />
        </a>
        <div className="grid min-w-0 gap-5 text-base leading-relaxed text-[var(--b-text-secondary)]">
          <p className="m-0 max-w-[70ch]">{study.result}</p>
          <div
            className={
              editor === "photoshop"
                ? "grid grid-cols-3 gap-2 sm:gap-4"
                : "grid grid-cols-2 gap-3 sm:gap-5"
            }
          >
            {study.images.map(({ file, label, alt }) => (
              <figure key={label} className="m-0 grid min-w-0 gap-2">
                <figcaption className="self-end text-xs font-medium text-[var(--b-text-primary)] sm:text-sm">
                  {label}
                </figcaption>
                <a href={file} className="overflow-hidden rounded-lg">
                  <StoreScreenshot
                    hero={false}
                    src={file}
                    alt={alt}
                    width={480}
                    height={268}
                    className="block w-full"
                  />
                </a>
              </figure>
            ))}
          </div>
          <p className="m-0 max-w-[70ch]">{study.advice}</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-[var(--b-text-primary)] [&_a]:underline! [&_a]:underline-offset-4">
            <a download href={originalPoster.download}>
              {originalPoster.action}
            </a>
            <a href={study.href}>{study.source}</a>
          </div>
        </div>
      </div>
      {editor !== "compositor" && (
        <div className="mt-2 grid max-w-[72ch] gap-2">
          <h3 className="m-0 text-lg font-medium">{layerStudy.title}</h3>
          <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
            {layerStudy[editor]}
          </p>
          <a
            className="text-sm underline! underline-offset-4"
            href={layerStudy.href}
          >
            {layerStudy.evidence}
          </a>
        </div>
      )}
    </section>
  );
}

export function ColorStudy({ editor }: { editor: keyof typeof colorStudies }) {
  const colorStudy = colorStudies[editor];
  return (
    <section
      id="color-adjustments"
      className="grid gap-4 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {colorStudy.heading}
      </h2>
      <p className="m-0 max-w-[72ch] leading-relaxed text-[var(--b-text-secondary)]">
        {colorStudy.body}
      </p>
      <div
        className={
          colorStudy.images.length === 3
            ? "grid grid-cols-3 gap-2 sm:gap-5"
            : "grid grid-cols-2 gap-3 sm:gap-5"
        }
      >
        {colorStudy.images.map(([label, id, alt]) => {
          const src = "/store-preview/samples/psd/" + id + ".webp";
          return (
            <figure className="m-0 grid min-w-0 gap-2" key={id}>
              <figcaption className="text-sm font-medium">{label}</figcaption>
              <a href={src}>
                <StoreScreenshot
                  hero={false}
                  width={560}
                  height={560}
                  src={src}
                  alt={alt}
                  className="block w-full rounded-lg"
                />
              </a>
            </figure>
          );
        })}
      </div>
      <p className="m-0 text-sm leading-relaxed text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4">
        <a href={colorStudy.source}>{colorStudy.credit}</a> ·{" "}
        <a href="https://www.esa.int/">ESA</a>/
        <a href="https://www.nasa.gov/">NASA</a> {colorStudy.contributor} ·{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> ·{" "}
        {colorStudy.edits} <a href={colorStudy.proof}>{colorStudy.methods}</a>
      </p>
    </section>
  );
}
