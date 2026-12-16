import {
  createContext,
  createElement,
  useEffect,
  useRef,
  type ComponentProps,
  type MouseEvent,
  type RefObject,
} from "react";

export function useInlineEmbedHeight(
  enabled: boolean,
  contentRef: RefObject<HTMLElement | null>,
  minContentHeight = 160,
) {
  useEffect(() => {
    const content = contentRef.current;
    if (!enabled || !content) return;

    let timeout: number;
    let lastHeight: number | undefined;
    const measure = () => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => {
        const height = Math.min(
          720,
          Math.max(
            minContentHeight,
            Math.ceil(content.getBoundingClientRect().height),
          ),
        );
        if (height === lastHeight) return;
        lastHeight = height;
        window.parent.postMessage(
          { type: "agent-native:inline-height", height },
          "*",
        );
      }, 50);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    measure();
    return () => {
      observer.disconnect();
      window.clearTimeout(timeout);
    };
  }, [enabled, contentRef, minContentHeight]);
}

export type InlineEmbedState = "ok" | "signed_out" | "gone" | "error";

export function useInlineEmbedState(
  enabled: boolean,
  state: InlineEmbedState | undefined,
) {
  useEffect(() => {
    if (!enabled || !state || window.parent === window) return;
    window.parent.postMessage(
      { type: "agent-native:inline-state", state },
      "*",
    );
  }, [enabled, state]);
}

export function isInlineEmbed(search: string | URLSearchParams) {
  const params =
    typeof search === "string" ? new URLSearchParams(search) : search;
  return params.get("inline") === "1";
}

export const InlineEmbedContext = createContext(false);

function openAppLinksInNewTab(event: MouseEvent) {
  const link =
    event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof HTMLAnchorElement) || link.target) return;
  if (link.origin !== window.location.origin) return;
  if (link.pathname.includes("/card/")) return;
  if (link.pathname === window.location.pathname && link.hash) return;
  event.preventDefault();
  event.stopPropagation();
  window.open(link.href, "_blank", "noopener");
}

export function InlineFrame({
  search,
  state,
  className,
  minContentHeight,
  children,
  ...props
}: ComponentProps<"main"> & {
  search: string;
  state?: InlineEmbedState | undefined;
  minContentHeight?: number | undefined;
}) {
  const inline = isInlineEmbed(search);
  const contentRef = useRef<HTMLDivElement>(null);
  useInlineEmbedHeight(inline, contentRef, minContentHeight);
  useInlineEmbedState(inline, state);
  return createElement(
    InlineEmbedContext.Provider,
    { value: inline },
    createElement(
      "main",
      {
        ...props,
        onClickCapture: inline ? openAppLinksInNewTab : undefined,
        className: [
          "agent-native-app-main h-dvh min-w-0 overflow-y-auto overscroll-contain",
          className,
        ]
          .filter(Boolean)
          .join(" "),
      },
      createElement("div", { ref: contentRef }, children),
    ),
  );
}
