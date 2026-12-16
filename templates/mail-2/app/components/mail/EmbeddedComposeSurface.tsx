import { useInlineEmbedHeight } from "@agent-native/toolkit/app/house/inline-embed";
import { useRef, type ReactNode } from "react";

export function EmbeddedComposeSurface({ children }: { children: ReactNode }) {
  const contentRef = useRef<HTMLDivElement>(null);
  useInlineEmbedHeight(true, contentRef);
  return (
    <main
      className="mail-embedded-compose flex min-h-0 w-full min-w-0 overflow-x-hidden bg-background text-foreground"
      data-mail-embedded-compose
    >
      <div ref={contentRef} className="w-full min-w-0">
        {children}
      </div>
    </main>
  );
}
