import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { ScrollArea } from "@agent-native/toolkit/ui/base-ui/scroll-area";
import { cn } from "@agent-native/toolkit/utils";
import { IconChevronDown } from "@tabler/icons-react";
import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const EDGE_THRESHOLD = 8;
const PREVIOUS_MESSAGE_PEEK = 64;

export function MessageScroller({
  children,
  timelineClassName,
}: {
  children: ReactNode;
  timelineClassName?: string;
}) {
  const t = useT();
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<"bottom" | "free" | HTMLElement>("bottom");
  const lastMessageRef = useRef<Element | null>(null);
  const lastScrollTopRef = useRef(0);
  const [hasContentAbove, setHasContentAbove] = useState(false);
  const [hasContentBelow, setHasContentBelow] = useState(false);

  const alignContent = useCallback(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    const spacer = spacerRef.current;
    if (!viewport || !content || !spacer) return;

    const mode = modeRef.current;
    if (mode instanceof HTMLElement && content.contains(mode)) {
      const viewportTop = viewport.getBoundingClientRect().top;
      const anchorTop = Math.max(
        0,
        mode.getBoundingClientRect().top -
          viewportTop +
          viewport.scrollTop -
          PREVIOUS_MESSAGE_PEEK,
      );
      const contentEnd =
        content.getBoundingClientRect().bottom -
        viewportTop +
        viewport.scrollTop;
      const padding = Math.max(
        0,
        anchorTop + viewport.clientHeight - contentEnd,
      );
      if (padding === 0 && spacer.style.blockSize !== "") {
        modeRef.current = "bottom";
      } else {
        spacer.style.blockSize = padding > 0 ? `${padding}px` : "";
        viewport.scrollTop = anchorTop;
      }
    }

    if (modeRef.current === "bottom") {
      spacer.style.blockSize = "";
      viewport.scrollTop = viewport.scrollHeight - viewport.clientHeight;
    }

    lastScrollTopRef.current = viewport.scrollTop;
    setHasContentAbove(viewport.scrollTop > EDGE_THRESHOLD);
    setHasContentBelow(
      content.getBoundingClientRect().bottom -
        viewport.getBoundingClientRect().bottom >
        EDGE_THRESHOLD,
    );
  }, []);

  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const previous = lastMessageRef.current;
    const last = content.lastElementChild;
    lastMessageRef.current = last?.hasAttribute("data-message-id")
      ? last
      : null;

    if (previous && last !== previous && content.contains(previous)) {
      let appended = previous.nextElementSibling;
      while (appended instanceof HTMLElement) {
        if (appended.hasAttribute("data-scroll-anchor")) {
          modeRef.current = appended;
          if (spacerRef.current) spacerRef.current.style.blockSize = "";
          break;
        }
        appended = appended.nextElementSibling;
      }
    } else if (!previous || !content.contains(previous)) {
      modeRef.current = "bottom";
    }
    alignContent();
  }, [alignContent, children]);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(alignContent);
    observer.observe(viewport);
    observer.observe(content);
    return () => observer.disconnect();
  }, [alignContent]);

  const handleScroll = () => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;

    if (Math.abs(viewport.scrollTop - lastScrollTopRef.current) > 1) {
      modeRef.current =
        content.getBoundingClientRect().bottom -
          viewport.getBoundingClientRect().bottom <=
        EDGE_THRESHOLD
          ? "bottom"
          : "free";
    }
    alignContent();
  };

  return (
    <div className="agent-conversation__scroller relative flex min-h-0 flex-1 flex-col">
      <ScrollArea
        className="flex-1"
        scrollbars="vertical"
        viewportProps={{
          ref: viewportRef,
          role: "region",
          "aria-label": t("agentChat.message.messages", {
            defaultValue: "Messages",
          }),
          tabIndex: 0,
          style: { overflowX: "hidden" },
          className: cn(
            "agent-conversation__timeline message-scroller-viewport",
            hasContentAbove && "message-scroller-viewport--top-fade",
            timelineClassName,
          ),
          onScroll: handleScroll,
        }}
      >
        <div
          ref={contentRef}
          role="log"
          aria-relevant="additions"
          className="flex flex-col"
        >
          {children}
        </div>
        <div ref={spacerRef} aria-hidden="true" />
      </ScrollArea>
      {hasContentBelow && (
        <div className="pointer-events-none absolute inset-x-0 bottom-2 z-10 flex justify-center">
          <IconButton
            type="button"
            variant="surface"
            color="gray"
            radius="full"
            size="md"
            aria-label={t("agentChat.composer.scrollToBottom")}
            className="pointer-events-auto"
            onClick={() => {
              viewportRef.current?.focus({ preventScroll: true });
              modeRef.current = "bottom";
              alignContent();
            }}
          >
            <IconChevronDown aria-hidden="true" />
          </IconButton>
        </div>
      )}
    </div>
  );
}
