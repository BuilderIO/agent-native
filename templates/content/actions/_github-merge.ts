import { rebaseBodyEdit } from "../shared/body-rebase.js";
import { nfmToDoc } from "../shared/nfm.js";

export function mergeValue<T>(
  base: T,
  current: T,
  incoming: T,
): { value: T } | null {
  if (current === base) return { value: incoming };
  if (incoming === base || incoming === current) return { value: current };
  return null;
}

export function sameBody(a: string, b: string): boolean {
  return (
    a === b ||
    JSON.stringify(nfmToDoc(a).content) === JSON.stringify(nfmToDoc(b).content)
  );
}

export function mergeBody(
  base: string,
  current: string,
  incoming: string,
): string | null {
  if (current === base) return incoming;
  if (incoming === base || incoming === current) return current;
  return rebaseBodyEdit(base, incoming, current);
}
