import large from "../../../scripts/store-evidence/psd-import/large.json";
import workflow from "../../../scripts/store-evidence/psd-import/workflow/summary.json";
import { photoTasks, TimingChart, TimingSection } from "./store-editor-timing";
import { PsdFidelity } from "./store-file-fidelity";
import { evidenceUrl } from "./store-photo-report-data";

const evidence = evidenceUrl.replace("/README.md", "/psd-import/");

export function StorePhotoshopBenchmark() {
  return (
    <>
      <PsdFidelity study />
      <TimingSection
        heading={article.heading}
        summary={article.summary}
        method={evidence + "README.md#a-larger-file"}
        more={
          <div className="max-w-[76ch] space-y-3 text-sm leading-relaxed text-[var(--b-text-secondary)]">
            <p>{article.setup}</p>
            <p>{article.exports}</p>
            <p>
              {article.workflow}{" "}
              <a
                className="underline! underline-offset-4"
                href={evidence + "workflow/README.md"}
              >
                {article.source}
              </a>
            </p>
          </div>
        }
      >
        <div id="psd-workflow" className="scroll-mt-36">
          <TimingChart names={["PhotoCraft", "Photoshop"]} rows={photoTasks} />
        </div>
        <p className="my-4 max-w-[76ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
          {article.refresh}{" "}
          <a
            className="underline! underline-offset-4"
            href={evidence + "refresh-adobe.tsv"}
          >
            {article.readings}
          </a>
        </p>
      </TimingSection>
    </>
  );
}

const article = {
  heading: "Performance", // i18n-ignore: English benchmark edition.
  summary: `We opened a **${(large.bytes / 2 ** 20).toFixed(0)} MiB PSD** with ${large.layers} layers, inverted one layer and saved a PNG. The complete edit includes all three steps. We waited for the canvas to redraw in PhotoCraft web. In Photoshop for Mac, we timed the commands without waiting for a redraw.`,
  refresh: `When we forced Photoshop to refresh the screen, its median inversion time rose from ${large.photoshop.invertMs} ms to 1.06 s. We haven’t timed Gaussian blur or saving a layered PSD.`,
  readings: "Redraw measurements",
  setup: `We used Photoshop 28.1.0 for Mac and the PhotoCraft 0.24.6 web build in Chromium on the same M4 Max. We took the median of ${large.measuredRuns} runs after a warm-up. The ${large.width} × ${large.height} mountain photo used full-size raster layers. The open timer stopped when Photoshop could read the active layer or when a sky pixel appeared in PhotoCraft.`,
  exports:
    "We undid the inversion before timing each export separately. Photoshop used PNG compression 6 and JPEG quality 10/12. PhotoCraft used Quick Export for PNG and JPEG quality 85/100. Different encoders, previews and automation affect the results.",
  workflow: `For the complete edit, we kept the inversion and timed the entire operation from opening the PSD through saving the PNG. In the resulting files, the largest channel difference was ${workflow.export.maxDelta}/255.`,
  source: "Complete edit results",
};
