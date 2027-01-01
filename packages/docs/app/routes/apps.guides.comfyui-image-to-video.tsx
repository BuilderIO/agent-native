// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import {
  IconCheck,
  IconCopy,
  IconDownload,
  IconPhoto,
} from "@tabler/icons-react";
import { useState } from "react";
import { useLoaderData } from "react-router";

import { useStorePath } from "../components/store-site/store-site-flag";
import {
  FurtherReading,
  TaskClip,
  TaskCode,
  TaskCustomization,
  TaskGet,
  TaskGuide,
  TaskHero,
  TaskStill,
} from "../components/store-site/task-guide";
import { comfyuiImageToVideoGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: comfyuiImageToVideoGuide.title + " | Agent-Native" },
  { name: "description", content: comfyuiImageToVideoGuide.description },
];

const media = "/store-preview/guides/comfyui-image-to-video";
const workflowHref = media + "/comfyui-wan22-image-to-video.json";
const sampleImageHref = media + "/lighthouse-still.png";
const hfRepo =
  "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files";
const diffusionUrl =
  hfRepo + "/diffusion_models/wan2.2_ti2v_5B_fp16.safetensors";
const clipFp8Url =
  hfRepo + "/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors";
const clipFp16Url = hfRepo + "/text_encoders/umt5_xxl_fp16.safetensors";
const vaeUrl = hfRepo + "/vae/wan2.2_vae.safetensors";

export const motionPrompt =
  "Ocean waves roll steadily toward the dark basalt cliffs as white surf surges and foams around the rocks. High sunset clouds drift gently toward the right. Smooth, slow camera push-in toward the lighthouse.";

function CopyPromptCard({
  label,
  text,
  copyLabel,
}: {
  label: string;
  text: string;
  copyLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="min-w-0 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-surface)] px-4 py-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-[var(--b-text-secondary)]">
          {label}
        </span>
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] px-2.5 py-1 text-xs font-medium text-[var(--b-text-primary)] hover:bg-[var(--b-bg-surface)] focus-visible:outline-2"
          aria-label={copied ? "Copied" : copyLabel}
          onClick={() => {
            void copy();
          }}
        >
          {copied ? (
            <IconCheck size={14} aria-hidden />
          ) : (
            <IconCopy size={14} aria-hidden />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="m-0 font-mono text-[13px] leading-relaxed text-[var(--b-text-primary)]">
        {text}
      </p>
    </div>
  );
}

export default function ComfyuiImageToVideoPage() {
  const storePath = useStorePath();
  if (!useLoaderData()) return <h1>404</h1>;

  return (
    <TaskGuide>
      <TaskHero app="comfyui" title={comfyuiImageToVideoGuide.title}>
        <p>
          Turn a still image into a 5-second video locally in{" "}
          <a
            href={storePath("/apps/store/comfyui/")}
            target="_blank"
            rel="noopener noreferrer"
          >
            ComfyUI
          </a>
          . Drop in our ready-to-run workflow, download the models in one click,
          describe the motion and hit Run.
        </p>
        <TaskGet app="comfyui" />
      </TaskHero>

      <section
        aria-label="Original still and generated video"
        className="border-t border-[var(--b-border-subtle)] py-7 md:py-9"
      >
        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-8">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--b-text-secondary)]">
              Starting image
            </p>
            <TaskStill
              src={media + "/comfyui-i2v-lighthouse-still.webp"}
              width={1280}
              height={704}
              alt="Original still image of a coastal stone lighthouse on dark wet basalt cliffs at sunset before animation"
              caption="The still image loaded into ComfyUI before animation."
            />
          </div>
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--b-text-secondary)]">
              Generated video (5 s, silent)
            </p>
            <TaskClip
              title="Generated lighthouse video from ComfyUI"
              src={media + "/comfyui-i2v-lighthouse"}
              width={1280}
              height={704}
              caption="Ocean waves and white surf surge around the rocks with a gentle camera push-in (small rock edges drift slightly in the foam)."
            />
          </div>
        </div>
      </section>

      <section
        id="workflow"
        aria-labelledby="workflow-heading"
        className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10 lg:gap-14 md:py-9"
      >
        <div className="grid min-w-0 gap-4">
          <h2
            id="workflow-heading"
            className="text-2xl font-semibold leading-tight tracking-tight"
          >
            1. Open the workflow and download the models
          </h2>
          <p>
            Download our workflow file, then drag the <code>.json</code> file
            onto Comfy Desktop. To start with the same lighthouse photo,
            download the sample still too:
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={workflowHref}
              download="comfyui-wan22-image-to-video.json"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[var(--b-text-primary)] px-4 py-2.5 text-sm font-medium text-[var(--b-bg-page)] no-underline! transition-opacity hover:opacity-90"
            >
              <IconDownload size={16} aria-hidden />
              Download workflow (.json)
            </a>
            <a
              href={sampleImageHref}
              download="lighthouse-still.png"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] px-4 py-2.5 text-sm font-medium text-[var(--b-text-primary)] no-underline! transition-colors hover:bg-[var(--b-bg-surface)]"
            >
              <IconPhoto size={16} aria-hidden />
              Download sample still (.png)
            </a>
          </div>
          <p>
            ComfyUI shows a missing-models warning because the Wan 2.2 5B files
            aren’t on your computer yet. Click <strong>View details</strong> and
            then <strong>Download all (16.9 GB)</strong>. Comfy Desktop saves
            each file into the right model folder automatically and clears the
            warnings once they finish. Without an NVIDIA GPU, check{" "}
            <a href="#hardware">What hardware do you need?</a> first.
          </p>
          <details className="min-w-0 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-surface)] px-4 py-3 text-sm">
            <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
              Using ComfyUI in a browser or downloading manually?
            </summary>
            <div className="mt-3 space-y-3">
              <p className="m-0">
                In self-hosted browser ComfyUI, <strong>Download all</strong>{" "}
                saves files through your browser into your{" "}
                <code>Downloads</code> folder. Move these three files from{" "}
                <a
                  href="https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Comfy-Org/Wan_2.2_ComfyUI_Repackaged
                </a>{" "}
                into the folders below, then press <kbd>R</kbd> in ComfyUI to
                refresh:
              </p>
              <ul className="list-disc space-y-1.5 pl-5 [overflow-wrap:anywhere]">
                <li>
                  <a
                    href={diffusionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <code>wan2.2_ti2v_5B_fp16.safetensors</code>
                  </a>{" "}
                  (9.31 GiB) into <code>ComfyUI/models/diffusion_models/</code>
                </li>
                <li>
                  <a
                    href={clipFp8Url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <code>umt5_xxl_fp8_e4m3fn_scaled.safetensors</code>
                  </a>{" "}
                  (6.27 GiB) into <code>ComfyUI/models/text_encoders/</code>
                </li>
                <li>
                  <a href={vaeUrl} target="_blank" rel="noopener noreferrer">
                    <code>wan2.2_vae.safetensors</code>
                  </a>{" "}
                  (1.31 GiB) into <code>ComfyUI/models/vae/</code>
                </li>
              </ul>
              <div className="min-w-0 [&_pre]:overflow-x-auto [&_pre]:whitespace-pre! md:[&_pre]:text-[12px]!">
                <TaskCode
                  name="comfyuiModelFolders"
                  label="ComfyUI/models/"
                  framed
                />
              </div>
            </div>
          </details>
        </div>
        <div className="min-w-0">
          <TaskStill
            src={media + "/comfyui-i2v-missing-models.webp"}
            width={1600}
            height={840}
            alt="Comfy Desktop showing the workflow loaded with Load Image active and the Missing Models side panel listing Download all (16.9 GB) for all three Wan 2.2 5B files"
            caption="Dropping the workflow JSON onto Comfy Desktop lists all three models with a single Download all button."
          />
        </div>
      </section>

      <section
        id="animate"
        aria-labelledby="animate-heading"
        className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10 lg:gap-14 md:py-9"
      >
        <div className="grid min-w-0 gap-4">
          <h2
            id="animate-heading"
            className="text-2xl font-semibold leading-tight tracking-tight"
          >
            2. Pick your still, describe the motion and click Run
          </h2>
          <ul className="list-disc space-y-2.5 pl-5">
            <li>
              <strong>Choose your image:</strong> Click{" "}
              <strong>Load Image</strong> and pick your still (or use our sample{" "}
              <code>lighthouse-still.png</code>).
            </li>
            <li>
              <strong>Set shape and length:</strong> In{" "}
              <code>Wan22ImageToVideoLatent</code>, keep <code>1280 × 704</code>{" "}
              (<code>20:11</code>, near <code>16:9</code>) for landscape, flip
              to <code>704 × 1280</code> for vertical, or use{" "}
              <code>768 × 448</code> to render faster. Set <code>length</code>{" "}
              to <code>49</code> (~2 s), <code>73</code> (~3 s) or{" "}
              <code>121</code> (5 s).
            </li>
            <li>
              <strong>Write a motion-first prompt:</strong> ComfyUI already sees
              your subject from the photo. Edit the green{" "}
              <strong>Positive Prompt</strong> box to describe what moves and
              one simple camera direction. The negative prompt is already filled
              in.
            </li>
            <li>
              <strong>Click Run and grab your MP4:</strong> Click{" "}
              <strong>Run</strong> in the top toolbar (or press{" "}
              <kbd>Ctrl+Enter</kbd> / <kbd>Cmd+Enter</kbd>). When it finishes,
              preview or save the silent clip right from{" "}
              <strong>Save Video</strong>, or open it from{" "}
              <code>ComfyUI/output/video/</code> (files prefixed{" "}
              <code>wan22-i2v_</code>). Want another take? Change the{" "}
              <code>seed</code> in <code>KSampler</code>.
            </li>
          </ul>
          <CopyPromptCard
            label="Motion prompt example"
            text={motionPrompt}
            copyLabel="Copy motion prompt"
          />
        </div>
        <div className="min-w-0">
          <TaskClip
            title="Choosing a still, checking size and clicking Run in Comfy Desktop"
            src={media + "/comfyui-i2v-ui-setup"}
            width={1280}
            height={720}
            caption="Load your image, type the motion prompt and click Run in Comfy Desktop. The finished 5-second clip appears in Save Video."
          />
        </div>
      </section>

      <section
        id="hardware"
        aria-labelledby="hardware-heading"
        className="border-t border-[var(--b-border-subtle)] py-7 md:py-9"
      >
        <div className="max-w-[78ch] space-y-3">
          <h2
            id="hardware-heading"
            className="text-2xl font-semibold leading-tight tracking-tight"
          >
            What hardware do you need?
          </h2>
          <p>
            Plan for about <strong>17 GB</strong> of free disk space for the
            three model files.{" "}
            <a
              href="https://docs.comfy.org/tutorials/video/wan/wan2_2"
              target="_blank"
              rel="noopener noreferrer"
            >
              ComfyUI’s Wan 2.2 guide
            </a>{" "}
            says an <strong>8 GB VRAM</strong> NVIDIA GPU with native offloading
            should be enough for the 5B model. We timed it on a 40 GB NVIDIA GPU
            and didn’t render on a Mac or an 8 GB card.
          </p>
          <p>
            Don’t have a strong local GPU? Run Wan 2.2 5B on{" "}
            <a
              href="https://cloud.comfy.org/?template=video_wan2_2_5B_ti2v"
              target="_blank"
              rel="noopener noreferrer"
            >
              Comfy Cloud
            </a>{" "}
            with the models preinstalled: open our workflow file there, or click{" "}
            <code>Load Image</code> and press <kbd>Ctrl+B</kbd> if you start
            from the built-in template (paid cloud usage; see{" "}
            <a
              href="https://www.comfy.org/cloud/pricing"
              target="_blank"
              rel="noopener noreferrer"
            >
              Comfy Cloud pricing
            </a>
            ).
          </p>
        </div>
      </section>

      <section
        id="troubleshooting"
        aria-labelledby="troubleshooting-heading"
        className="border-t border-[var(--b-border-subtle)] py-8"
      >
        <h2
          id="troubleshooting-heading"
          className="mb-5 text-2xl font-semibold leading-tight tracking-tight"
        >
          Troubleshooting
        </h2>
        <div className="grid items-start gap-6 md:grid-cols-3 md:gap-8">
          <p className="m-0">
            <strong>Model not found?</strong> In browser ComfyUI, confirm the
            three files sit in <code>models/diffusion_models/</code> (not{" "}
            <code>checkpoints/</code>), <code>models/text_encoders/</code> and{" "}
            <code>models/vae/</code>, then press <kbd>R</kbd> to refresh.
          </p>
          <p className="m-0">
            <strong>Out of memory or very slow?</strong> Lower{" "}
            <code>width × height</code> in <code>Wan22ImageToVideoLatent</code>{" "}
            to <code>768 × 448</code> and shorten <code>length</code> to{" "}
            <code>49</code> (~2 s) or <code>73</code> (~3 s) frames.
          </p>
          <p className="m-0">
            <strong>Subject edges got cropped?</strong> <code>1280 × 704</code>{" "}
            is <code>20:11</code> (slightly wider than <code>16:9</code>), and{" "}
            <code>Wan22ImageToVideoLatent</code> center-crops mismatched stills.
            Set width and height in multiples of 32 to match your photo.
          </p>
        </div>
        <details className="mt-5 max-w-3xl rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-surface)] px-4 py-3 text-sm">
          <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
            Seeing a Float8_e4m3fn error on an Apple Silicon Mac?
          </summary>
          <p className="mb-0 mt-2.5">
            Try the default workflow first. If <code>Load CLIP</code> hits an
            FP8 error on Apple MPS, change its <code>device</code> dropdown to{" "}
            <code>cpu</code> (no extra download required). If you prefer FP16
            throughout, download{" "}
            <a href={clipFp16Url} target="_blank" rel="noopener noreferrer">
              <code>umt5_xxl_fp16.safetensors</code>
            </a>{" "}
            (10.59 GiB) into <code>models/text_encoders/</code> and select it in{" "}
            <code>Load CLIP</code>’s <code>clip_name</code> dropdown.
          </p>
        </details>
      </section>

      <TaskCustomization
        title="3. Customize ComfyUI"
        src="/store-preview/mods/comfyui-trace-inputs.webp"
        alt="ComfyUI showing the Trace inputs mod highlighting every upstream node feeding a selected output"
        width={1280}
        height={800}
        caption="Trace inputs highlights every upstream node feeding a result so complex video workflows stay easy to inspect."
        app="ComfyUI"
        id="comfyui"
        mods={["comfyui-trace-inputs", "comfyui-compare-workflows"]}
        prompt="Show the calculated clip length in seconds next to Wan22ImageToVideoLatent’s frame count and Create Video’s FPS."
      />

      <section className="max-w-3xl space-y-4 border-t border-[var(--b-border-subtle)] py-8">
        <details className="space-y-3 text-sm text-[var(--b-text-secondary)]">
          <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
            How we tested
          </summary>
          <p>
            On December 29, 2026, we rendered the lighthouse clip in ComfyUI
            0.50.0 on Ubuntu 24.04 with an NVIDIA A100-SXM4-40GB using the 12
            stock <code>comfy-core</code> nodes and Apache 2.0 Wan 2.2 TI2V 5B
            weights (<code>1280 × 704</code>, 121 frames at 24 fps, 20 steps,
            CFG 5.0, shift 8.0, <code>uni_pc</code> / <code>simple</code>, seed{" "}
            <code>771204</code>). Warm-cache generation took 2 min 8 s (28.8 GiB
            observed peak on the 40 GB GPU); a clean cold start after wiping{" "}
            <code>user/</code>, <code>temp/</code> and <code>output/</code> took
            3 min 48 s (29.0 GiB observed peak); a cold <code>768 × 448</code>,
            73-frame run took 2 min 5 s (22.1 GiB observed peak). For web
            playback, we remuxed the silent H.264 <code>yuv420p</code> output
            with <code>ffmpeg -c copy -an -movflags +faststart</code> without
            re-encoding. After the A100 render, we trimmed the unused lantern
            beam sweep phrase from the positive prompt and replaced the
            lighthouse-specific negative prompt (which excluded people, cartoons
            and text) with a general one in the downloadable workflow JSON so it
            works cleanly with readers’ own subjects; we did not re-render on
            GPU after that text edit.
          </p>
          <p>
            To verify the clean-start download experience, we installed Comfy
            Desktop 1.4.0 (ComfyUI 0.50.0, frontend 1.62.3) on an Apple M4 Mac,
            loaded <code>comfyui-wan22-image-to-video.json</code>, clicked{" "}
            <strong>Download</strong> on <code>wan2.2_vae.safetensors</code>{" "}
            (1.31 GB), and confirmed it saved directly into{" "}
            <code>~/ComfyUI-Shared/models/vae/wan2.2_vae.safetensors</code> and
            cleared <code>Load VAE</code> immediately without a manual refresh.
            Browser ComfyUI download behavior (standard browser download via{" "}
            <code>openUrlInNewTab</code>) and Apple Silicon MPS FP8 support (
            <code>comfy/model_management.py</code>) were verified from ComfyUI
            0.50.0’s code and live browser UI; we did not run a video render on
            Mac hardware or on an 8 GB GPU.
          </p>
        </details>
      </section>

      <FurtherReading
        links={[
          [
            "ComfyUI Wan 2.2 video tutorial",
            "https://docs.comfy.org/tutorials/video/wan/wan2_2",
          ],
          [
            "Wan 2.2 TI2V 5B weights on Hugging Face (Apache 2.0)",
            "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged",
          ],
          ["ComfyUI review", "/apps/reviews/comfyui/"],
        ]}
      />
    </TaskGuide>
  );
}
