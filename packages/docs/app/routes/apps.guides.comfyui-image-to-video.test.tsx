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

import {
  comfyuiImageToVideoGuide,
  taskGuides,
} from "../components/store-site/task-pages";
import howto from "../i18n/guides/en-US/howto.json";
import Page, {
  meta as routeMeta,
  motionPrompt,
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
});

const assetDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../public/store-preview/guides/comfyui-image-to-video",
);

it("registers the guide with the motion-first title, Desktop download flow, and collapsed manual fallback", async () => {
  expect(comfyuiImageToVideoGuide.title).toBe(
    "How to turn an image into a video in ComfyUI",
  );
  expect(taskGuides).toContain(comfyuiImageToVideoGuide);
  expect(routeMeta()).toEqual([
    { title: "How to turn an image into a video in ComfyUI | Agent-Native" },
    { name: "description", content: comfyuiImageToVideoGuide.description },
  ]);

  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });

  const { container } = render(
    <MemoryRouter initialEntries={["/apps/guides/comfyui-image-to-video/"]}>
      <Page />
    </MemoryRouter>,
  );

  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "How to turn an image into a video in ComfyUI",
    }),
  ).toBeTruthy();

  const headings = Array.from(container.querySelectorAll("h2")).map((h) =>
    h.textContent.trim(),
  );
  expect(
    headings.indexOf("1. Open the workflow and download the models"),
  ).toBeLessThan(
    headings.indexOf("2. Pick your still, describe the motion and click Run"),
  );
  expect(
    headings.indexOf("2. Pick your still, describe the motion and click Run"),
  ).toBeLessThan(headings.indexOf("What hardware do you need?"));

  fireEvent.click(screen.getByRole("button", { name: "Copy motion prompt" }));
  await waitFor(() => {
    expect(writeText).toHaveBeenCalledWith(motionPrompt);
  });

  for (const href of [
    "/store-preview/guides/comfyui-image-to-video/comfyui-wan22-image-to-video.json",
    "/store-preview/guides/comfyui-image-to-video/lighthouse-still.png",
    "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/diffusion_models/wan2.2_ti2v_5B_fp16.safetensors",
    "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors",
    "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/text_encoders/umt5_xxl_fp16.safetensors",
    "https://huggingface.co/Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/vae/wan2.2_vae.safetensors",
    "https://cloud.comfy.org/?template=video_wan2_2_5B_ti2v",
    "https://www.comfy.org/cloud/pricing",
  ]) {
    expect(
      container.querySelector(`a[href="${href}"]`),
      `Missing link ${href}`,
    ).not.toBeNull();
  }

  const text = container.textContent;
  expect(text).toContain("Download all (16.9 GB)");
  expect(text).toContain("20:11");
  expect(text).toContain("ComfyUI/output/video/");
  expect(text).toContain("Click Run");
  expect(text).not.toContain("\u2014");

  let visibleBody = text;
  for (const d of Array.from(container.querySelectorAll("details"))) {
    visibleBody = visibleBody.replace(d.textContent, "");
  }
  expect(visibleBody).not.toContain("28.8 GiB");
  expect(visibleBody).not.toContain("227.6 s");
  expect(visibleBody).not.toContain("--lowvram");
  expect(visibleBody).not.toContain("untested by us");
  expect(visibleBody).not.toContain("3 issues found");
  expect(visibleBody).toContain("seed");
});

it("ships a valid 12-node stock workflow JSON and all referenced image/video assets", () => {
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
  const pos = wf.nodes.find(
    (n) =>
      n.type === "CLIPTextEncode" &&
      Array.isArray(n.widgets_values) &&
      n.widgets_values[0] === motionPrompt,
  );
  expect(pos, "Saved positive prompt should match motionPrompt").toBeTruthy();
  const neg = wf.nodes.find((n) => n.type === "CLIPTextEncode" && n !== pos);
  const rawNeg = neg?.widgets_values?.[0];
  const negText = typeof rawNeg === "string" ? rawNeg : "";
  for (const banned of ["human", "person", "cartoon", "text"]) {
    expect(negText.toLowerCase()).not.toContain(banned);
  }
  const loadImage = wf.nodes.find((n) => n.type === "LoadImage");
  expect(loadImage?.mode).toBe(0);
  const saveVideo = wf.nodes.find((n) => n.type === "SaveVideo");
  expect(saveVideo?.widgets_values?.slice(0, 3)).toEqual([
    "video/wan22-i2v",
    "mp4",
    "h264",
  ]);

  for (const file of [
    "comfyui-wan22-image-to-video.json",
    "lighthouse-still.png",
    "comfyui-i2v-lighthouse-still.webp",
    "comfyui-i2v-lighthouse.mp4",
    "comfyui-i2v-lighthouse.webp",
    "comfyui-i2v-missing-models.webp",
    "comfyui-i2v-ui-setup.mp4",
    "comfyui-i2v-ui-setup.webp",
  ]) {
    const stat = fs.statSync(path.join(assetDir, file));
    expect(stat.size, `${file} should be non-empty`).toBeGreaterThan(1000);
  }
});
