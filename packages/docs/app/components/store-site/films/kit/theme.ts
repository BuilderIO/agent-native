import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/inter";

// Dark brand tokens from packages/docs/app/components/website-redesign/tokens.css.
// Cyan is reserved for the agent: anything the agent does, touches, or sends.
export const C = {
  page: "#0a0a0a",
  raised: "#0f0f0f",
  prominent: "#1a1a1a",
  elevated: "#2e2e2e",
  agentPanel: "#00161b",
  border: "#1a1a1a",
  borderStrong: "#2e2e2e",
  text: "#faf9f5",
  text2: "#aeadac",
  muted: "#5e5e5e",
  faint: "#3d3d3d",
  cyan: "#01c8f1",
  cyanHot: "#00dff6",
  cyanGlow: "#01c8f166",
  cyanSoft: "#bef0f5",
} as const;

export const FONT = {
  sans: '"Geist Variable", system-ui, sans-serif',
  mono: '"Geist Mono Variable", ui-monospace, monospace',
  product: '"Inter Variable", Inter, system-ui, sans-serif',
} as const;

export const DISPLAY = {
  fontFamily: FONT.sans,
  fontWeight: 500,
  letterSpacing: "-0.02em",
  lineHeight: 1.05,
  color: C.text,
} as const;

export const FPS = 30;
export const W = 1920;
export const H = 1080;
