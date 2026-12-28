export const DOCS_ORIGIN = "https://www.agent-native.com";

export function externalLinkProps(href: string, origin = DOCS_ORIGIN) {
  let url: URL;
  try {
    url = new URL(href, origin);
  } catch {
    return undefined;
  }
  if (
    (url.protocol === "https:" || url.protocol === "http:") &&
    url.origin !== origin
  ) {
    return { target: "_blank", rel: "noopener noreferrer" } as const;
  }
  return undefined;
}
