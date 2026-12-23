import { SITE_URL } from "../seo";

// Only the current URL crosses the loader boundary. Local dev can start before prebuild.
const [manifest] = Object.values(
  import.meta.glob<Record<string, string>>(
    "../../.generated/social-cards.json",
    { eager: true, import: "default" },
  ),
);
export function socialCard(path: string) {
  const image = manifest?.[path];
  if (!image) {
    if (import.meta.env.DEV && !manifest) return undefined;
    throw new Error("Missing generated social card for " + path);
  }
  return new URL(image, SITE_URL).href;
}
