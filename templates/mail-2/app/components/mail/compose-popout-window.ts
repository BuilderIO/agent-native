export const COMPOSE_POPOUT_PARAM = "popout";
export const COMPOSE_POPOUT_MESSAGE_PARAM = "composeMessage";

/** Query params the composer window keeps from the page it was opened from. */
const COMPOSER_CONTEXT_PARAMS = ["account", "split"] as const;

/** The composer modes a pop-out window can open in. */
export type ComposePopoutMode = "reply" | "reply-all" | "forward";

type ComposePopoutRequest = {
  threadId?: string | null;
  messageId?: string;
  mode?: ComposePopoutMode;
};

export function composePopoutUrl(
  href: string,
  request: ComposePopoutRequest = {},
): string {
  const source = new URL(href);
  const url = new URL(`${source.origin}${source.pathname}`);
  for (const key of COMPOSER_CONTEXT_PARAMS) {
    const value = source.searchParams.get(key);
    if (value) url.searchParams.set(key, value);
  }
  url.searchParams.set(COMPOSE_POPOUT_PARAM, "1");
  if (request.threadId) url.searchParams.set("thread", request.threadId);
  const mode = request.mode;
  if (request.threadId && mode && source.searchParams.get("compose") !== "1") {
    url.searchParams.set("composeMode", mode);
    if (request.messageId)
      url.searchParams.set(COMPOSE_POPOUT_MESSAGE_PARAM, request.messageId);
  } else {
    url.searchParams.set("compose", "1");
  }
  return url.toString();
}

export function openComposePopoutWindow(
  request: ComposePopoutRequest = {},
): void {
  if (typeof window === "undefined") return;
  window.open(
    composePopoutUrl(window.location.href, request),
    "_blank",
    "noopener",
  );
}

export function isComposePopoutWindow(href?: string): boolean {
  if (typeof window === "undefined") return false;
  const candidate = href ?? window.location.href;
  if (!URL.canParse(candidate)) return false;
  return new URL(candidate).searchParams.get(COMPOSE_POPOUT_PARAM) === "1";
}

export function popInDraft(): void {
  if (!isComposePopoutWindow()) return;
  window.close();
}
