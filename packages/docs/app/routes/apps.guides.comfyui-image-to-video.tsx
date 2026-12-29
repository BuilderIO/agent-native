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
  TaskStep,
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

export const positivePrompt =
  "Ocean waves roll steadily toward the dark basalt cliffs as white surf surges and foams around the rocks. The warm amber lantern beam sweeps slowly across the twilight sky while high sunset clouds drift gently toward the right. Smooth, slow camera push-in toward the lighthouse.";

export const negativePrompt =
  "static, frozen water, blurry, flickering, overexposed, distorted architecture, text, watermark, subtitle, human, person, cartoon";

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
          Turn any still image into a 5-second silent H.264 MP4 locally in{" "}
          <a
            href={storePath("/apps/store/comfyui/")}
            target="_blank"
            rel="noopener noreferrer"
          >
            ComfyUI
          </a>{" "}
          with 12 stock nodes and Apache 2.0 Wan 2.2 TI2V 5B weights. Plan for
          about <strong>17 GiB</strong> of model downloads; ComfyUI’s Wan 2.2
          docs expect the 5B model to fit on <strong>8 GB VRAM</strong> GPUs
          with native offloading (untested by us).
        </p>
        <p>
          Already have ComfyUI installed? Grab the tested workflow JSON and
          starting image below, then drop the three model files into their
          folders. Need ComfyUI first?
        </p>
        <TaskGet app="comfyui" />
      </TaskHero>

      <section
        aria-label="Original still and generated silent MP4"
        className="border-t border-[var(--b-border-subtle)] py-7 md:py-9"
      >
        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-8">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--b-text-secondary)]">
              Starting still (1280 × 704 PNG)
            </p>
            <TaskStill
              src={media + "/comfyui-i2v-lighthouse-still.webp"}
              width={1280}
              height={704}
              alt="Original 1280 by 704 still image of a coastal stone lighthouse on dark wet basalt cliffs at sunset before animation"
              caption="Original 1280 × 704 (20:11, near 16:9) still image loaded into Load Image with metadata stripped."
            />
          </div>
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--b-text-secondary)]">
              Generated output (5.04 s silent MP4, 24 fps)
            </p>
            <TaskClip
              title="Wan 2.2 TI2V 5B generated silent MP4"
              src={media + "/comfyui-i2v-lighthouse"}
              width={1280}
              height={704}
              caption="121 frames at 24 fps from Save Video (H.264, yuv420p, silent, remuxed with faststart for web playback). Ocean waves and surf surge around the rocks with a gentle push-in; the lantern beam does not visibly sweep and small rock edges drift slightly in the foam."
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-surface)] px-5 py-4">
          <div className="min-w-0 space-y-1">
            <p className="m-0 font-medium text-[var(--b-text-primary)]">
              Download the tested workflow and matching starting image
            </p>
            <p className="m-0 text-sm text-[var(--b-text-secondary)]">
              Wan 2.2 TI2V 5B (Apache 2.0) · 12 stock <code>comfy-core</code>{" "}
              nodes · verified on ComfyUI 0.50.0 (December 29, 2026) · 2 min 8 s
              warm / 3 min 48 s cold start on NVIDIA A100 40 GB
            </p>
          </div>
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
              Download starting image (.png)
            </a>
          </div>
        </div>
      </section>

      <section
        id="models"
        aria-labelledby="models-heading"
        className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10 lg:gap-14 md:py-9"
      >
        <div className="grid min-w-0 gap-4">
          <h2
            id="models-heading"
            className="text-2xl font-semibold leading-tight tracking-tight"
          >
            1. Download the three model files into their exact folders
          </h2>
          <p>
            Click each filename below to download the Apache 2.0 files directly
            from{" "}
            <a
              href="https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged"
              target="_blank"
              rel="noopener noreferrer"
            >
              Comfy-Org/Wan_2.2_ComfyUI_Repackaged
            </a>{" "}
            (16.90 GiB total):
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Diffusion model (9.31 GiB):</strong>{" "}
              <a href={diffusionUrl} target="_blank" rel="noopener noreferrer">
                <code>wan2.2_ti2v_5B_fp16.safetensors</code>
              </a>{" "}
              into <code>ComfyUI/models/diffusion_models/</code>
            </li>
            <li>
              <strong>Text encoder (6.27 GiB):</strong>{" "}
              <a href={clipFp8Url} target="_blank" rel="noopener noreferrer">
                <code>umt5_xxl_fp8_e4m3fn_scaled.safetensors</code>
              </a>{" "}
              into <code>ComfyUI/models/text_encoders/</code>
            </li>
            <li>
              <strong>VAE (1.31 GiB):</strong>{" "}
              <a href={vaeUrl} target="_blank" rel="noopener noreferrer">
                <code>wan2.2_vae.safetensors</code>
              </a>{" "}
              into <code>ComfyUI/models/vae/</code>
            </li>
          </ul>
          <p>
            If ComfyUI is already open, press <kbd>R</kbd> in the browser canvas
            so the loader dropdowns pick up the new files.
          </p>
        </div>
        <div className="min-w-0 [&_pre]:overflow-x-auto [&_pre]:whitespace-pre! md:[&_pre]:text-[13px]!">
          <TaskCode name="comfyuiModelFolders" label="ComfyUI/models/" framed />
        </div>
      </section>

      <TaskStep
        title="2. Load the workflow JSON and match your image’s aspect ratio"
        src={media + "/comfyui-i2v-workflow.webp"}
        width={1600}
        height={1000}
        alt="ComfyUI 0.50.0 canvas showing all 12 stock nodes of the Wan 2.2 TI2V 5B image-to-video workflow organized in four labeled groups from model loaders and Load Image to KSampler, Create Video and Save Video"
        caption="All 12 stock comfy-core nodes loaded cleanly in ComfyUI 0.50.0 with Load Image enabled and zero custom nodes."
      >
        <p>
          Drag{" "}
          <a href={workflowHref} download="comfyui-wan22-image-to-video.json">
            <code>comfyui-wan22-image-to-video.json</code>
          </a>{" "}
          onto your ComfyUI canvas (or open it via{" "}
          <strong>Workflow → Open</strong>). Every node ships with stock ComfyUI
          0.50.0, so you should see zero missing-node dialogs.
        </p>
        <p>
          Click <strong>choose file to upload</strong> on{" "}
          <strong>Load Image</strong> and pick your still (or select our{" "}
          <a href={sampleImageHref} download="lighthouse-still.png">
            <code>lighthouse-still.png</code>
          </a>{" "}
          to reproduce our first run). Unlike ComfyUI’s built-in text-to-video
          template, where <code>Load Image</code> starts bypassed until you
          select it and press <kbd>Ctrl+B</kbd>, this downloadable workflow
          leaves <code>Load Image</code> active from the start.
        </p>
        <p>
          <strong>Match the aspect ratio before running:</strong>{" "}
          <code>Wan22ImageToVideoLatent</code> scales and center-crops your
          still to its <code>width</code> and <code>height</code> (both must be
          multiples of <code>32</code>). The default <code>1280 × 704</code> is{" "}
          <code>20:11</code> (near <code>16:9</code>, so an exact{" "}
          <code>16:9</code> photo takes a slight vertical crop). Swap to{" "}
          <code>704 × 1280</code> for vertical clips, or drop to{" "}
          <code>768 × 448</code> when iterating faster or fitting tighter VRAM.
        </p>
      </TaskStep>

      <section
        id="prompting"
        aria-labelledby="prompting-heading"
        className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10 lg:gap-14 md:py-9"
      >
        <div className="grid min-w-0 gap-4">
          <h2
            id="prompting-heading"
            className="text-2xl font-semibold leading-tight tracking-tight"
          >
            3. Write a motion-first prompt, click Run and retrieve the MP4
          </h2>
          <p>
            The model already sees your subject, colors and framing from the
            starting image. Spend your positive prompt on{" "}
            <strong>what moves and how the camera travels</strong> rather than
            re-describing static objects. Keep the camera move to one clear
            direction so the scene stays steady.
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Length and FPS:</strong> Set <code>length</code> on{" "}
              <code>Wan22ImageToVideoLatent</code> to a <code>4n + 1</code>{" "}
              frame count: <code>49</code> frames (~2.0 s), <code>73</code>{" "}
              frames (~3.0 s) or <code>121</code> frames (5.04 s) at{" "}
              <code>24</code> fps in <code>Create Video</code>.
            </li>
            <li>
              <strong>Tested sampler defaults:</strong> Keep{" "}
              <code>ModelSamplingSD3</code> at <code>shift = 8.0</code> and{" "}
              <code>KSampler</code> at <code>20</code> steps,{" "}
              <code>CFG = 5.0</code>, <code>uni_pc</code>, <code>simple</code>{" "}
              and <code>denoise = 1.0</code>.
            </li>
            <li>
              <strong>Click Run and open your MP4:</strong> Click{" "}
              <strong>Run</strong> in ComfyUI’s top-right toolbar (or press{" "}
              <kbd>Ctrl+Enter</kbd> / <kbd>Cmd+Enter</kbd>). When sampling and
              VAE decode finish, preview or download the silent H.264{" "}
              <code>yuv420p</code> clip right from the{" "}
              <strong>Save Video</strong> node, or open the saved file on disk
              under <code>ComfyUI/output/video/</code> (files prefixed{" "}
              <code>wan22-i2v_</code>).
            </li>
          </ul>
        </div>
        <div className="grid min-w-0 gap-4">
          <CopyPromptCard
            label="Positive prompt (motion first)"
            text={positivePrompt}
            copyLabel="Copy positive prompt"
          />
          <CopyPromptCard
            label="Negative prompt"
            text={negativePrompt}
            copyLabel="Copy negative prompt"
          />
          <p className="m-0 text-sm text-[var(--b-text-secondary)]">
            Paste each prompt directly into its matching{" "}
            <code>CLIP Text Encode</code> box. In our test clip, the water
            motion and slow camera push-in came through clearly while the subtle
            lantern beam sweep did not.
          </p>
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
            Hardware timings and Mac precision notes
          </h2>
          <p>
            The table below separates our firsthand timed runs on a Linux NVIDIA
            A100 from upstream guidance and untested Mac notes. Peak memory
            observed on a 40 GB A100 reflects ComfyUI staging weights into
            available VRAM, not the minimum VRAM required to run the model.
          </p>
        </div>

        <div className="mt-5 overflow-x-auto rounded-xl border border-[var(--b-border-subtle)]">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] bg-[var(--b-bg-surface)] text-xs uppercase tracking-wide text-[var(--b-text-secondary)]">
                <th className="px-4 py-3 font-medium">Hardware / mode</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Output</th>
                <th className="px-4 py-3 font-medium">Measured time</th>
                <th className="px-4 py-3 font-medium">
                  Observed peak VRAM / notes
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--b-border-subtle)]">
              <tr>
                <td className="px-4 py-3 font-medium">
                  NVIDIA A100-SXM4-40GB (warm cache)
                </td>
                <td className="px-4 py-3">Measured firsthand</td>
                <td className="px-4 py-3">1280 × 704 · 121 fr (5.04 s)</td>
                <td className="px-4 py-3">
                  <strong>2 min 8 s</strong> warm (128.1 s)
                </td>
                <td className="px-4 py-3">
                  28.8 GiB observed peak on 40 GB GPU (not minimum VRAM)
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium">
                  NVIDIA A100-SXM4-40GB (clean cold start)
                </td>
                <td className="px-4 py-3">Measured firsthand</td>
                <td className="px-4 py-3">1280 × 704 · 121 fr (5.04 s)</td>
                <td className="px-4 py-3">
                  <strong>3 min 48 s</strong> cold (227.6 s)
                </td>
                <td className="px-4 py-3">
                  29.0 GiB observed peak on 40 GB GPU · loads 16.90 GiB from
                  disk
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium">
                  NVIDIA A100-SXM4-40GB (smaller size, cold)
                </td>
                <td className="px-4 py-3">Measured firsthand</td>
                <td className="px-4 py-3">768 × 448 · 73 fr (3.04 s)</td>
                <td className="px-4 py-3">
                  <strong>2 min 5 s</strong> cold (125.2 s)
                </td>
                <td className="px-4 py-3">
                  22.1 GiB observed peak on 40 GB GPU · lower resolution and
                  fewer frames cut runtime nearly in half
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium">
                  8-24 GB NVIDIA GPU (consumer RTX)
                </td>
                <td className="px-4 py-3 text-[var(--b-text-secondary)]">
                  ComfyUI Wan docs (untested here)
                </td>
                <td className="px-4 py-3">Lower size / 49-81 fr</td>
                <td className="px-4 py-3 text-[var(--b-text-secondary)]">
                  Not timed here
                </td>
                <td className="px-4 py-3">
                  Upstream docs expect 5B to fit on 8 GB VRAM with ComfyUI’s
                  native dynamic offloading; lower width, height and frame count
                  if tight
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium">
                  Apple Silicon Mac (MPS)
                </td>
                <td className="px-4 py-3 text-[var(--b-text-secondary)]">
                  ComfyUI 0.50.0 source + user reports (untested on Mac here)
                </td>
                <td className="px-4 py-3">Lower size / 49-73 fr</td>
                <td className="px-4 py-3 text-[var(--b-text-secondary)]">
                  Not timed here (user reports range from minutes to over an
                  hour)
                </td>
                <td className="px-4 py-3">
                  Try the default setup first; if MPS raises an FP8 error, set{" "}
                  <code>Load CLIP</code> <code>device</code> to <code>cpu</code>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="mt-4 max-w-[78ch] text-sm text-[var(--b-text-secondary)]">
          <strong>Apple Silicon Mac note (untested on Mac hardware):</strong> In
          ComfyUI 0.50.0 (<code>comfy/model_management.py</code>), Apple’s MPS
          backend disables <code>float8_e4m3fn</code> and{" "}
          <code>float8_e5m2</code>, while the Wan 2.2 5B diffusion model and VAE
          are already FP16. Try the default workflow first; if{" "}
          <code>Load CLIP</code> hits an FP8 error, change its{" "}
          <code>device</code> dropdown to <code>cpu</code> (no extra download
          required). Only download the larger FP16 text encoder (
          <a href={clipFp16Url} target="_blank" rel="noopener noreferrer">
            <code>umt5_xxl_fp16.safetensors</code>
          </a>
          , 10.59 GiB) into <code>models/text_encoders/</code> and select it in{" "}
          <code>Load CLIP</code>’s <code>clip_name</code> dropdown if you want
          to avoid FP8 altogether.
        </p>
      </section>

      <section
        id="troubleshooting"
        aria-labelledby="troubleshooting-heading"
        className="border-t border-[var(--b-border-subtle)] py-8"
      >
        <h2
          id="troubleshooting-heading"
          className="mb-6 text-2xl font-semibold leading-tight tracking-tight"
        >
          Troubleshooting
        </h2>
        <div className="grid items-start gap-6 md:grid-cols-2 md:gap-x-14">
          <div className="min-w-0 space-y-4">
            <p>
              <strong>Model missing from a loader dropdown?</strong>{" "}
              Double-check that the diffusion model is in{" "}
              <code>models/diffusion_models/</code> (not{" "}
              <code>models/checkpoints/</code>), the text encoder is in{" "}
              <code>models/text_encoders/</code> and the VAE is in{" "}
              <code>models/vae/</code>. Press <kbd>R</kbd> in ComfyUI to refresh
              the lists.
            </p>
            <p>
              <strong>Output ignores your starting image?</strong> If you opened
              ComfyUI’s built-in <code>video_wan2_2_5B_ti2v</code> template
              instead of our downloadable JSON, <code>Load Image</code> starts
              bypassed (purple tint). Click it and press <kbd>Ctrl+B</kbd> to
              enable image-to-video mode.
            </p>
            <p>
              <strong>Edges of your subject got cropped off?</strong>{" "}
              <code>Wan22ImageToVideoLatent</code> center-crops any image whose
              aspect ratio does not match <code>width × height</code> (remember{" "}
              <code>1280 × 704</code> is <code>20:11</code>, slightly wider than
              exact <code>16:9</code>). Adjust both dimensions in multiples of
              32 to match your photo before clicking Run.
            </p>
          </div>
          <div className="min-w-0 space-y-4">
            <p>
              <strong>
                <code>Float8_e4m3fn</code> error on Apple Silicon?
              </strong>{" "}
              Switch <code>Load CLIP</code>’s <code>device</code> dropdown to{" "}
              <code>cpu</code> first without downloading anything extra. If you
              prefer FP16 throughout, download{" "}
              <a href={clipFp16Url} target="_blank" rel="noopener noreferrer">
                <code>umt5_xxl_fp16.safetensors</code>
              </a>{" "}
              (10.59 GiB) into <code>models/text_encoders/</code> and select it
              in <code>Load CLIP</code>.
            </p>
            <p>
              <strong>Out of VRAM or very slow first run?</strong> Expect a cold
              start after launching ComfyUI to spend well over a minute loading
              the 16.90 GiB weights from disk (3 min 48 s cold vs 2 min 8 s warm
              on our A100). To use less memory and finish faster, lower{" "}
              <code>width × height</code> (for example <code>768 × 448</code>)
              and shorten <code>length</code> to <code>49</code> or{" "}
              <code>73</code> frames in <code>Wan22ImageToVideoLatent</code>.
            </p>
            <p>
              <strong>
                <code>Save Video</code> node missing?
              </strong>{" "}
              Update ComfyUI to 0.50.0 or later so the built-in{" "}
              <code>CreateVideo</code> and <code>SaveVideo</code> nodes (and{" "}
              <code>av</code> Python package) are installed.
            </p>
          </div>
        </div>
      </section>

      <TaskCustomization
        title="4. Customize ComfyUI"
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

      <section className="max-w-3xl space-y-5 border-t border-[var(--b-border-subtle)] py-8">
        <details className="space-y-3">
          <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
            How we tested
          </summary>
          <p>
            On December 29, 2026, we installed ComfyUI 0.50.0 (commit{" "}
            <code>cf82f2ac</code>, frontend <code>1.62.4</code>, PyTorch{" "}
            <code>2.11.0+cu128</code>, PyAV <code>19.1.0</code>) on Ubuntu 24.04
            with a 12-core Xeon CPU, 83 GiB RAM and an NVIDIA A100-SXM4-40GB
            (driver <code>580.196.11</code>, CUDA <code>13.0</code>). We
            downloaded the three Apache 2.0 Wan 2.2 TI2V 5B files from{" "}
            <code>Comfy-Org/Wan_2.2_ComfyUI_Repackaged</code> and verified their
            exact sizes on disk (9,999,658,848 bytes, 6,735,906,897 bytes and
            1,409,400,960 bytes; plus 11,366,399,385 bytes via HTTP HEAD for{" "}
            <code>umt5_xxl_fp16.safetensors</code>).
          </p>
          <p>
            We generated an original 1280 × 704 nonhuman still, stripped its
            metadata into <code>lighthouse-still.png</code>, and animated 121
            frames at 24 fps (20 steps, CFG 5.0, shift 8.0, <code>uni_pc</code>{" "}
            / <code>simple</code>, seed <code>771204</code>). Warm-cache
            execution took 128.1 s (28.8 GiB observed peak{" "}
            <code>nvidia-smi</code> memory on the 40 GB GPU). We then stopped
            ComfyUI, wiped <code>user/</code>, <code>temp/</code> and{" "}
            <code>output/</code>, restarted cleanly, loaded{" "}
            <code>comfyui-wan22-image-to-video.json</code> through the live
            ComfyUI web UI in Chromium (confirming 12 nodes, 13 links, 0 missing
            nodes and 0 errors) and re-ran from the UI: cold execution took
            227.6 s (29.0 GiB observed peak) and wrote a 2.47 MiB silent H.264{" "}
            <code>yuv420p</code> MP4 (1280 × 704, 121 frames, 5.04 s, 0 audio
            streams verified with <code>ffprobe</code>). For web playback on
            this page we remuxed that output with{" "}
            <code>ffmpeg -c copy -an -movflags +faststart</code> without
            re-encoding the video stream.
          </p>
          <p>
            We also ran a cold 768 × 448, 73-frame (3.04 s) test launched with{" "}
            <code>--lowvram</code>, which finished in 125.2 s (22.1 GiB observed
            peak on the 40 GB GPU); per ComfyUI 0.50.0’s{" "}
            <code>comfy/cli_args.py</code>, <code>--lowvram</code> has no effect
            when dynamic VRAM is enabled, so the shorter runtime reflects the
            smaller dimensions and frame count. Observed peak memory on a 40 GB
            GPU is not a minimum VRAM requirement. Apple Silicon MPS dtype
            checks come from ComfyUI 0.50.0’s source code only; we did not run a
            video render on Mac hardware.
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
