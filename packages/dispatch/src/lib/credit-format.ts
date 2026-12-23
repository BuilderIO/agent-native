export function formatCredits(credits: number): string {
  if (!Number.isFinite(credits) || credits === 0) return "0 credits";
  const maximumFractionDigits = credits < 1 ? 3 : credits < 10 ? 2 : 1;
  const value = credits.toLocaleString(undefined, {
    maximumFractionDigits,
  });
  return `${value} ${credits === 1 ? "credit" : "credits"}`;
}

/**
 * A chart axis label. Recharts wraps tick text at ordinary spaces to fit the
 * axis width, stacking "0" over "credits"; a no-break space keeps one line.
 */
export function formatCreditsAxisTick(credits: number): string {
  return formatCredits(credits).replace(" ", "\u00a0");
}
