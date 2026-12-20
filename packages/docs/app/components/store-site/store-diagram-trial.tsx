import { useT } from "@agent-native/core/client/i18n";
import { IconDownload } from "@tabler/icons-react";

import { StoreScreenshot } from "./store-tiles";
import { drawings, palettes } from "./store-trial-data";

const folder = "/store-preview/samples/";
const heading = "m-0 text-2xl font-medium tracking-tight";
const copy =
  "m-0 max-w-[72ch] text-base leading-relaxed text-[var(--b-text-secondary)]";
function Drawing({ file }: { file: string }) {
  const t = useT();
  return (
    <a
      href={folder + file}
      download
      className="inline-flex items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"
    >
      <IconDownload size={16} aria-hidden />
      {t("alternatives.diagram.download", { file })}
    </a>
  );
}

export function DiagramTrial({ reverse }: { reverse?: string | undefined }) {
  const t = useT();
  return (
    <>
      <section id="sample-files" className="scroll-mt-32 flex flex-col gap-3">
        <h2 className={heading}>{t("alternatives.diagram.test")}</h2>
        <p className={copy}>{t("alternatives.diagram.steps")}</p>
      </section>
      <section className="grid gap-5 md:grid-cols-2">
        {[drawings[0], drawings[1]].map((file, index) => {
          const caption = t(
            index === 0
              ? "alternatives.diagram.original"
              : "alternatives.diagram.imported",
          );
          return (
            <figure key={file} className="m-0 min-w-0">
              <StoreScreenshot
                hero
                src={
                  folder +
                  (index === 0 ? "excalidraw-moved.png" : "tldraw-moved.png")
                }
                alt={caption}
                width={2400}
                height={1380}
                className="block h-auto w-full rounded-xl"
              />
              <figcaption className="mt-3 flex flex-col items-start gap-2">
                <span className="font-medium">{caption}</span>
                <Drawing file={file} />
              </figcaption>
            </figure>
          );
        })}
      </section>
      <section className="grid items-center gap-6 border-t border-[var(--b-border-subtle)] pt-8 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <h2 className={heading}>{t("alternatives.diagram.colors")}</h2>
          <p className={copy}>{t("alternatives.diagram.fix")}</p>
          <div className="grid grid-cols-3 gap-2" dir="ltr">
            {palettes.map((colors, index) => (
              <div
                key={colors[0]}
                className="col-span-3 grid grid-cols-3 gap-2"
              >
                <span dir="auto" className="col-span-3 text-sm">
                  {t(
                    index === 0
                      ? "alternatives.diagram.original"
                      : "alternatives.diagram.retry",
                  )}
                </span>
                {colors.map((color) => (
                  <code
                    key={color}
                    className="rounded-lg py-2 text-center text-xs sm:text-sm"
                    style={{ backgroundColor: color, color: "#171717" }}
                  >
                    {color}
                  </code>
                ))}
              </div>
            ))}
          </div>
        </div>
        <figure className="m-0 min-w-0">
          <StoreScreenshot
            hero={false}
            src={folder + "tldraw-palette-moved.png"}
            alt={t("alternatives.diagram.retry")}
            width={2400}
            height={1380}
            className="block h-auto w-full rounded-xl"
          />
          <figcaption className="mt-3 flex flex-col items-start gap-2">
            <span className="font-medium">
              {t("alternatives.diagram.files")}
            </span>
            <Drawing file={drawings[2]} />
            <Drawing file={drawings[3]} />
          </figcaption>
        </figure>
      </section>
      {reverse && (
        <section
          id="return-trip"
          className="grid items-center gap-6 md:grid-cols-2"
        >
          <div>
            <h2 className={heading}>{"Copying back to Excalidraw"}</h2>
            <p className={copy + " mt-3"}>{reverse}</p>
          </div>
          <StoreScreenshot
            hero={false}
            src={folder + "return-trip.webp"}
            alt={reverse}
            width={2400}
            height={1380}
            className="block h-auto w-full rounded-xl"
          />
        </section>
      )}
      <p className="m-0 text-sm text-[var(--b-text-secondary)]">
        {t("alternatives.diagram.method")}
      </p>
    </>
  );
}
