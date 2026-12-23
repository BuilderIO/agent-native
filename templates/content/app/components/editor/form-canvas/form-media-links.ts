import type { ContentFormMediaLink } from "@shared/form-link-canvas";
import { createContext, useContext } from "react";

export const FormMediaLinksContext = createContext<ReadonlyMap<string, string>>(
  new Map(),
);

export function formMediaLinks(
  links: readonly ContentFormMediaLink[],
): ReadonlyMap<string, string> {
  return new Map(links.map((link) => [link.src, link.url] as const));
}

export function useFormMediaSrc(src: string): string {
  return useContext(FormMediaLinksContext).get(src) ?? src;
}
