// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { IconDownload, IconPhoto } from "@tabler/icons-react";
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
          with 12 stock nodes and Apache 2.0 Wan 2.2 TI2V 5B weights. No custom
          nodes, paid cloud credits or extra FFmpeg plugins are required.
        </p>
        <p>
          Already have ComfyUI installed? Grab the tested workflow JSON and
          starting image below, then place the three model files into their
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
              caption="Original 16:9 still image loaded into Load Image with metadata stripped."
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
              caption="121 frames at 24 fps saved directly by ComfyUI’s stock Save Video node (H.264, yuv420p, no audio track)."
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
        id="hardware"
        aria-labelledby="hardware-heading"
        className="border-t border-[var(--b-border-subtle)] py-7 md:py-9"
      >
        <div className="max-w-[78ch] space-y-3">
          <h2
            id="hardware-heading"
            className="text-2xl font-semibold leading-tight tracking-tight"
          >
            Hardware, model sizes and Mac precision compatibility
          </h2>
          <p>
            Video diffusion is much heavier than still-image generation. The
            table below separates our firsthand timed runs on a Linux NVIDIA
            A100 from upstream guidance and untested Mac precision notes. Peak
            memory observed on a 40 GB A100 reflects ComfyUI staging weights
            into available VRAM, not the minimum VRAM required to run the model.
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
                  Observed peak VRAM / precision notes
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
                  28.8 GiB observed peak on 40 GB GPU (not minimum VRAM) · FP16
                  model + FP8 CLIP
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
                  29.0 GiB observed peak on 40 GB GPU · includes loading 16.90
                  GiB from disk
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium">
                  NVIDIA A100-SXM4-40GB (<code>--lowvram</code>, cold start)
                </td>
                <td className="px-4 py-3">Measured firsthand</td>
                <td className="px-4 py-3">768 × 448 · 73 fr (3.04 s)</td>
                <td className="px-4 py-3">
                  <strong>2 min 5 s</strong> cold (125.2 s)
                </td>
                <td className="px-4 py-3">
                  22.1 GiB observed peak on 40 GB GPU (ComfyUI dynamic VRAM
                  staging)
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium">
                  12-24 GB NVIDIA GPU (consumer RTX)
                </td>
                <td className="px-4 py-3 text-[var(--b-text-secondary)]">
                  ComfyUI docs (untested here)
                </td>
                <td className="px-4 py-3">Lower size / 49-81 fr</td>
                <td className="px-4 py-3 text-[var(--b-text-secondary)]">
                  Not timed here
                </td>
                <td className="px-4 py-3">
                  Supports FP8 text encoder; start with <code>--lowvram</code>{" "}
                  and shorter clips to fit under 12-16 GB
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium">
                  Apple Silicon Mac (MPS, 24 GB+ unified memory)
                </td>
                <td className="px-4 py-3 text-[var(--b-text-secondary)]">
                  ComfyUI 0.50.0 source + user reports (untested on Mac here)
                </td>
                <td className="px-4 py-3">Lower size / 49-73 fr</td>
                <td className="px-4 py-3 text-[var(--b-text-secondary)]">
                  Not timed here (third-party reports range from minutes to over
                  an hour)
                </td>
                <td className="px-4 py-3">
                  Untested Mac workaround: MPS disables FP8, so use{" "}
                  <code>umt5_xxl_fp16.safetensors</code> (10.59 GiB) or set{" "}
                  <code>Load CLIP</code> <code>device</code> to <code>cpu</code>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="mt-4 max-w-[78ch] text-sm text-[var(--b-text-secondary)]">
          <strong>
            Apple Silicon precision note (untested on Mac hardware):
          </strong>{" "}
          In ComfyUI 0.50.0’s source (<code>comfy/model_management.py</code>),
          the MPS backend permits <code>float32</code>, <code>float16</code> and{" "}
          <code>bfloat16</code> but explicitly returns <code>False</code> for{" "}
          <code>float8_e4m3fn</code> and <code>float8_e5m2</code>. Both the Wan
          2.2 5B diffusion model (9.31 GiB) and VAE (1.31 GiB) are already FP16,
          leaving only the FP8 text encoder incompatible with native MPS. On a
          Mac, try swapping to <code>umt5_xxl_fp16.safetensors</code> (10.59
          GiB, 21.21 GiB total) or setting <code>Load CLIP</code>’s{" "}
          <code>device</code> dropdown to <code>cpu</code>. We verified this
          check in source code and did not run a live Mac render.
        </p>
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
            Download all three Apache 2.0 files from{" "}
            <a
              href="https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged"
              target="_blank"
              rel="noopener noreferrer"
            >
              Comfy-Org/Wan_2.2_ComfyUI_Repackaged
            </a>{" "}
            (16.90 GiB total with the FP8 text encoder, or 21.21 GiB with the
            FP16 text encoder):
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Diffusion model (9.31 GiB):</strong>{" "}
              <a
                href={
                  hfRepo + "/diffusion_models/wan2.2_ti2v_5B_fp16.safetensors"
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                <code>wan2.2_ti2v_5B_fp16.safetensors</code>
              </a>{" "}
              into <code>ComfyUI/models/diffusion_models/</code>
            </li>
            <li>
              <strong>Text encoder (6.27 GiB FP8 / 10.59 GiB FP16):</strong>{" "}
              <a
                href={
                  hfRepo +
                  "/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors"
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                <code>umt5_xxl_fp8_e4m3fn_scaled.safetensors</code>
              </a>{" "}
              (or{" "}
              <a
                href={hfRepo + "/text_encoders/umt5_xxl_fp16.safetensors"}
                target="_blank"
                rel="noopener noreferrer"
              >
                <code>umt5_xxl_fp16.safetensors</code>
              </a>{" "}
              for Mac MPS) into <code>ComfyUI/models/text_encoders/</code>
            </li>
            <li>
              <strong>VAE (1.31 GiB):</strong>{" "}
              <a
                href={hfRepo + "/vae/wan2.2_vae.safetensors"}
                target="_blank"
                rel="noopener noreferrer"
              >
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
          <strong>Match the aspect ratio before pressing Run:</strong>{" "}
          <code>Wan22ImageToVideoLatent</code> scales and center-crops your
          still to its <code>width</code> and <code>height</code> (both must be
          multiples of <code>32</code>). Leave <code>1280 × 704</code> for 16:9
          landscape images, swap to <code>704 × 1280</code> for vertical clips,
          or drop to <code>768 × 448</code> when iterating faster or fitting
          tighter VRAM.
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
            3. Write a motion-first prompt and tune length, steps and FPS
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
              <strong>Sampler defaults:</strong> Keep{" "}
              <code>ModelSamplingSD3</code> at <code>shift = 8.0</code> and{" "}
              <code>KSampler</code> at <code>20</code> steps,{" "}
              <code>CFG = 5.0</code>, <code>uni_pc</code>, <code>simple</code>{" "}
              and <code>denoise = 1.0</code>. Raising CFG much past{" "}
              <code>6.0</code> tends to oversaturate highlights and stiffen
              motion.
            </li>
            <li>
              <strong>Direct silent MP4 export:</strong> <code>Save Video</code>{" "}
              is configured to <code>format = mp4</code> and{" "}
              <code>codec = h264</code>, writing a silent <code>yuv420p</code>{" "}
              MP4 straight to <code>ComfyUI/output/video/</code>.
            </li>
          </ul>
        </div>
        <div className="grid min-w-0 gap-4">
          <TaskCode
            name="comfyuiMotionPrompt"
            label="Positive Prompt (Motion First)"
            framed
          />
          <p className="m-0 text-sm text-[var(--b-text-secondary)]">
            Every phrase describes motion (rolling waves, surging surf, sweeping
            beam, drifting clouds, slow push-in) instead of repeating the static
            scene.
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
              aspect ratio does not match <code>width × height</code>. Adjust
              both dimensions in multiples of 32 to match your photo before
              running.
            </p>
          </div>
          <div className="min-w-0 space-y-4">
            <p>
              <strong>
                <code>Float8_e4m3fn</code> error on Apple Silicon?
              </strong>{" "}
              ComfyUI 0.50.0 disables FP8 on PyTorch’s MPS backend. As an
              untested Mac workaround from source inspection, swap{" "}
              <code>umt5_xxl_fp8_e4m3fn_scaled.safetensors</code> for{" "}
              <code>umt5_xxl_fp16.safetensors</code> (10.59 GiB), or keep the
              FP8 file and set <code>Load CLIP</code>’s <code>device</code>{" "}
              dropdown to <code>cpu</code>.
            </p>
            <p>
              <strong>Out of VRAM or very slow first run?</strong> Expect a cold
              start after launching ComfyUI to spend well over a minute loading
              the 16.90 GiB weights from disk (3 min 48 s cold vs 2 min 8 s warm
              on our A100). On tighter GPUs, restart ComfyUI with{" "}
              <code>--lowvram</code> and drop to <code>768 × 448</code> and{" "}
              <code>49</code> or <code>73</code> frames.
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
            streams verified with <code>ffprobe</code>). A separate cold{" "}
            <code>--lowvram</code> run at 768 × 448 and 73 frames (3.04 s)
            finished in 125.2 s (22.1 GiB observed peak on the 40 GB GPU).
            Observed peak memory on a 40 GB GPU is not a minimum VRAM
            requirement. Apple Silicon MPS dtype support was checked directly in
            ComfyUI 0.50.0’s <code>comfy/model_management.py</code>; we did not
            run or time a video render on Apple Silicon hardware.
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
