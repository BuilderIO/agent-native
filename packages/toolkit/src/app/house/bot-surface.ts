export type BotSurface<Scope> = {
  privateActions: readonly string[];
  allowedActions: (scope: Scope) => readonly string[];
  parse: (value: unknown) => Scope | null;
};

type SurfaceDetails = {
  availableActionNames: readonly string[];
  actionScope?: unknown;
};

export function botActionSurface<
  Scope extends Record<string, unknown> & { kind: string },
>(surface: BotSurface<Scope>, details: SurfaceDetails) {
  const scope = surface.parse(details.actionScope);
  if (!scope) return null;
  const allowedActionNames = [...surface.allowedActions(scope)];
  const missing = allowedActionNames.filter(
    (name) => !details.availableActionNames.includes(name),
  );
  if (missing.length > 0)
    throw new Error(`Bot actions unavailable: ${missing.join(", ")}`);
  return { allowedActionNames, actionScope: scope };
}
