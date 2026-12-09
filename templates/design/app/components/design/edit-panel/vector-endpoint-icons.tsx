import type { VectorEndpointStyle } from "@shared/vector-endpoints";

const FILLED: Partial<Record<VectorEndpointStyle, string>> = {
  triangle: "M9 4.5L14 8L9 11.5Z",
  "reversed-triangle": "M14 4.5L9 8L14 11.5Z",
  diamond: "M11 4.5L14 8L11 11.5L8 8Z",
  square: "M10 5.5H14V10.5H10Z",
};

export function VectorEndpointIcon({
  style,
  side,
}: {
  style: VectorEndpointStyle;
  side: "start" | "end";
}) {
  const lineEnd = style === "none" ? 14 : 10;
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
      style={side === "start" ? { transform: "scaleX(-1)" } : undefined}
    >
      <path d={`M2 8H${lineEnd}`} stroke="currentColor" strokeWidth="1.5" />
      {FILLED[style] ? <path d={FILLED[style]} fill="currentColor" /> : null}
      {style === "round" ? (
        <circle cx="12" cy="8" r="2.25" fill="currentColor" />
      ) : null}
      {style === "circle" ? (
        <circle
          cx="11.5"
          cy="8"
          r="3"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      ) : null}
      {style === "line" ? (
        <path
          d="M10 4.5L14 8L10 11.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
    </svg>
  );
}
