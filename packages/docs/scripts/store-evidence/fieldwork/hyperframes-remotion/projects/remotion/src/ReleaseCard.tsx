import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { z } from "zod";

export const ReleaseCardSchema = z.object({
  version: z.string(),
  headline: z.string(),
  subtitle: z.string(),
  latency: z.string(),
  latencySub: z.string(),
  metricStartSec: z.number(),
  metricStaggerSec: z.number(),
  rolloutOffsetSec: z.number(),
});

export type ReleaseCardProps = z.infer<typeof ReleaseCardSchema>;

export const defaultReleaseCardProps: ReleaseCardProps = {
  version: "v4.2",
  headline: "Zero-downtime rollouts",
  subtitle: "Edge traffic shifts automatically as health checks pass.",
  latency: "38 ms",
  latencySub: "Down from 64 ms in v4.1",
  metricStartSec: 1.6,
  metricStaggerSec: 0.25,
  rolloutOffsetSec: 1.0,
};

function fadeSlide(
  frame: number,
  fps: number,
  startSec: number,
  durSec: number,
  fromY: number,
) {
  const start = Math.round(startSec * fps);
  const end = Math.round((startSec + durSec) * fps);
  const progress = interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return {
    opacity: progress,
    transform: `translateY(${(1 - progress) * fromY}px)`,
  };
}

export const ReleaseCard: React.FC<ReleaseCardProps> = ({
  version,
  headline,
  subtitle,
  latency,
  latencySub,
  metricStartSec,
  metricStaggerSec,
  rolloutOffsetSec,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  const dividerScale = interpolate(
    frame,
    [Math.round(1.3 * fps), Math.round(1.85 * fps)],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    },
  );

  const rolloutStartSec = metricStartSec + rolloutOffsetSec;
  const barStart = Math.round((rolloutStartSec + 0.2) * fps);
  const barEnd = Math.round((rolloutStartSec + 2.6) * fps);
  const barProgress = interpolate(frame, [barStart, barEnd], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.quad),
  });
  const pct = Math.round(barProgress * 100);

  const stageColor = (activeAt: number, doneAt: number) =>
    pct >= doneAt ? "#34d399" : pct >= activeAt ? "#f4f6fa" : "#8b95a7";

  const metrics = [
    { label: "Uptime", value: "99.98%", sub: "Last 90 days across 18 regions" },
    { label: "p95 Edge Latency", value: latency, sub: latencySub },
    { label: "Dropped Requests", value: "0", sub: "14.2M deploys verified" },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#090b10",
        color: "#f4f6fa",
        fontFamily: "Inter, Liberation Sans, DejaVu Sans, sans-serif",
        padding: isVertical ? "64px 48px" : "56px 64px",
        display: "flex",
        flexDirection: "column",
        justifyContent: isVertical ? "flex-start" : "space-between",
        gap: isVertical ? 32 : 0,
        backgroundImage:
          "radial-gradient(640px 320px at 78% 0%, rgba(56, 189, 248, 0.12), transparent 70%), linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 48px 48px, 48px 48px",
        WebkitFontSmoothing: "antialiased",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          ...fadeSlide(frame, fps, 0.2, 0.45, -12),
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: 15,
            fontWeight: 600,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: "#8b95a7",
          }}
        >
          <span
            style={{
              width: 26,
              height: 26,
              borderRadius: 7,
              background: "linear-gradient(135deg, #38bdf8, #2563eb)",
              display: "grid",
              placeItems: "center",
            }}
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <path d="M8 2L14 13H2L8 2Z" fill="#090B10" />
            </svg>
          </span>
          <span>Beacon Deploy</span>
        </div>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 9,
            padding: "8px 16px",
            borderRadius: 999,
            border: "1px solid rgba(255, 255, 255, 0.09)",
            background: "rgba(17, 21, 32, 0.85)",
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: "#34d399",
              boxShadow: "0 0 12px rgba(52, 211, 153, 0.65)",
            }}
          />
          <span>{version} · Production</span>
        </div>
      </div>

      <div style={{ marginTop: isVertical ? 0 : 12 }}>
        <h1
          style={{
            margin: 0,
            fontFamily: "Inter, Liberation Sans, sans-serif",
            fontSize: isVertical ? 64 : 68,
            fontWeight: 600,
            lineHeight: 1.04,
            letterSpacing: "-0.04em",
            ...fadeSlide(frame, fps, 0.5, 0.65, 20),
          }}
        >
          {headline}
        </h1>
        <p
          style={{
            margin: "14px 0 0",
            fontSize: isVertical ? 24 : 22,
            lineHeight: 1.4,
            color: "#8b95a7",
            maxWidth: 720,
            ...fadeSlide(frame, fps, 0.8, 0.55, 14),
          }}
        >
          {subtitle}
        </p>
      </div>

      <div
        style={{
          height: 1,
          width: "100%",
          background:
            "linear-gradient(90deg, rgba(56, 189, 248, 0.55), rgba(255, 255, 255, 0.09) 60%, transparent)",
          transformOrigin: "left center",
          transform: `scaleX(${dividerScale})`,
        }}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: isVertical ? "1fr" : "repeat(3, minmax(0, 1fr))",
          gap: isVertical ? 18 : 20,
        }}
      >
        {metrics.map((metric, idx) => (
          <div
            key={metric.label}
            style={{
              borderRadius: 16,
              border: "1px solid rgba(255, 255, 255, 0.09)",
              background: "rgba(17, 21, 32, 0.9)",
              padding: isVertical ? "28px 30px" : "24px 26px",
              display: "flex",
              flexDirection: "column",
              gap: 8,
              ...fadeSlide(
                frame,
                fps,
                metricStartSec + idx * metricStaggerSec,
                0.55,
                22,
              ),
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 500, color: "#8b95a7" }}>
              {metric.label}
            </span>
            <span
              style={{
                fontFamily: "Inter, Liberation Sans, sans-serif",
                fontSize: isVertical ? 54 : 46,
                fontWeight: 600,
                letterSpacing: "-0.03em",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {metric.value}
            </span>
            <span style={{ fontSize: 14, color: "#8b95a7" }}>{metric.sub}</span>
          </div>
        ))}
      </div>

      <div
        style={{
          marginTop: isVertical ? "auto" : 0,
          borderRadius: 16,
          border: "1px solid rgba(255, 255, 255, 0.09)",
          background: "rgba(17, 21, 32, 0.85)",
          padding: isVertical ? "24px 26px" : "20px 26px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
          ...fadeSlide(frame, fps, rolloutStartSec, 0.45, 16),
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 15,
          }}
        >
          <div
            style={{
              display: "flex",
              gap: isVertical ? 14 : 20,
              fontSize: isVertical ? 13 : 14,
            }}
          >
            <span
              style={{
                color: stageColor(1, 30),
                fontWeight: pct > 0 ? 500 : 400,
              }}
            >
              1. Build
            </span>
            <span
              style={{
                color: stageColor(30, 70),
                fontWeight: pct >= 30 ? 500 : 400,
              }}
            >
              2. Canary 10%
            </span>
            <span
              style={{
                color: stageColor(70, 100),
                fontWeight: pct >= 70 ? 500 : 400,
              }}
            >
              3. Global 100%
            </span>
          </div>
          <span
            style={{
              fontFamily: "Liberation Mono, DejaVu Sans Mono, monospace",
              fontSize: 15,
              fontWeight: 600,
              color: pct === 100 ? "#34d399" : "#38bdf8",
            }}
          >
            {pct === 100 ? "All 18 edge regions live" : `${pct}%`}
          </span>
        </div>
        <div
          style={{
            height: 8,
            width: "100%",
            borderRadius: 999,
            background: "rgba(255, 255, 255, 0.08)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: "100%",
              borderRadius: 999,
              background: "linear-gradient(90deg, #38bdf8, #34d399)",
              transformOrigin: "left center",
              transform: `scaleX(${barProgress})`,
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};
