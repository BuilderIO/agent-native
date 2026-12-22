import { templateStudies, templateSource } from "./store-template-study-data";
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
      <div
        className={
          editor === "photocraft"
            ? "grid gap-4 md:grid-cols-2"
            : editor === "compositor"
              ? "grid gap-3 sm:grid-cols-3 sm:gap-5"
              : "grid grid-cols-3 gap-2 sm:gap-5"
        }
      >
        {study.images.map(({ file, label, alt }, index) => (
          <figure
            key={label}
            className={
              editor === "compositor"
                ? "m-0 grid min-w-0 grid-cols-[6rem_1fr] items-center gap-2 sm:grid-cols-1"
                : "m-0 grid min-w-0 gap-2"
            }
          >
            <figcaption className="text-sm font-medium sm:self-end">
              {label}
            </figcaption>
            {editor === "photocraft" ? (
              <a href={file}>
                <StoreScreenshot
                  hero={false}
                  src={file}
                  alt={alt}
                  width={1485}
                  height={700}
                  className="w-full rounded-lg"
                />
              </a>
            ) : (
              <div
                className={
                  editor === "photoshop"
                    ? "aspect-[176/90] overflow-hidden rounded-lg"
                    : "aspect-[146/32] overflow-hidden rounded-lg"
                }
              >
                <StoreScreenshot
                  hero={false}
                  src={file}
                  alt={alt}
                  className="block h-full w-full object-cover"
                  style={{ objectPosition: "center " + index * 50 + "%" }}
                />
              </div>
            )}
          </figure>
        ))}
      </div>
      <div className="grid gap-4 text-base leading-relaxed text-[var(--b-text-secondary)] md:grid-cols-2 md:gap-8">
        <p className="m-0">{study.result}</p>
        <p className="m-0">{study.advice}</p>
      </div>
      <a
        className="w-fit text-sm font-medium underline! underline-offset-4"
        href={templateSource}
      >
        {study.source}
      </a>
    </section>
  );
}
