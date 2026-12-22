import { useT } from "@agent-native/core/client/i18n";

import { LogoMark } from "../website-redesign/ds/logo-mark";

const MANUAL_STEPS = [
  ["clone", 39, 100, 0],
  ["setUp", 95, 29, -7],
  ["edit", 162, 85, -14],
  ["build", 238, 31, 7],
  ["debug", 117, 165, 8],
  ["rebuild", 241, 162, -9],
  ["update", 312, 100, 0],
] as const;
const DIRECT_STEPS = ["pick", "prompt", "use"] as const;

const KNOT = [
  32, 100, 64, 100, 89, 100, 170, 100, 153, 19, 95, 29, 36, 40, 41, 131, 162,
  85, 228, 60, 159, -5, 125, 61, 84, 141, 265, 151, 257, 69, 251, 6, 171, 24,
  177, 75, 186, 163, 318, 63, 245, 34, 181, 10, 177, 179, 117, 165, 42, 147,
  102, 76, 182, 133, 246, 179, 234, 30, 142, 58, 83, 76, 194, 204, 262, 152,
  316, 111, 206, 33, 197, 117, 188, 199, 341, 127, 269, 86, 247, 74, 196, 100,
  277, 100, 299, 100, 337, 100, 360, 100,
];
const STRANDS = Array.from({ length: 5 }, (_, index) => {
  const strand = index - 2;
  const points = KNOT.map((value, i) =>
    i < 4 || i >= KNOT.length - 8
      ? value
      : (value + strand * 2.1 * Math.sin((i + 2) * 1.724)).toFixed(1),
  );
  return {
    d: `M0 100C${points.join(" ")}`,
    opacity: 1 - Math.abs(strand) * 0.18,
  };
});

function Ends() {
  const t = useT();
  return (
    <>
      <span className="home-route-end">{t("desktopHome.routeStart")}</span>
      <span className="home-route-end">{t("desktopHome.routeEnd")}</span>
    </>
  );
}

export function ManualRoute() {
  const t = useT();
  return (
    <figure className="home-route">
      <figcaption>{t("desktopHome.onYourOwn")}</figcaption>
      <div className="home-route-path" data-tangle>
        <span className="home-route-line" aria-hidden="true" />
        <div className="home-route-knot">
          <svg
            viewBox="0 0 360 200"
            preserveAspectRatio="none"
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
          >
            {STRANDS.map((strand) => (
              <path
                key={strand.d}
                d={strand.d}
                opacity={strand.opacity}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          <ol>
            {MANUAL_STEPS.map(([key, x, y, angle]) => (
              <li
                key={key}
                style={{
                  left: `${x / 3.6}%`,
                  top: `${y / 2}%`,
                  rotate: `${angle}deg`,
                }}
              >
                {t(`desktopHome.${key}`)}
              </li>
            ))}
          </ol>
        </div>
        <Ends />
      </div>
    </figure>
  );
}

export function DirectRoute() {
  const t = useT();
  const [before, after] = t("desktopHome.withAgentNative").split(
    "Agent-Native",
  );
  return (
    <figure className="home-route">
      <figcaption>
        {before}
        <span className="inline-flex items-center gap-[5px] whitespace-nowrap">
          <LogoMark className="home-route-mark" />
          Agent-Native
        </span>
        {after}
      </figcaption>
      <div className="home-route-path">
        <span className="home-route-line" aria-hidden="true" />
        <ol>
          {DIRECT_STEPS.map((key) => (
            <li key={key}>{t(`desktopHome.${key}`)}</li>
          ))}
        </ol>
        <Ends />
      </div>
    </figure>
  );
}
