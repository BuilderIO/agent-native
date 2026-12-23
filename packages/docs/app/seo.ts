import {
  AGENT_NATIVE_SOCIAL_IMAGE_PATH,
  defaultSocialImageMeta,
  withAgentNativeSocialImageCacheBuster,
  withDefaultSocialImage as coreWithDefaultSocialImage,
} from "@agent-native/core/shared";
import type { MetaDescriptor } from "react-router";

export const SITE_URL = "https://www.agent-native.com";
const DOCS_SOCIAL_IMAGE_ACCENT = "Agent-Native Docs";

const SOCIAL_IMAGE_ALT = "Open-source apps you can make your own.";

export const DEFAULT_SOCIAL_IMAGE = SITE_URL + "/agent-native-apps.png";

export function agentNativeSocialImageUrl(
  title: string,
  accentText?: string,
): string {
  const url = new URL(
    withAgentNativeSocialImageCacheBuster(AGENT_NATIVE_SOCIAL_IMAGE_PATH),
    SITE_URL,
  );
  url.searchParams.set("title", title);
  if (accentText) {
    url.searchParams.set("accentText", accentText);
  }
  return url.toString();
}

function hasMetaProperty(meta: MetaDescriptor[], property: string): boolean {
  return meta.some((item) => "property" in item && item.property === property);
}

function titleFrom(meta: MetaDescriptor[]): string | undefined {
  const entry = meta.find((item) => "title" in item);
  return entry && "title" in entry ? (entry.title as string) : undefined;
}

function descriptionFrom(meta: MetaDescriptor[]): string | undefined {
  const entry = meta.find(
    (item) => "name" in item && item.name === "description",
  );
  return entry && "content" in entry ? (entry.content as string) : undefined;
}

export function withDefaultSocialImage(
  meta: MetaDescriptor[],
  image = DEFAULT_SOCIAL_IMAGE,
): MetaDescriptor[] {
  const withOgText: MetaDescriptor[] = [...meta];

  if (!hasMetaProperty(meta, "og:title")) {
    const title = titleFrom(meta);
    if (title) withOgText.push({ property: "og:title", content: title });
  }

  if (!hasMetaProperty(meta, "og:description")) {
    const description = descriptionFrom(meta);
    if (description) {
      withOgText.push({ property: "og:description", content: description });
    }
  }

  if (!hasMetaProperty(meta, "og:type")) {
    withOgText.push({ property: "og:type", content: "website" });
  }

  if (
    image === DEFAULT_SOCIAL_IMAGE &&
    !hasMetaProperty(meta, "og:image") &&
    !meta.some(
      (item) =>
        "name" in item &&
        (item.name === "twitter:image" || item.name === "twitter:card"),
    )
  ) {
    return [...withOgText, ...defaultSocialImageMeta(image, SOCIAL_IMAGE_ALT)];
  }

  return coreWithDefaultSocialImage(
    withOgText as any,
    image,
  ) as MetaDescriptor[];
}

/** Guides without a sharing card of their own. They get the site’s default one. */
const guidesWithoutCard: readonly string[] = [
  "after-effects",
  "amplitude",
  "apple-notes",
  "autocad",
  "chatgpt",
  "cursor",
  "dropbox",
  "gmail",
  "google-calendar",
  "google-chrome",
  "google-docs",
  "google-photos",
  "google-sheets",
  "indesign",
  "lightroom",
  "loom",
  "midjourney",
  "notion",
  "onenote",
  "pitch",
  "powerpoint",
  "solidworks",
  "substance-3d-designer",
  "superhuman",
  "vs-code",
  "warp",
  "word",
];

/** The page’s own card, or nothing, so that withDefaultSocialImage adds the default. */
export function storeSocialImageMeta(
  key: string,
  title: string,
): MetaDescriptor[] {
  if (guidesWithoutCard.includes(key)) return [];
  const image = SITE_URL + "/store-preview/social/" + key + ".jpg?v=3";
  return [
    { property: "og:image", content: image },
    { property: "og:image:secure_url", content: image },
    { property: "og:image:type", content: "image/jpeg" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: title },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: title },
    { name: "twitter:card", content: "summary_large_image" },
  ];
}

export function withTemplateSocialImage(
  meta: MetaDescriptor[],
  templateName: string,
): MetaDescriptor[] {
  return withDefaultSocialImage(
    meta,
    agentNativeSocialImageUrl(`Agent-Native ${templateName}`),
  );
}

export function withDocsSocialImage(
  meta: MetaDescriptor[],
  docTitle: string,
): MetaDescriptor[] {
  return withDefaultSocialImage(
    meta,
    agentNativeSocialImageUrl(docTitle, DOCS_SOCIAL_IMAGE_ACCENT),
  );
}
