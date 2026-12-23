import { SITE_URL } from "../seo";

// Only the current URL crosses the loader boundary. Local dev can start before prebuild.
const manifest = Object.values(
  import.meta.glob<Record<string, string>>(
    "../../.generated/social-cards.json",
    { eager: true, import: "default" },
  ),
).at(0);
export function socialCard(path: string) {
  const image = manifest?.[path];
  return image ? new URL(image, SITE_URL).href : undefined;
}
