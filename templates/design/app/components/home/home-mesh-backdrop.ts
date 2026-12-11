declare const GPUBufferUsage: Readonly<{ UNIFORM: number; COPY_DST: number }>;

const SHADER = `
struct Uniforms {
  res: vec2f,
  time: f32,
  movement: f32,
  softness: f32,
  detail: f32,
  pad: vec2f,
  colors: array<vec4f, 5>,
};
@group(0) @binding(0) var<uniform> u: Uniforms;

@vertex
fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  var p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  return vec4f(p[i], 0.0, 1.0);
}

// Colors travel as OKLab, so blends stay perceptually even.
fn oklabToSrgb(c: vec3f) -> vec3f {
  let l_ = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  let m_ = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  let s_ = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  let l = l_ * l_ * l_;
  let m = m_ * m_ * m_;
  let s = s_ * s_ * s_;
  let lin = vec3f(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  );
  let clamped = clamp(lin, vec3f(0.0), vec3f(1.0));
  let low = clamped * 12.92;
  let high = 1.055 * pow(clamped, vec3f(1.0 / 2.4)) - 0.055;
  return select(high, low, clamped <= vec3f(0.0031308));
}

fn hash12(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

@fragment
fn fs(@builtin(position) frag: vec4f) -> @location(0) vec4f {
  let aspect = u.res.x / max(u.res.y, 1.0);
  let uv = frag.xy / u.res;
  let q = (uv - 0.5) * vec2f(aspect, 1.0);
  let phase = u.time * u.movement;
  var centers = array<vec2f, 4>(
    vec2f(0.50, 0.02), vec2f(0.16, 0.34),
    vec2f(0.84, 0.34), vec2f(0.50, 0.90)
  );
  var color = vec3f(0.0);
  var total = 0.0;
  for (var i = 0u; i < 4u; i += 1u) {
    let fi = f32(i);
    let offset = fi * 1.7;
    let deform = vec2f(
      sin(phase * (0.68 + fi * 0.035) + offset),
      cos(phase * (0.54 + fi * 0.045) + offset * 1.3)
    ) * u.softness;
    let anchor = (centers[i] + deform - 0.5) * vec2f(aspect, 1.0);
    let w = 1.0 / pow(length(q - anchor) + 0.02, u.detail * 0.55);
    color += u.colors[i].rgb * w;
    total += w;
  }
  let mesh = color / max(total, 0.00001);
  // The fade into the page happens here, so the dither below covers it too.
  let fade = smoothstep(0.42, 1.0, uv.y);
  let lab = mix(mesh, u.colors[4].rgb, fade);
  // Triangular-distributed noise of one 8-bit step hides the banding of a slow gradient.
  let noise = (hash12(frag.xy) + hash12(frag.xy + vec2f(17.3, 91.7)) - 1.0) / 255.0;
  return vec4f(oklabToSrgb(lab) + vec3f(noise), 1.0);
}
`;

const PALETTE_VARIABLES = [
  "--mesh-a",
  "--mesh-b",
  "--mesh-c",
  "--mesh-d",
  "--mesh-page",
];
const FRAME_INTERVAL_MS = 33;
const RENDER_SCALE = 1;
const MAX_SIDE = 2400;
const STILL_FRAME_SECONDS = 4;

export interface MeshBackdropOptions {
  movement?: number;
  softness?: number;
  detail?: number;
}

const OKLAB = /^oklab\(\s*([-\d.e]+)(%?)\s+([-\d.e]+)\s+([-\d.e]+)/i;

function srgbToOklab(
  r: number,
  g: number,
  b: number,
): [number, number, number] {
  const lin = (v: number) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const [lr, lg, lb] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(
    0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb,
  );
  const m = Math.cbrt(
    0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb,
  );
  const s = Math.cbrt(
    0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb,
  );
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function resolvePalette(host: HTMLElement): number[] {
  const probe = document.createElement("span");
  probe.style.cssText =
    "position:absolute;visibility:hidden;pointer-events:none";
  host.appendChild(probe);
  const pixel = document.createElement("canvas");
  pixel.width = pixel.height = 1;
  const context = pixel.getContext("2d", { willReadFrequently: true });
  const colors: number[] = [];
  for (const name of PALETTE_VARIABLES) {
    probe.style.color = `var(${name})`;
    const resolved = getComputedStyle(probe).color;
    const lab = OKLAB.exec(resolved);
    if (lab) {
      const lightness = Number(lab[1]) / (lab[2] === "%" ? 100 : 1);
      colors.push(lightness, Number(lab[3]), Number(lab[4]), 1);
    } else if (context) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = resolved;
      context.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
      colors.push(...srgbToOklab(r / 255, g / 255, b / 255), 1);
    } else {
      colors.push(1, 0, 0, 1);
    }
  }
  probe.remove();
  return colors;
}

export async function startMeshBackdrop(
  host: HTMLElement,
  canvas: HTMLCanvasElement,
  options: MeshBackdropOptions = {},
): Promise<(() => void) | null> {
  if (!("gpu" in navigator)) return null;
  const gpu = navigator.gpu;
  const adapter = await gpu.requestAdapter();
  if (!adapter) return null;
  const device = await adapter.requestDevice();
  const context = canvas.getContext("webgpu") as GPUCanvasContext | null;
  if (!context) {
    device.destroy();
    return null;
  }
  const format = gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: "opaque" });

  const module = device.createShaderModule({ code: SHADER });
  const pipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: { module, entryPoint: "vs" },
    fragment: { module, entryPoint: "fs", targets: [{ format }] },
    primitive: { topology: "triangle-list" },
  });
  const uniforms = new Float32Array(28);
  const buffer = device.createBuffer({
    size: uniforms.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const bindGroup = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer } }],
  });

  uniforms[3] = options.movement ?? 0.15;
  uniforms[4] = options.softness ?? 0.12;
  uniforms[5] = options.detail ?? 4;
  uniforms.set(resolvePalette(host), 8);

  let time = STILL_FRAME_SECONDS;
  const draw = () => {
    uniforms[2] = time;
    device.queue.writeBuffer(buffer, 0, uniforms);
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: context.getCurrentTexture().createView(),
          loadOp: "clear",
          storeOp: "store",
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
        },
      ],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.draw(3);
    pass.end();
    device.queue.submit([encoder.finish()]);
  };

  const resize = () => {
    const rect = host.getBoundingClientRect();
    const width = Math.min(
      MAX_SIDE,
      Math.max(1, Math.round(rect.width * RENDER_SCALE)),
    );
    const height = Math.min(
      MAX_SIDE,
      Math.max(1, Math.round(rect.height * RENDER_SCALE)),
    );
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    uniforms[0] = width;
    uniforms[1] = height;
  };

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible = true;
  let raf = 0;
  let last = 0;
  let disposed = false;

  const animating = () =>
    !reducedMotion.matches && visible && !document.hidden && !disposed;
  const frame = (now: number) => {
    raf = 0;
    if (!animating()) return;
    raf = requestAnimationFrame(frame);
    if (now - last < FRAME_INTERVAL_MS) return;
    last = now;
    time = now / 1000;
    draw();
  };
  const sync = () => {
    if (animating() && raf === 0) raf = requestAnimationFrame(frame);
    if (!animating() && raf !== 0) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (!animating() && !disposed) draw();
  };

  const resizeObserver = new ResizeObserver(() => {
    resize();
    if (!animating()) draw();
  });
  const intersection = new IntersectionObserver((entries) => {
    for (const entry of entries) visible = entry.isIntersecting;
    sync();
  });
  const themeObserver = new MutationObserver(() => {
    uniforms.set(resolvePalette(host), 8);
    if (!animating()) draw();
  });
  resizeObserver.observe(host);
  intersection.observe(host);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme", "style"],
  });
  document.addEventListener("visibilitychange", sync);
  reducedMotion.addEventListener("change", sync);

  resize();
  draw();
  sync();

  return () => {
    disposed = true;
    if (raf !== 0) cancelAnimationFrame(raf);
    resizeObserver.disconnect();
    intersection.disconnect();
    themeObserver.disconnect();
    document.removeEventListener("visibilitychange", sync);
    reducedMotion.removeEventListener("change", sync);
    buffer.destroy();
    device.destroy();
  };
}
