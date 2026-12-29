// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  ExcalidrawDarkComparison,
  ExcalidrawPickerEvidence,
} from "../components/store-site/excalidraw-dark-comparison";
import { StoreActions } from "../components/store-site/store-open";
import { useStorePath } from "../components/store-site/store-site-flag";
import {
  FurtherReading,
  TaskCustomization,
  TaskGuide,
  TaskHero,
  TaskStep,
} from "../components/store-site/task-guide";
import { excalidrawDarkModeGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: excalidrawDarkModeGuide.title + " | Agent-Native" },
  { name: "description", content: excalidrawDarkModeGuide.description },
];

const media = "/store-preview/guides/excalidraw-dark-mode";

export default function ExcalidrawDarkModeGuide() {
  const storePath = useStorePath();
  if (!useLoaderData()) return <h1>404</h1>;

  return (
    <TaskGuide>
      <TaskHero app="excalidraw" title={excalidrawDarkModeGuide.title}>
        <p>
          Press <kbd>Shift+Alt+D</kbd> (<kbd>Option+Shift+D</kbd> on Mac) to
          switch Excalidraw to dark mode.{" "}
          <strong>
            Current{" "}
            <a
              href="https://excalidraw.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              excalidraw.com
            </a>{" "}
            already keeps pasted PNG and JPEG screenshots and photos at their
            original colors
          </strong>
          , so they no longer invert.
        </p>
        <p>
          What still surprises people is the dark-gray <code>#121212</code>{" "}
          canvas, shifted vector fills, and a color picker that displays the
          hidden light-mode hex instead of what appears on screen. If you use
          Agent-Native’s pinned Store build (<code>0.18.1</code>),{" "}
          <a href={storePath("/apps/mods/excalidraw-dark/")}>Fixed Dark Mode</a>{" "}
          gives you a true <code>#000000</code> canvas, recovers crisp whites,
          blacks, and photo contrast on <code>0.18.1</code> (though saturated
          blues inside pasted screenshots can dull slightly), and makes the
          picker match the displayed color, with very saturated fills still
          shifting at the gamut edge.
        </p>
      </TaskHero>

      <ExcalidrawDarkComparison />

      <TaskStep
        title="1. Use built-in dark mode and control PNG exports"
        src={`${media}/export-dialog.webp`}
        width={1280}
        height={800}
        alt="Excalidraw Export image dialog with Background turned on and Dark mode turned off, previewing unmodified light-mode colors on a white canvas"
        caption="Keep Background on and turn Dark mode off in Export image to save unmodified shapes with their original light-mode colors on a white canvas."
      >
        <p>
          In{" "}
          <a
            href="https://excalidraw.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            excalidraw.com
          </a>
          , press <kbd>Shift+Alt+D</kbd> (<kbd>Option+Shift+D</kbd> on Mac) or
          open the top-left menu and choose <strong>Dark</strong>,{" "}
          <strong>Light</strong>, or <strong>System</strong>.
        </p>
        <p>
          <strong>When built-in dark mode is enough:</strong> current{" "}
          <code>excalidraw.com</code> renders pasted PNG and JPEG images without
          CSS inversion, so raster UI screenshots and photos stay
          pixel-identical to light mode. If you do not mind a{" "}
          <code>#121212</code> dark-gray canvas or shifted vector fills while
          sketching, you do not need a mod.
        </p>
        <p>
          <strong>Control exported colors:</strong> press{" "}
          <kbd>Ctrl+Shift+E</kbd> (<kbd>Command+Shift+E</kbd> on Mac) to open{" "}
          <strong>Export image</strong>. For diagrams whose shapes were colored
          in light mode and left unmodified in dark mode, keep{" "}
          <strong>Background</strong> turned on and turn{" "}
          <strong>Dark mode</strong> off in the export dialog to save exact
          stored hex colors on a <code>#ffffff</code> white canvas. Leave{" "}
          <strong>Dark mode</strong> on only when you want the dark canvas (
          <code>#121212</code> on web, <code>#111111</code> on unpatched Store{" "}
          <code>0.18.1</code>) and dark-shifted vector fills baked into the PNG.
        </p>
      </TaskStep>

      <TaskStep
        title="2. Add true black and a matching hex picker with Fixed Dark Mode"
        src={`${media}/fixed-dark-demo`}
        poster={`${media}/fixed-dark-demo.webp`}
        width={1280}
        height={800}
        caption="Switching the pinned Store 0.18.1 build with Fixed Dark Mode from light to true-black dark mode, then typing 2563eb so canvas and hex code agree at #2b69c5. Retyping 2563eb in dark mode changes the shape’s saved color in the file and later light exports."
      >
        <p>
          Agent-Native’s pinned Store build runs Excalidraw <code>0.18.1</code>,
          which predates <code>excalidraw.com</code>’s newer dark-mode image
          handling. Without a mod, white PNG UI screenshots dim to{" "}
          <code>#ededed</code>, black badges lift to <code>#121212</code>, and
          dark shadows in JPEG photos wash out.
        </p>
        <p>
          Install{" "}
          <a href={storePath("/apps/mods/excalidraw-dark/")}>Fixed Dark Mode</a>{" "}
          (<code>excalidraw-dark</code>) to get a true <code>#000000</code>{" "}
          canvas, recover <code>#ffffff</code> whites, <code>#000000</code>{" "}
          blacks, and photo contrast on <code>0.18.1</code>, sync with
          Agent-Native Desktop’s theme, and make dark PNG exports true{" "}
          <code>#000000</code> black. Saturated blues inside pasted screenshots
          still dull slightly (our pasted Publish update button measured{" "}
          <code>#2562ec</code> in light mode and <code>#2763ee</code> on{" "}
          <code>excalidraw.com</code>, versus <code>#2b69c6</code> with the
          mod).
        </p>
        <StoreActions type="mod" id="excalidraw-dark" outline align="start" />
      </TaskStep>

      <section
        aria-labelledby="picker-heading"
        className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10 lg:gap-14 md:py-9"
      >
        <div className="grid min-w-0 gap-4">
          <h2
            id="picker-heading"
            className="text-2xl font-semibold leading-tight tracking-tight"
          >
            Picker hex vs rendered color vs light export
          </h2>
          <p className="m-0">
            <strong>
              Author and export in light mode when exact brand hexes matter for
              a handoff.
            </strong>{" "}
            Excalidraw stores a single color per shape and transforms it when
            dark mode is active, so dark-mode hexes never guarantee exact brand
            matching across both themes.
          </p>
          <p className="m-0">
            On current <code>excalidraw.com</code> and the unpatched Store
            build, clicking a <code>#2563eb</code> box shows <code>2563eb</code>{" "}
            in the <strong>Hex code</strong> field even though the dark canvas
            draws pale <code>#699eff</code>.
          </p>
          <p className="m-0">
            With <strong>Fixed Dark Mode</strong>, the hex field reads and
            accepts what the dark canvas actually displays. Selecting that same
            unmodified <code>#2563eb</code> box starts at <code>65a3ff</code>;
            retyping <code>2563eb</code> and leaving the field rewrites the
            shape’s saved color so both dark canvas and picker settle to{" "}
            <code>#2b69c5</code>, which also changes later light-mode views and
            light PNG exports. Very saturated hues clamp at the gamut edge:
            typing pure red <code>ff0000</code> settles to <code>#ac3f3f</code>{" "}
            after blur and saves <code>#ff9292</code> in the file, so a later
            light export shows <code>#ff9292</code> rather than{" "}
            <code>#ff0000</code>.
          </p>
        </div>
        <ExcalidrawPickerEvidence />
      </section>

      <section
        aria-labelledby="obsidian-heading"
        className="max-w-[78ch] space-y-3 border-t border-[var(--b-border-subtle)] py-7 md:py-9"
      >
        <h2
          id="obsidian-heading"
          className="text-2xl font-semibold leading-tight tracking-tight"
        >
          Using Excalidraw inside Obsidian?
        </h2>
        <p className="m-0">
          The{" "}
          <a
            href="https://github.com/zsviczian/obsidian-excalidraw-plugin"
            target="_blank"
            rel="noopener noreferrer"
          >
            Obsidian Excalidraw plugin
          </a>{" "}
          manages dark mode separately from standalone{" "}
          <code>excalidraw.com</code> and Agent-Native Excalidraw. If embedded
          images invert or drawings flip theme inside an Obsidian vault, check
          the plugin’s own settings first:{" "}
          <strong>Invert image(s) in dark mode</strong>,{" "}
          <strong>New drawing to match Obsidian theme</strong>,{" "}
          <strong>Existing drawings to match Obsidian theme</strong>, and{" "}
          <strong>Excalidraw to follow when Obsidian Theme changes</strong>.
        </p>
      </section>

      <TaskCustomization
        title="Customize Excalidraw further"
        src="/store-preview/mods/excalidraw-tidy-diagram"
        poster="/store-preview/mods/excalidraw-tidy-diagram-result.webp?v=d2fe513c73"
        width={1280}
        height={800}
        caption="Tidy diagram aligns spacing and straightens connectors across a diagram in one click."
        app="Excalidraw"
        id="excalidraw"
        mods={["excalidraw-dark", "excalidraw-tidy-diagram"]}
        prompt="Keep brand fills inside a locked frame fixed to their exact hex values when I switch Excalidraw to dark mode."
      />

      <section className="max-w-3xl space-y-4 border-t border-[var(--b-border-subtle)] py-7">
        <details className="space-y-3">
          <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
            How we tested
          </summary>
          <p>
            On December 29, 2026 in headless Chromium on Linux, we loaded the
            same 1280 × 800 Excalidraw board containing workflow cards, five
            brand vector swatches (<code>#f59e0b</code>, <code>#10b981</code>,{" "}
            <code>#ef4444</code>, <code>#2563eb</code>, <code>#ff0000</code>), a
            pasted light-mode UI card PNG, and the Pexels alpine lake JPEG photo
            into three builds: current <code>excalidraw.com</code>,
            Agent-Native’s pinned Store build (Excalidraw <code>0.18.1</code>,
            commit <code>a2ec2889ba</code> with Store base patches{" "}
            <code>001</code> through <code>007</code>), and that pinned Store
            build with{" "}
            <code>mods/excalidraw/excalidraw-dark/changes.patch</code> applied.
            Image guidance in this guide is scoped to pasted PNG and JPEG files;
            pasted SVG logos were not tested separately.
          </p>
          <p>
            We sampled rendered pixels in light and dark mode, tested typing{" "}
            <code>2563eb</code> and <code>ff0000</code> into the background Hex
            code field before and after blur, checked the saved light-mode color
            after switching back to light, and compared dark and light PNG
            exports. Current <code>excalidraw.com</code> applies dark-mode color
            filtering in JavaScript without a CSS canvas filter, producing 0.00
            mean channel difference on both the pasted UI card and photo.
            Unpatched Store <code>0.18.1</code> applies a CSS{" "}
            <code>invert(93%) hue-rotate(180deg)</code> canvas filter with a{" "}
            <code>saturate(1.25)</code> image counter-filter (17.09 mean channel
            difference on the UI card and 7.53 on the photo). Fixed Dark Mode
            replaces both with matching{" "}
            <code>invert(100%) hue-rotate(180deg)</code> rules, bringing the
            photo to 0.20 and the UI card to 1.05 while clipping saturated{" "}
            <code>#2563eb</code> to <code>#2b69c5</code> through the double{" "}
            <code>hue-rotate(180deg)</code> pass. Obsidian Excalidraw setting
            labels were verified in{" "}
            <code>zsviczian/obsidian-excalidraw-plugin</code> (
            <code>src/lang/locale/en.ts</code>).
          </p>
        </details>
      </section>

      <FurtherReading
        links={[
          [
            "Excalidraw review: Can it replace Miro?",
            "/apps/reviews/excalidraw/",
          ],
          [
            "How to edit a Mermaid flowchart in Excalidraw",
            "/apps/guides/mermaid-to-excalidraw/",
          ],
          [
            "Excalidraw open-source repository",
            "https://github.com/excalidraw/excalidraw",
          ],
        ]}
      />
    </TaskGuide>
  );
}
