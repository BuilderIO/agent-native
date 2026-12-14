import { appApiPath } from "@agent-native/core/client/api-path";
import type { IconValue } from "@agent-native/core/icons";
import { AGENT_ACCESS_PARAM } from "@agent-native/core/shared";
import {
  PRIVATE_MEDIA_LINK_ONLY_PARAM,
  privateMediaIdFromSrc,
  privateMediaPath,
} from "@shared/private-media";
import { createContext, useContext } from "react";

type ImageIcon = Extract<IconValue, { kind: "image" }>;

/**
 * What a page shown in a chat may load. Whoever frames the view supplies its
 * page, so each source is checked before a block loads it: a picture on
 * another site loads from there, and one of Content's private images loads
 * only by its own unexpired agent link, read by that link alone. Anything
 * else, such as a path on Content's own origin, loads nothing and shows the
 * block's placeholder.
 */
export interface ChatMedia {
  /** Where a block loads stored media from, or null to show its placeholder. */
  src: (src: string) => string | null;
  /** Where an image icon loads from, or undefined to leave it out. */
  iconUrl: (image: ImageIcon) => string | undefined;
}

export const ChatMediaContext = createContext<ChatMedia | null>(null);

/** The chat's media rules, or null outside a page shown in a chat. */
export function useChatMedia(): ChatMedia | null {
  return useContext(ChatMediaContext);
}

export function chatMedia({
  links,
  expiresAt,
  pageUrl = window.location.href,
  now = Date.now,
}: {
  links: readonly { src: string; url: string }[];
  /** When the links stop working; without it, none is used. */
  expiresAt: string | undefined;
  pageUrl?: string;
  now?: () => number;
}): ChatMedia {
  const onApp = (path: string) => new URL(appApiPath(path), pageUrl);
  const ownOrigins = new Set([new URL(pageUrl).origin, onApp("/").origin]);
  const linkFor = new Map(links.map(({ src, url }) => [src, url] as const));
  const expires = expiresAt ? Date.parse(expiresAt) : Number.NaN;

  function elsewhere(value: string): string | null {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return null;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return ownOrigins.has(url.origin) ? null : url.href;
  }

  function privateMedia(id: string, src: string): string | null {
    if (!(expires > now())) return null;
    const link = linkFor.get(src);
    if (!link) return null;
    const own = onApp(privateMediaPath(id));
    let given: URL;
    try {
      given = new URL(link);
    } catch {
      return null;
    }
    if (given.origin !== own.origin || given.pathname !== own.pathname)
      return null;
    const token = given.searchParams.get(AGENT_ACCESS_PARAM);
    if (!token) return null;
    own.search = new URLSearchParams({
      [AGENT_ACCESS_PARAM]: token,
      bytes: "1",
      [PRIVATE_MEDIA_LINK_ONLY_PARAM]: "1",
    }).toString();
    return own.href;
  }

  return {
    src: (src) => {
      const id = privateMediaIdFromSrc(src);
      return id ? privateMedia(id, src) : elsewhere(src);
    },
    iconUrl: (image) => {
      if (image.authority !== "url" && image.authority !== "notion")
        return undefined;
      return elsewhere(image.assetId) ?? undefined;
    },
  };
}
