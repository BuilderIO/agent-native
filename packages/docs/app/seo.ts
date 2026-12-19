import {
  AGENT_NATIVE_SOCIAL_IMAGE_PATH,
  defaultSocialImageMeta,
  withAgentNativeSocialImageCacheBuster,
  withDefaultSocialImage as coreWithDefaultSocialImage,
} from "@agent-native/core/shared";
import type { MetaDescriptor } from "react-router";

import enUS from "./i18n/en-US";

export const SITE_URL = "https://www.agent-native.com";
const DOCS_SOCIAL_IMAGE_ACCENT = "Agent-Native Docs";

export const HERO_LINE = enUS.desktopHome.title.replace(
  "{{word}}",
  enUS.desktopHome.word,
);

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
    return [...withOgText, ...defaultSocialImageMeta(image, HERO_LINE)];
  }

  return coreWithDefaultSocialImage(
    withOgText as any,
    image,
  ) as MetaDescriptor[];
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
