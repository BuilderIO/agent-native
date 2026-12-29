// @vitest-environment jsdom

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import howto from "../i18n/guides/en-US/howto.json";
import Page, {
  negativePrompt,
  positivePrompt,
} from "./apps.guides.comfyui-image-to-video";

vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useLoaderData: () => true,
}));

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useOptionalLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string) =>
    key
      .split(".")
      .reduce<unknown>(
        (value, name) =>
          value && typeof value === "object" && name in value
            ? (value as Record<string, unknown>)[name]
            : undefined,
        { store: { howto } },
      ) ?? key,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetDir = path.resolve(
  __dirname,
  "../../public/store-preview/guides/comfyui-image-to-video",
);

it("orders steps before hardware timings, splits prompt copy buttons, and links direct downloads", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });

  const { container } = render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );

  const headings = [...container.querySelectorAll("h2")].map((h) =>
    h.textContent.trim(),
  );
  const modelsIdx = headings.findIndex((h) =>
    h.startsWith("1. Download the three model files"),
  );
  const loadIdx = headings.findIndex((h) =>
    h.startsWith("2. Load the workflow JSON"),
  );
  const promptIdx = headings.findIndex((h) =>
    h.startsWith("3. Write a motion-first prompt"),
  );
  const hardwareIdx = headings.findIndex((h) =>
    h.startsWith("Hardware timings"),
  );
  const troubleIdx = headings.findIndex((h) => h === "Troubleshooting");

  expect(modelsIdx).toBe(0);
  expect(loadIdx).toBe(1);
  expect(promptIdx).toBe(2);
  expect(hardwareIdx).toBe(3);
  expect(troubleIdx).toBe(4);

  fireEvent.click(screen.getByRole("button", { name: "Copy positive prompt" }));
  await waitFor(() => {
    expect(writeText).toHaveBeenCalledWith(positivePrompt);
  });

  fireEvent.click(screen.getByRole("button", { name: "Copy negative prompt" }));
  await waitFor(() => {
    expect(writeText).toHaveBeenCalledWith(negativePrompt);
  });

  for (const href of [
    "/store-preview/guides/comfyui-image-to-video/comfyui-wan22-image-to-video.json",
    "/store-preview/guides/comfyui-image-to-video/lighthouse-still.png",
    "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/diffusion_models/wan2.2_ti2v_5B_fp16.safetensors",
    "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors",
    "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/text_encoders/umt5_xxl_fp16.safetensors",
    "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/vae/wan2.2_vae.safetensors",
  ]) {
    expect(
      container.querySelector(`a[href="${href}"]`),
      `Missing download link ${href}`,
    ).not.toBeNull();
  }

  const text = container.textContent ?? "";
  expect(text).toContain("20:11");
  expect(text).toContain("ComfyUI/output/video/");
  expect(text).toContain("Click Run");
  expect(text).not.toContain("\u2014");

  const detailsText = container.querySelector("details")?.textContent ?? "";
  const bodyWithoutDetails = text.replace(detailsText, "");
  expect(bodyWithoutDetails).not.toContain("--lowvram");
});

it("ships a valid 12-node stock workflow JSON, PNG still, and silent MP4 asset", () => {
  const wfPath = path.join(assetDir, "comfyui-wan22-image-to-video.json");
  const wf = JSON.parse(fs.readFileSync(wfPath, "utf8")) as {
    nodes: Array<{
      type: string;
      mode: number;
      properties?: { cnr_id?: string };
      widgets_values?: unknown[];
    }>;
  };
  expect(wf.nodes).toHaveLength(12);
  for (const node of wf.nodes) {
    expect(node.properties?.cnr_id).toBe("comfy-core");
  }
  const loadImage = wf.nodes.find((n) => n.type === "LoadImage");
  expect(loadImage?.mode).toBe(0);
  expect(loadImage?.widgets_values?.[0]).toBe("lighthouse-still.png");

  const saveVideo = wf.nodes.find((n) => n.type === "SaveVideo");
  expect(saveVideo?.widgets_values).toEqual(["video/wan22-i2v", "mp4", "h264"]);

  const pngBytes = fs.readFileSync(path.join(assetDir, "lighthouse-still.png"));
  expect(pngBytes.subarray(0, 8)).toEqual(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  );
  expect(
    fs.statSync(path.join(assetDir, "comfyui-i2v-lighthouse.mp4")).size,
  ).toBeGreaterThan(100_000);
});
