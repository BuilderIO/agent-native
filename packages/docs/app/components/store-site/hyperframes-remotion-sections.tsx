// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { ClipFigure } from "./guides/studies";
import { ImageRow } from "./store-image-row";

const media = "/store-preview/guides/hyperframes-vs-remotion";

const sectionDivider =
  "grid min-w-0 scroll-mt-32 gap-8 border-t border-[var(--b-border-subtle)] pt-10 md:gap-10 md:pt-12";
const heading = "m-0 text-2xl font-medium tracking-tight";
const subheading = "m-0 text-xl font-medium tracking-tight leading-snug";
const body =
  "m-0 max-w-[68ch] leading-relaxed text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4";
const beside =
  "grid min-w-0 scroll-mt-32 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-x-12";
const column = "grid min-w-0 content-start gap-3.5";

export function HyperFramesRemotionEditing() {
  return (
    <section id="editing-comparison" className={sectionDivider}>
      <div className="grid max-w-[68ch] gap-3">
        <h2 className={heading}>Editing comparison</h2>
        <p className={body}>
          Building a scene once is quick in either tool. The workflow gap shows
          up when you hold a beat after review or cut a vertical version for
          mobile feeds.
        </p>
      </div>

      <div
        className={beside + " border-t border-[var(--b-border-subtle)] pt-8"}
      >
        <div className={column}>
          <h3 className={subheading}>Shifting timing after review</h3>
          <p className={body}>
            <strong>
              Relative timeline labels keep late pacing changes calm in
              HyperFrames.
            </strong>{" "}
            Moving one GSAP label back a second shifts the downstream beat
            automatically, and Studio lets you scrub or nudge tracks visually on
            the timeline.
          </p>
          <p className={body}>
            In Remotion, every motion reads the frame counter. Hardcoded frame
            math ripples when a beat moves, so smooth pacing edits depend on
            grouping clips in <code>&lt;Series&gt;</code> or wiring timing props
            upfront.
          </p>
        </div>
        <div className="grid min-w-0 gap-4">
          <ImageRow
            beside
            images={[
              {
                label: "Original 7 s pacing (at 2.6 s)",
                src: `${media}/solstice-timing-before.webp`,
                alt: "Solstice Studio 2.0 product scene at 2.6 seconds in the 7-second cut with spec cards already visible",
                width: 1280,
                height: 720,
              },
              {
                label: "Extended 8 s pacing (at 2.6 s)",
                src: `${media}/solstice-timing-after.webp`,
                alt: "Solstice Studio 2.0 product scene at 2.6 seconds in the 8-second cut holding the waveform longer before spec cards appear",
                width: 1280,
                height: 720,
              },
            ]}
          />
        </div>
      </div>

      <div
        className={beside + " border-t border-[var(--b-border-subtle)] pt-8"}
      >
        <div className={column}>
          <h3 className={subheading}>Reformatting 16:9 to 9:16 vertical</h3>
          <p className={body}>
            <strong>
              Remotion keeps multi-aspect cuts cleaner inside one project entry.
            </strong>{" "}
            Registering a second composition in <code>Root.tsx</code> lets one
            React component adapt to <code>useVideoConfig()</code> so widescreen
            and mobile cuts stay side by side in Studio and CI.
          </p>
          <p className={body}>
            HyperFrames handles the layout cleanly in pure CSS with an aspect
            media query. Its CLI scales only within one aspect ratio, and
            rendering a second vertical HTML file cleanly past the linter puts
            it in a subfolder or separate directory.
          </p>
        </div>
        <div className="grid min-w-0 gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid min-w-0 gap-2">
              <p className="m-0 text-xs font-medium text-[var(--b-text-secondary)]">
                HyperFrames · 9:16 vertical
              </p>
              <ClipFigure
                clip={{
                  src: `${media}/hf-solstice-vertical.mp4`,
                  poster: `${media}/hf-solstice-vertical.webp`,
                  width: 720,
                  height: 1280,
                  alt: "Solstice Studio 2.0 product animation reformatted to 9:16 vertical in HyperFrames with stacked editorial spec cards",
                }}
              />
            </div>
            <div className="grid min-w-0 gap-2">
              <p className="m-0 text-xs font-medium text-[var(--b-text-secondary)]">
                Remotion · 9:16 vertical
              </p>
              <ClipFigure
                clip={{
                  src: `${media}/remotion-solstice-vertical.mp4`,
                  poster: `${media}/remotion-solstice-vertical.webp`,
                  width: 720,
                  height: 1280,
                  alt: "Solstice Studio 2.0 product animation reformatted to 9:16 vertical in Remotion from the shared React component",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
