import { IconArrowRight, IconArrowUpRight } from "@tabler/icons-react";
import { Link } from "react-router";

import { alternativesPath } from "./store-alternatives-data";
import { Highlights } from "./store-highlights";
import { Chapter, reportHeading } from "./store-report-chapters";
import { useStorePath } from "./store-site-flag";
import { StoreScreenshot } from "./store-tiles";

const pairs = [
  {
    slug: "figma",
    title: "Figma vs FigCraft", // i18n-ignore: English research article.
    insight:
      "These views show the same music player at different zoom levels. **Follow the layer names** to get your bearings. In both editors, select “Hero” under “Hello” in the left panel to work on the player without the instructions above it.",
    screens: [
      {
        name: "Figma",
        href: "https://www.figma.com/",
        file: "night-drive-figma",
        width: 2304,
        height: 1376,
        alt: "Figma showing the Night Drive player below its instructions, with Hero in the layer list.",
      },
      {
        name: "FigCraft",
        href: "/apps/store/figcraft/",
        file: "night-drive-figcraft",
        width: 1800,
        height: 1060,
        alt: "FigCraft zoomed in on the Night Drive player with Hero selected in the left panel.",
      },
    ],
  },
  {
    slug: "photoshop",
    title: "Photoshop vs PhotoCraft", // i18n-ignore: English research article.
    insight:
      "To bring out the shadows in the waves, start in the same place in both editors. **Curves sits just above Layers** on the right. Photoshop puts the red, green and blue channels in a row of colored buttons. In PhotoCraft, open the RGB menu above the graph to adjust one color at a time.",
    screens: [
      {
        name: "Photoshop",
        href: "https://www.adobe.com/products/photoshop.html",
        file: "curves-photoshop",
        width: 3110,
        height: 1952,
        alt: "Photoshop showing a sunset over waves and colored channel buttons above the Curves graph.",
      },
      {
        name: "PhotoCraft",
        href: "/apps/store/photocraft/",
        file: "curves-photocraft",
        width: 1560,
        height: 1020,
        alt: "PhotoCraft showing the same sunset with the RGB channel menu above the Curves graph.",
      },
    ],
  },
];

export function ReportInterfaces() {
  const path = useStorePath();
  return (
    <section
      id="interfaces"
      aria-labelledby="interfaces-title"
      className="mx-auto w-full scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <Chapter id="interfaces" />
      <h2 id="interfaces-title" className={reportHeading}>
        {interfaceHeading}
      </h2>
      {pairs.map(({ slug, title, insight, screens }) => (
        <div key={slug} className="mt-10 first-of-type:mt-6">
          <h3 className="m-0 text-lg font-medium">
            <Link
              to={path(alternativesPath + slug + "/")}
              className="inline-flex items-center gap-2 text-[var(--b-text-primary)] hover:underline underline-offset-4"
            >
              {title}
              <IconArrowRight
                size={17}
                aria-hidden
                className="rtl:rotate-180"
              />
            </Link>
          </h3>
          <p className="mt-2 mb-5 leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
            <Highlights text={insight} />
          </p>
          <div className="grid gap-5 md:grid-cols-2">
            {screens.map(({ name, href, file, width, height, alt }) => {
              const src = "/store-preview/samples/" + file + ".webp";
              return (
                <figure key={file} className="m-0 min-w-0">
                  <a
                    href={src}
                    target="_blank"
                    rel="noreferrer"
                    className="block cursor-zoom-in rounded-xl"
                  >
                    <StoreScreenshot
                      hero={false}
                      src={src}
                      width={width}
                      height={height}
                      alt={alt}
                      className="aspect-[8/5] w-full rounded-xl bg-[var(--b-bg-raised)] object-contain"
                    />
                  </a>
                  <figcaption className="mt-2 text-sm text-[var(--b-text-secondary)]">
                    {href.startsWith("/") ? (
                      <Link
                        to={path(href)}
                        className="inline-flex items-center gap-1 hover:underline underline-offset-4"
                      >
                        {name}
                        <IconArrowRight
                          size={15}
                          aria-hidden
                          className="rtl:rotate-180"
                        />
                      </Link>
                    ) : (
                      <a
                        href={href}
                        className="inline-flex items-center gap-1 hover:underline underline-offset-4"
                      >
                        {name}
                        <IconArrowUpRight size={15} aria-hidden />
                      </a>
                    )}
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
const interfaceHeading = "What changes on screen";
