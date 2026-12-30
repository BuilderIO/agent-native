import { describe, expect, it } from "vitest";

import {
  explicitCanvasDimensionsFromPrompt,
  InvalidCanvasDimensionsError,
  requestedCanvasDeviceVariants,
  resolveCanvasIntent,
} from "./canvas-dimensions.js";
import {
  MAX_SANE_FRAME_ASPECT_RATIO,
  MAX_SANE_FRAME_DIMENSION_PX,
} from "./responsive-frame-layout.js";

describe("explicitCanvasDimensionsFromPrompt", () => {
  it.each([
    [
      "Design one editable 420 × 300 train departures board for fictional Tidebank Station at 09:10.",
      { width: 420, height: 300 },
    ],
    [
      "Create a single 420 × 300 editable bar chart for fictional Tidebank Station.",
      { width: 420, height: 300 },
    ],
    [
      "Create a fixed 420x300 bar chart for Tidebank Station",
      { width: 420, height: 300 },
    ],
    ["Create an Instagram post at 1080×1080", { width: 1080, height: 1080 }],
    ["Make a 300x250 ad", { width: 300, height: 250 }],
    ["Create a screen at 1200x800", { width: 1200, height: 800 }],
    ["Create a screen, 1200x800", { width: 1200, height: 800 }],
    ["Use exact dimensions: 96 by 96", { width: 96, height: 96 }],
    ["Create a 1,200 x 675 pixel email banner", { width: 1200, height: 675 }],
    ["Create an email header at 1200x400", { width: 1200, height: 400 }],
    ["Create an Instagram post: 1080x1080", { width: 1080, height: 1080 }],
    ["1200x627 LinkedIn ad", { width: 1200, height: 627 }],
    ["1080x1350 Instagram post", { width: 1080, height: 1350 }],
    ["ad variants at 1080x1350", { width: 1080, height: 1350 }],
    ["Make a banner, 728x90", { width: 728, height: 90 }],
    ["Create an image at 1080x1080", { width: 1080, height: 1080 }],
    ["Create an image of 1200x800", { width: 1200, height: 800 }],
    ["Make an image 1200x800", { width: 1200, height: 800 }],
    ["Create a 1080x1080 image", { width: 1080, height: 1080 }],
    ["Create a screen at 1080px × 1080px", { width: 1080, height: 1080 }],
    [
      "Create a 300 pixels by 250 pixels email banner",
      { width: 300, height: 250 },
    ],
    ["Create a screen at 1080 px by 1080 px", { width: 1080, height: 1080 }],
    ["Create a 1080px × 1080px image", { width: 1080, height: 1080 }],
    ["Create a 2x2 card grid at 1200x800 pixels", { width: 1200, height: 800 }],
    [
      "Create a 2x2 card grid with exact canvas size 1200x800",
      { width: 1200, height: 800 },
    ],
    ["Create a 728x90 leaderboard", { width: 728, height: 90 }],
  ])("reads the requested size from %s", (prompt, dimensions) => {
    expect(explicitCanvasDimensionsFromPrompt(prompt)).toEqual(dimensions);
  });

  it("does not mistake grid counts for canvas sizes", () => {
    expect(
      explicitCanvasDimensionsFromPrompt("Create a 2x2 card grid"),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt("Create a 120x120 card grid"),
    ).toBeUndefined();
  });

  it("does not treat copy counts as pixel dimensions", () => {
    expect(
      explicitCanvasDimensionsFromPrompt("Create a 3 x 5 poster pack"),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt("Create a poster at 3x5"),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt("Create a poster at 3x5px"),
    ).toEqual({ width: 3, height: 5 });
    expect(
      explicitCanvasDimensionsFromPrompt("Use exact dimensions: 96 by 96"),
    ).toEqual({ width: 96, height: 96 });
  });

  it("does not mistake an aspect ratio for pixel dimensions", () => {
    expect(explicitCanvasDimensionsFromPrompt("Create a 16x9 image")).toBe(
      undefined,
    );
    expect(
      explicitCanvasDimensionsFromPrompt("Use a 16x9 aspect ratio hero image"),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt("Use aspect ratio: 1920x1080"),
    ).toBeUndefined();
  });

  it("requires context that identifies dimensions as the output canvas size", () => {
    expect(
      explicitCanvasDimensionsFromPrompt("Make a desktop 1440x900 dashboard"),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a responsive page with desktop 1440x900 and mobile 390x844",
      ),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 16px × 16px notification icon",
      ),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a screen with an image at 300x250",
      ),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 screen with image 300x250",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a responsive landing page with a hero image at 1200x600 pixels",
      ),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a responsive landing page using a 1200x800 hero image",
      ),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a responsive landing page for a 1200x800 hero image",
      ),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a dashboard with image dimensions exactly 300x250",
      ),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a responsive landing page with exact dimensions 1200x800 hero image",
      ),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a responsive landing page using exact canvas size 1200x800 with a hero image",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a dashboard featuring a large 300x250 ad",
      ),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a website with a 300x250 hero image and a 728x90 banner",
      ),
    ).toBeUndefined();
  });

  it("prefers explicit screen dimensions over nested asset dimensions", () => {
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 screen with a 300x250 ad",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 screen for a 300x250 hero image",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 screen with a 300x250px image",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 screen with image dimensions 300x250",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 screen with a hero image of dimensions 300x250",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 300x250 hero image for a screen at 1200x800",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a screen at 1200x800 with image dimensions 300x250",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 screen with a 1,000,000x1000px image",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 canvas with a 300x250 ad",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 screen with a 300x250 ad and a 728x90 banner",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 screen, add an image at 300x250",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 screen: Add an image at 300x250",
      ),
    ).toEqual({ width: 1200, height: 800 });
  });

  it("prefers output-format dimensions over nested image dimensions", () => {
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 300x250 ad with a 1080px × 1080px image",
      ),
    ).toEqual({ width: 300, height: 250 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create an Instagram post at 1080x1080 with a 300x250px image",
      ),
    ).toEqual({ width: 1080, height: 1080 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 300x250 ad that includes a 1080x1080 image",
      ),
    ).toEqual({ width: 300, height: 250 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 screen for a dashboard. Add a 300x250px hero image",
      ),
    ).toEqual({ width: 1200, height: 800 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 300x250 ad with the image exactly 1080x1080",
      ),
    ).toEqual({ width: 300, height: 250 });
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Create a 300x250 ad and include a 1080x1080 image",
      ),
    ).toEqual({ width: 300, height: 250 });
  });

  it("rejects invalid dimensions when they describe the requested output", () => {
    expect(() =>
      explicitCanvasDimensionsFromPrompt("Create an image at 100001x2000"),
    ).toThrow(`limit of ${MAX_SANE_FRAME_DIMENSION_PX} px per dimension`);
  });

  it("does not interpret physical units as pixel dimensions", () => {
    expect(
      explicitCanvasDimensionsFromPrompt("Create a 210 x 297 mm poster"),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt("Create a 210 by 297 inches poster"),
    ).toBeUndefined();
    expect(
      explicitCanvasDimensionsFromPrompt("Create a 210 by 297 in"),
    ).toBeUndefined();
  });

  it("rejects distinct explicit canvas sizes in one prompt", () => {
    expect(() =>
      explicitCanvasDimensionsFromPrompt(
        "Create a 300x250 ad and a 728x90 leaderboard",
      ),
    ).toThrow("Use one exact canvas size per Design action call");
    expect(() =>
      explicitCanvasDimensionsFromPrompt(
        "Create a 1200x800 canvas and a 300x250 ad",
      ),
    ).toThrow("Use one exact canvas size per Design action call");
  });

  it("deduplicates repeated mentions of the same exact size", () => {
    expect(
      explicitCanvasDimensionsFromPrompt(
        "Make a 300x250 ad; the canvas must be exactly 300x250 pixels",
      ),
    ).toEqual({ width: 300, height: 250 });
  });

  it("accepts exact dimensions at the editor's geometry limits", () => {
    expect(
      explicitCanvasDimensionsFromPrompt(
        `Set the exact size to ${MAX_SANE_FRAME_DIMENSION_PX}x${MAX_SANE_FRAME_DIMENSION_PX / MAX_SANE_FRAME_ASPECT_RATIO} pixels`,
      ),
    ).toEqual({
      width: MAX_SANE_FRAME_DIMENSION_PX,
      height: MAX_SANE_FRAME_DIMENSION_PX / MAX_SANE_FRAME_ASPECT_RATIO,
    });
  });

  it("rejects exact dimensions beyond the editor's maximum dimension", () => {
    expect(() =>
      explicitCanvasDimensionsFromPrompt(
        `Set the exact size to ${MAX_SANE_FRAME_DIMENSION_PX + 1}x2000 pixels`,
      ),
    ).toThrow(`limit of ${MAX_SANE_FRAME_DIMENSION_PX} px per dimension`);
    expect(() =>
      explicitCanvasDimensionsFromPrompt(
        "Set the exact size to 1000000000000x1000 pixels",
      ),
    ).toThrow(`limit of ${MAX_SANE_FRAME_DIMENSION_PX} px per dimension`);
  });

  it("rejects exact dimensions beyond the editor's maximum aspect ratio", () => {
    expect(() =>
      explicitCanvasDimensionsFromPrompt(
        `Set the exact size to 100000x1000 pixels`,
      ),
    ).toThrow(`limit of ${MAX_SANE_FRAME_ASPECT_RATIO}:1`);
  });

  it("rejects non-positive exact dimensions instead of ignoring them", () => {
    expect(() =>
      explicitCanvasDimensionsFromPrompt(
        "Create an image exactly 0x600 pixels",
      ),
    ).toThrow(InvalidCanvasDimensionsError);
    expect(() =>
      explicitCanvasDimensionsFromPrompt(
        "Create an image exactly -300x250 pixels",
      ),
    ).toThrow(InvalidCanvasDimensionsError);
  });
});

describe("resolveCanvasIntent", () => {
  it("types invalid exact sizes so the editor can report them before generation", () => {
    expect(() =>
      resolveCanvasIntent("Create a LinkedIn ad at exactly 0x600 pixels"),
    ).toThrow(InvalidCanvasDimensionsError);
  });

  it.each([
    [
      "Create a LinkedIn single-image ad",
      "LinkedIn Single Image Ad",
      1200,
      627,
    ],
    ["Create an ad for LinkedIn", "LinkedIn Single Image Ad", 1200, 627],
    [
      "Create a LinkedIn ad for LinkedIn",
      "LinkedIn Single Image Ad",
      1200,
      627,
    ],
    ["Diseña un anuncio de LinkedIn", "LinkedIn Single Image Ad", 1200, 627],
    ["Create a Meta feed ad", "Meta Feed Square Ad", 1080, 1080],
    ["Create a landscape Meta feed ad", "Meta Feed Landscape Ad", 1200, 628],
    ["Create an Instagram post", "Instagram Portrait Post", 1080, 1350],
    ["Create a square Instagram post", "Instagram Post", 1080, 1080],
    ["Design an Instagram story", "Instagram Story", 1080, 1920],
    ["Create an OG image", "Open Graph Image", 1200, 630],
    ["Create a YouTube thumbnail", "YouTube Thumbnail", 1280, 720],
    ["Create a thumbnail for YouTube", "YouTube Thumbnail", 1280, 720],
    ["Create a display ad", "Medium Rectangle", 300, 250],
    ["Create a display leaderboard", "Leaderboard", 728, 90],
    ["Create a leaderboard ad", "Leaderboard", 728, 90],
    ["Create a leaderboard banner", "Leaderboard", 728, 90],
    ["Create a mobile leaderboard", "Mobile Leaderboard", 320, 50],
    ["Create a mobile leaderboard ad", "Mobile Leaderboard", 320, 50],
    ["Create an email header", "Email Header", 600, 200],
  ])("resolves %s to %s", (prompt, preset, width, height) => {
    expect(resolveCanvasIntent(prompt)).toEqual({
      kind: "fixed",
      source: "preset",
      preset,
      dimensions: { width, height },
    });
  });

  it.each([
    ["Create a YouTube thumbnail for a LinkedIn ad campaign", 1280, 720],
    [
      "Create a LinkedIn ad using a YouTube thumbnail as inspiration",
      1200,
      627,
    ],
    [
      "Create a poster at 700x1000 using a YouTube thumbnail as inspiration",
      700,
      1000,
    ],
  ])(
    "prioritizes the requested output format in %s",
    (prompt, width, height) => {
      expect(resolveCanvasIntent(prompt)).toMatchObject({
        kind: "fixed",
        dimensions: { width, height },
      });
    },
  );

  it("keeps an unaliased fixed output when a reference names a preset format", () => {
    expect(
      resolveCanvasIntent(
        "Create a poster using a YouTube thumbnail as inspiration",
      ),
    ).toEqual({ kind: "fixed", source: "fixed-output" });
  });

  it.each([
    "Build a Google Ads dashboard",
    "Build a Google Ads reporting tool",
    "Design an ad campaign manager",
    "Create a sales leaderboard",
    "Create a mobile leaderboard app",
    "Build a mobile leaderboard component",
    "Create a display leaderboard editor",
    "Create a display leaderboard screen",
    "Design a Facebook ads reporting screen",
    "Design an ad performance report screen",
    "Design an ads manager",
    "Build a social media scheduler",
    "Create a leaderboard page for our game",
    "Create a leaderboard screen for our game",
    "Create a LinkedIn ad editor",
    "Create a LinkedIn ads dashboard for LinkedIn",
    "Create a social post scheduler app",
    "Create a settings page with an avatar upload",
    "Create a login screen with a logo",
    "Create a pricing page with a logo cloud",
    "Build a CRM with a banner of recent activity",
    "Create a dashboard with a banner ad",
    "Build a responsive landing page for our product",
    "Create a mobile app that manages ad campaigns",
    "Design a poster maker tool",
    "Design a leaderboard page for our fitness app",
    "Design an email header editor",
    "Build a banner editor",
    "Build a logo upload page",
    "Build a CRM dashboard",
    "Design a Google Ads dashboard",
    "Make a settings page with an avatar upload",
    "Create a reporting dashboard for Facebook ads",
    "Create a sales leaderboard for our Facebook ads team",
    "Show 3 options for a CRM dashboard for our ad agency",
    "Design a Facebook ads dashboard UI",
    "Create an email header editor UI",
  ])("keeps app surfaces responsive in %s", (prompt) => {
    expect(resolveCanvasIntent(prompt)).toEqual({ kind: "responsive" });
  });

  it.each([
    "Twitter/X promo graphic",
    "YouTube thumbnail",
    "OG image",
    "Make a flyer for the conference",
    "Design a social post announcing our new landing page",
    "Create a LinkedIn ad",
    "Make a Twitter/X promo graphic",
    "Design a poster for our event",
    "1200x627 LinkedIn ad",
    "Create a banner ad",
    "Make an Instagram story",
    "Create a YouTube thumbnail",
    "Design an OG image",
    "Make a newsletter header",
    "Genera un anuncio para LinkedIn",
    "Make a graphic for our LinkedIn ads",
    "Explore 3 directions for a LinkedIn ad",
    "Show 3 variations of a Facebook ad",
  ])("recognizes fixed artwork in %s", (prompt) => {
    expect(resolveCanvasIntent(prompt).kind).toBe("fixed");
  });

  it.each([
    [
      "Create a LinkedIn ad",
      {
        kind: "fixed",
        source: "preset",
        preset: "LinkedIn Single Image Ad",
        dimensions: { width: 1200, height: 627 },
      },
    ],
    [
      "Design a poster for our event",
      { kind: "fixed", source: "fixed-output" },
    ],
    [
      "Make a Twitter/X promo graphic",
      {
        kind: "fixed",
        source: "preset",
        preset: "X Promo Graphic",
        dimensions: { width: 1200, height: 675 },
      },
    ],
  ])("keeps artwork outputs fixed in %s", (prompt, intent) => {
    expect(resolveCanvasIntent(prompt)).toMatchObject(intent);
  });

  it("uses exact pixels before a platform preset", () => {
    expect(
      resolveCanvasIntent("Create a LinkedIn ad at 500x200 pixels"),
    ).toEqual({
      kind: "fixed",
      source: "explicit-dimensions",
      dimensions: { width: 500, height: 200 },
    });
  });

  it("uses exact dimensions for an X promo graphic before its preset", () => {
    expect(
      resolveCanvasIntent("Create a Twitter/X promo graphic at 1000x400"),
    ).toEqual({
      kind: "fixed",
      source: "explicit-dimensions",
      dimensions: { width: 1000, height: 400 },
    });
  });

  it("uses the square Instagram preset when square format follows the post", () => {
    expect(
      resolveCanvasIntent("Design an Instagram post in square format"),
    ).toEqual({
      kind: "fixed",
      source: "preset",
      preset: "Instagram Post",
      dimensions: { width: 1080, height: 1080 },
    });
  });

  it("uses a fixed canvas when the output is named without dimensions", () => {
    expect(resolveCanvasIntent("Create a poster")).toEqual({
      kind: "fixed",
      source: "fixed-output",
    });
  });

  it("keeps multiple exact-size outputs fixed without throwing during intake", () => {
    expect(
      resolveCanvasIntent("Create a 1080x1080 poster and a 1200x628 banner"),
    ).toEqual({ kind: "fixed", source: "multiple-dimensions" });
  });
});

describe("requestedCanvasDeviceVariants", () => {
  it.each([
    [
      "Create a LinkedIn ad with desktop and mobile versions",
      ["desktop", "mobile"],
    ],
    ["Make a mobile version of the existing ad", ["mobile"]],
    [
      "Create desktop, tablet, and mobile layouts",
      ["desktop", "tablet", "mobile"],
    ],
  ] as const)("reads explicit variants from %s", (prompt, variants) => {
    expect(requestedCanvasDeviceVariants(prompt)).toEqual(variants);
  });

  it("does not treat a device mention as a requested variant", () => {
    expect(
      requestedCanvasDeviceVariants("Create a mobile LinkedIn ad"),
    ).toEqual([]);
  });

  it.each([
    "Create a promo banner, no mobile version",
    "Create a promo banner without a mobile version",
    "Create a banner with no mobile or tablet versions",
    "Create a banner without mobile and tablet versions",
    "Create a desktop and mobile banner, excluding tablet variants",
  ])("respects excluded device variants in %s", (prompt) => {
    expect(requestedCanvasDeviceVariants(prompt)).toEqual(
      prompt.includes("desktop and mobile") ? ["desktop", "mobile"] : [],
    );
  });
});
