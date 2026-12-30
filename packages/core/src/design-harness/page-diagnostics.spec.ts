// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { collectPageDiagnostics } from "./page-diagnostics.js";

describe("page diagnostics targets", () => {
  it("reports each requested target once, as missing when no element carries it", () => {
    document.body.innerHTML = "";
    const { targets } = collectPageDiagnostics(["hero", "cta", "hero"]);
    expect(targets).toEqual([
      { nodeId: "hero", status: "missing", bounds: null },
      { nodeId: "cta", status: "missing", bounds: null },
    ]);
  });
});

// happy-dom has no canvas or layout. This stand-in parses the sRGB forms a
// real canvas does and, like one, ignores a fillStyle it cannot parse;
// templates/design/e2e/screenshot-diagnostics.spec.ts covers real Chrome.
function fakeCanvasContext() {
  let style = "#000000";
  let pixel = [0, 0, 0, 0];
  const parse = (color: string) => {
    const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(color);
    if (hex) return [...hex.slice(1).map((h) => parseInt(h, 16)), 1];
    const fn = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(color);
    if (fn) {
      const [, r, g, b, a] = fn.map(Number);
      return [r, g, b, fn[4] ? a : 1];
    }
    return color === "transparent" ? [0, 0, 0, 0] : null;
  };
  return {
    get fillStyle() {
      return style;
    },
    set fillStyle(color: string) {
      const rgba = parse(color);
      if (!rgba) return;
      const [r, g, b, a] = rgba as [number, number, number, number];
      const hex = [r, g, b].map((v) => v.toString(16).padStart(2, "0"));
      style = a === 1 ? `#${hex.join("")}` : `rgba(${r}, ${g}, ${b}, ${a})`;
      pixel = [r, g, b, Math.round(a * 255)];
    },
    clearRect() {},
    fillRect() {},
    getImageData() {
      return { data: Uint8ClampedArray.from(pixel) };
    },
  };
}

// happy-dom has no layout either. An element's box comes from its `data-rect`
// ("x y width height") and its text's from `data-text-rect`; any other element
// gets its own row so unrelated boxes never overlap.
function rectAttribute(el: Element | null, name: string): DOMRect {
  const value = el?.getAttribute(name);
  if (value) {
    const [x = 0, y = 0, width = 0, height = 0] = value.split(" ").map(Number);
    return new DOMRect(x, y, width, height);
  }
  const row = Array.from(document.querySelectorAll("*")).indexOf(el as Element);
  return new DOMRect(0, row * 30, 100, 20);
}

function useRenderedPage() {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => fakeCanvasContext() as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        return rectAttribute(this, "data-rect");
      },
    );
    vi.spyOn(Range.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Range) {
        const el = this.startContainer.parentElement;
        return rectAttribute(
          el,
          el?.hasAttribute("data-text-rect") ? "data-text-rect" : "data-rect",
        );
      },
    );
    Object.defineProperty(document.documentElement, "clientWidth", {
      configurable: true,
      value: 1000,
    });
    // happy-dom leaves unset properties empty instead of computing initials.
    document.head.innerHTML = `<style>
      * {background-color:transparent;background-image:none;opacity:1;
        clip:auto;-webkit-line-clamp:none;text-overflow:clip;
        overflow-x:visible;overflow-y:visible}
    </style>`;
  });
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(document.documentElement, "clientWidth");
    document.head.innerHTML = "";
  });
}

describe("page diagnostics contrast", () => {
  useRenderedPage();

  function measure(html: string) {
    document.body.innerHTML = html;
    const { lowContrastText, unmeasuredContrastText } = collectPageDiagnostics(
      [],
    );
    return { lowContrastText, unmeasuredContrastText };
  }

  it("composites translucent text, translucent backgrounds and opacity", () => {
    const { lowContrastText, unmeasuredContrastText } = measure(`
      <p id="faint" style="color:rgba(0, 0, 0, 0.45)">Secondary caption</p>
      <div style="opacity:0.3"><p id="ghost" style="color:#000000">Faded</p></div>
      <div style="background-color:#111111">
        <div style="background-color:rgba(255, 255, 255, 0.1)">
          <span id="dim" style="color:#333333">Dim on glass</span>
          <span id="lit" style="color:#eeeeee">Lit on glass</span>
        </div>
      </div>
      <p id="sentinel" style="color:rgb(1, 2, 3);background-color:#000000">Near black</p>
      <p id="solid" style="color:#000000">Plain black</p>
    `);
    expect(unmeasuredContrastText).toEqual([]);
    expect(lowContrastText).toEqual([
      {
        selector: "#faint",
        text: "Secondary caption",
        ratio: 3.36,
        requiredRatio: 4.5,
        foreground: "rgb(140, 140, 140)",
        background: "rgb(255, 255, 255)",
      },
      {
        selector: "#ghost",
        text: "Faded",
        ratio: 2.11,
        requiredRatio: 4.5,
        foreground: "rgb(179, 179, 179)",
        background: "rgb(255, 255, 255)",
      },
      {
        selector: "#dim",
        text: "Dim on glass",
        ratio: 1.15,
        requiredRatio: 4.5,
        foreground: "rgb(51, 51, 51)",
        background: "rgb(41, 41, 41)",
      },
      {
        selector: "#sentinel",
        text: "Near black",
        ratio: 1.01,
        requiredRatio: 4.5,
        foreground: "rgb(1, 2, 3)",
        background: "rgb(0, 0, 0)",
      },
    ]);
  });

  it("measures an opaque card over a gradient, and reports text it cannot measure", () => {
    const { lowContrastText, unmeasuredContrastText } = measure(`
      <div style="background-image:linear-gradient(#000000, #ffffff)">
        <p id="card" style="color:#aaaaaa;background-color:#ffffff">On a card</p>
        <p id="through" style="color:#000000">Over the gradient</p>
      </div>
      <p id="wide" style="color:oklch(0.5 0 0)">Wide gamut</p>
      <p id="behind" style="color:#000000;background-color:hsl(0, 0%, 50%)">Unparsed behind</p>
      <p id="clip" style="color:transparent">Clipped fill</p>
    `);
    expect(lowContrastText.map(({ selector }) => selector)).toEqual(["#card"]);
    expect(unmeasuredContrastText).toEqual([
      {
        selector: "#through",
        text: "Over the gradient",
        reason: "background-image",
      },
      { selector: "#wide", text: "Wide gamut", reason: "unresolved-color" },
      {
        selector: "#behind",
        text: "Unparsed behind",
        reason: "unresolved-color",
      },
    ]);
  });
});

describe("page diagnostics clipping", () => {
  useRenderedPage();

  it("reports only text cut partway, not deliberate truncation or hidden text", () => {
    document.body.innerHTML = `
      <div id="cut" style="overflow-x:hidden;overflow-y:hidden" data-rect="0 0 60 20" data-text-rect="0 0 200 20">Quarterly revenue</div>
      <div id="ellipsis" style="overflow-x:hidden;overflow-y:hidden;text-overflow:ellipsis" data-rect="0 30 60 20" data-text-rect="0 30 200 20">Quarterly revenue</div>
      <div id="clamp" style="overflow-x:hidden;overflow-y:hidden;-webkit-line-clamp:1" data-rect="0 60 60 20" data-text-rect="0 60 60 40">Quarterly revenue</div>
      <div id="sr" style="overflow-x:hidden;overflow-y:hidden;color:#cccccc" data-rect="0 90 1 1" data-text-rect="0 90 100 20">Skip to content</div>
      <div id="clipped" style="overflow-x:hidden;overflow-y:hidden;clip:rect(0px, 0px, 0px, 0px)" data-rect="0 120 60 20" data-text-rect="0 120 200 20">Skip to content</div>
      <div style="overflow-x:hidden;overflow-y:hidden" data-rect="0 150 200 20">
        <div id="parked-right" data-rect="220 150 150 20" data-text-rect="220 150 150 20">Drawer link</div>
      </div>
      <div style="overflow-x:hidden;overflow-y:hidden" data-rect="300 180 200 20">
        <div id="parked-left" data-rect="130 180 150 20" data-text-rect="130 180 150 20">Drawer link</div>
      </div>
      <div style="overflow-y:hidden" data-rect="0 210 200 20">
        <div id="collapsed" data-rect="0 240 200 20" data-text-rect="0 240 200 20">Panel body</div>
      </div>
      <div style="overflow-y:hidden" data-rect="0 300 200 20">
        <div id="raised" data-rect="0 270 200 20" data-text-rect="0 270 200 20">Panel body</div>
      </div>
      <div id="card" style="overflow-y:hidden" data-rect="0 330 200 20">
        <div id="card-title" style="overflow-x:hidden;overflow-y:hidden;text-overflow:ellipsis" data-rect="0 340 200 20" data-text-rect="0 340 200 20">Card title</div>
      </div>
    `;
    const { clippedText, lowContrastText } = collectPageDiagnostics([]);
    expect(clippedText).toEqual([
      {
        nodeId: "cut",
        selector: "#cut",
        bounds: { x: 0, y: 0, width: 200, height: 20 },
        clippedBy: "#cut",
        clippedPx: { left: 0, right: 140, top: 0, bottom: 0 },
      },
      {
        nodeId: "card-title",
        selector: "#card-title",
        bounds: { x: 0, y: 340, width: 200, height: 20 },
        clippedBy: "#card",
        clippedPx: { left: 0, right: 0, top: 0, bottom: 10 },
      },
    ]);
    // A pixel-wide box is never read, so its color is not judged either.
    expect(lowContrastText).toEqual([]);
  });
});

describe("page diagnostics overflow", () => {
  useRenderedPage();

  it("reports visible overflow, not drawers parked outside a clipping ancestor", () => {
    document.body.innerHTML = `
      <div style="overflow-x:hidden" data-rect="0 0 200 20">
        <div id="parked" data-rect="220 0 150 20"></div>
        <div id="parked-left" data-rect="-170 0 150 20"></div>
        <div id="peek" data-rect="150 0 150 20"></div>
      </div>
      <div style="overflow-x:hidden;overflow-y:auto" data-rect="0 30 200 40">
        <div id="row" data-rect="0 30 320 10"></div>
      </div>
      <div style="overflow-x:auto;overflow-y:hidden" data-rect="0 80 200 40">
        <div id="strip" data-rect="0 80 320 10"></div>
      </div>
      <div id="full" data-rect="0 130 1015 10"></div>
    `;
    const { overflowingElements } = collectPageDiagnostics([]);
    expect(overflowingElements).toEqual([
      { selector: "#peek", overflowPx: 100, kind: "container" },
      { selector: "#row", overflowPx: 120, kind: "container" },
      { selector: "#full", overflowPx: 15, kind: "viewport-horizontal" },
    ]);
  });
});

describe("page diagnostics off-screen text", () => {
  useRenderedPage();
  afterEach(() => {
    Reflect.deleteProperty(window, "scrollX");
    Reflect.deleteProperty(window, "scrollY");
  });

  it("judges position in document coordinates on a scrolled page", () => {
    Object.defineProperty(window, "scrollX", {
      configurable: true,
      value: 500,
    });
    Object.defineProperty(window, "scrollY", {
      configurable: true,
      value: 1500,
    });
    document.body.innerHTML = `
      <span id="intro" data-rect="0 -1490 100 20">Above the fold</span>
      <span id="aside" data-rect="-450 0 100 20">Left of the fold</span>
      <span id="lost" data-rect="0 -1600 100 20">Lost label</span>
      <span id="lost-left" data-rect="-700 0 100 20">Lost aside</span>
    `;
    const { zeroSizeOrOffscreen } = collectPageDiagnostics([]);
    expect(zeroSizeOrOffscreen).toEqual([
      { selector: "#lost", reason: "off-screen" },
      { selector: "#lost-left", reason: "off-screen" },
    ]);
  });
});

describe("page diagnostics text over imagery", () => {
  useRenderedPage();

  it("reports text laid over imagery outside its ancestors as unmeasured", () => {
    document.body.innerHTML = `
      <div data-rect="0 0 400 120">
        <canvas data-rect="0 0 400 120"></canvas>
        <p id="headline" style="color:#eeeeee" data-rect="10 10 200 20">Hero headline</p>
      </div>
      <svg data-rect="0 200 400 120"></svg>
      <p id="badge" style="color:#eeeeee" data-rect="10 210 200 20">Over a drawing</p>
      <div style="background-image:linear-gradient(#000000, #ffffff)" data-rect="0 400 400 120"></div>
      <p id="banner" style="color:#eeeeee" data-rect="10 410 200 20">Over a gradient</p>
      <img data-rect="0 600 400 120">
      <p id="beside" style="color:#eeeeee" data-rect="0 721 200 20">Beside a photo</p>
      <div data-rect="0 800 400 120">
        <canvas data-rect="0 800 400 120"></canvas>
      </div>
      <div style="background-color:#ffffff" data-rect="0 900 200 40">
        <p id="card-text" style="color:#eeeeee" data-rect="10 905 180 20">On a white card</p>
      </div>
      <canvas data-rect="300 1000 100 40"></canvas>
      <h1 id="wide" style="color:#eeeeee" data-rect="0 1000 400 40" data-text-rect="0 1000 200 40">Beside a cutout</h1>
    `;
    const { lowContrastText, unmeasuredContrastText } = collectPageDiagnostics(
      [],
    );
    expect(unmeasuredContrastText).toEqual([
      {
        selector: "#headline",
        text: "Hero headline",
        reason: "background-image",
      },
      {
        selector: "#badge",
        text: "Over a drawing",
        reason: "background-image",
      },
      {
        selector: "#banner",
        text: "Over a gradient",
        reason: "background-image",
      },
    ]);
    expect(lowContrastText.map(({ selector }) => selector)).toEqual([
      "#beside",
      "#card-text",
      "#wide",
    ]);
  });
});
