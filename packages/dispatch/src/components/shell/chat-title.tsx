import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useRef, useState } from "react";

const NAMED_FADE_MS = 700;

/**
 * A chat's title. While the AI is still naming the chat it reads "New chat"
 * with a shimmer; the title it then gets fades in once.
 */
export function ChatTitle({
  title,
  naming,
  className,
}: {
  title: string;
  naming: boolean;
  className: string;
}) {
  const t = useT();
  const justNamed = useJustNamed(naming);
  return (
    <span
      className={className}
      data-chat-title-naming={naming || undefined}
      data-chat-title-named={justNamed || undefined}
    >
      {naming ? t("mvpHome.newChat") : title}
    </span>
  );
}

function useJustNamed(naming: boolean): boolean {
  const [justNamed, setJustNamed] = useState(false);
  const wasNaming = useRef(naming);
  useEffect(() => {
    const named = wasNaming.current && !naming;
    wasNaming.current = naming;
    if (!named) return;
    setJustNamed(true);
    const timer = window.setTimeout(() => setJustNamed(false), NAMED_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [naming]);
  return justNamed && !naming;
}
