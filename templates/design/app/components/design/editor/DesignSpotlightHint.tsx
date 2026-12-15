import { useT } from "@agent-native/core/client/i18n";
import { emailToColor } from "@agent-native/toolkit/collab-ui";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Kbd } from "@agent-native/toolkit/ui/base-ui/kbd";
import {
  ToolHint,
  ToolHintActions,
  ToolHintLabel,
  ToolHintLead,
} from "@agent-native/toolkit/ui/base-ui/tool-hint";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import {
  countdownSecondsLeft,
  type DesignSpotlightSession,
} from "@/hooks/use-spotlight";

interface DesignSpotlightHintProps {
  session: DesignSpotlightSession | null;
  followingEmail: string | null;
  inset: { left: number; right: number };
  onFollow: (email: string) => void;
  onStopFollowing: () => void;
  onStopSpotlight: () => void;
  onAnswer: (response: "accepted" | "denied") => void;
  onAnswerTakeover: (approve: boolean) => void;
}

const sameEmail = (a: string | null, b: string) =>
  a !== null && a.trim().toLowerCase() === b.trim().toLowerCase();

const MENU_OPEN =
  '[role="menu"][data-open], [role="listbox"][data-open], [role="dialog"][data-open]';

function useMenuOpen(active: boolean): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!active) {
      setOpen(false);
      return;
    }
    const read = () => setOpen(document.querySelector(MENU_OPEN) !== null);
    read();
    const id = window.setInterval(read, 250);
    return () => window.clearInterval(id);
  }, [active]);
  return open;
}

const leadStyle = (email: string) =>
  ({ "--tool-hint-lead-fill": emailToColor(email) }) as CSSProperties;

const initial = (name: string) => name.trim().charAt(0) || "?";

function RequestBar({
  kind,
  name,
  email,
  onDeny,
  onAccept,
}: {
  kind: string;
  name: string;
  email: string;
  onDeny: () => void;
  onAccept: () => void;
}) {
  const t = useT();
  return (
    <ToolHint
      tone="outline"
      data-design-spotlight-hint={kind}
      className="pointer-events-auto"
    >
      <ToolHintLead style={leadStyle(email)}>{initial(name)}</ToolHintLead>
      <ToolHintLabel>
        {t("designEditor.spotlight.wouldLike", { name })}
      </ToolHintLabel>
      <ToolHintActions>
        <Button variant="ghost" color="gray" onClick={onDeny}>
          {t("designEditor.spotlight.deny")}
        </Button>
        <Button onClick={onAccept}>{t("designEditor.spotlight.accept")}</Button>
      </ToolHintActions>
    </ToolHint>
  );
}

export function DesignSpotlightHint({
  session,
  followingEmail,
  inset,
  onFollow,
  onStopFollowing,
  onStopSpotlight,
  onAnswer,
  onAnswerTakeover,
}: DesignSpotlightHintProps) {
  const t = useT();
  const [now, setNow] = useState(() => Date.now());
  const handledRef = useRef<string | null>(null);

  const secondsLeft = session
    ? countdownSecondsLeft(session.countdownEndsAt, now)
    : 0;
  const counting = Boolean(session) && secondsLeft > 0;
  const startedAt = session?.startedAt;

  useEffect(() => {
    if (!counting) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [counting, startedAt]);

  const followsThis = Boolean(
    session && sameEmail(followingEmail, session.spotlighterEmail),
  );
  const accepted = Boolean(
    session && !session.isMine && session.myResponse === "accepted",
  );
  const asked = Boolean(
    session && !session.isMine && !counting && session.myResponse === "pending",
  );
  const menuOpen = useMenuOpen(asked);

  useEffect(() => {
    if (!session || !accepted || counting) return;
    if (handledRef.current === session.startedAt) return;
    handledRef.current = session.startedAt;
    onFollow(session.spotlighterEmail);
  }, [session, accepted, counting, onFollow]);

  const leaving = followsThis && accepted;
  useEffect(() => {
    if (!leaving) return;
    const leave = (event: Event) => {
      const target = event.target as Element | null;
      if (target?.closest("[data-design-spotlight-hint]")) return;
      onStopFollowing();
      onAnswer("denied");
    };
    window.addEventListener("wheel", leave, { capture: true, passive: true });
    window.addEventListener("pointerdown", leave, true);
    return () => {
      window.removeEventListener("wheel", leave, true);
      window.removeEventListener("pointerdown", leave, true);
    };
  }, [leaving, onStopFollowing, onAnswer]);

  const cancelling = Boolean(session?.isMine) && counting;
  useEffect(() => {
    if (!cancelling) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onStopSpotlight();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cancelling, onStopSpotlight]);

  if (!session) return null;
  const name = session.spotlighterName;
  const outlined = session.isMine || leaving;
  const outline = outlined ? (
    <div
      aria-hidden
      data-design-spotlight-outline={counting ? "soft" : "solid"}
      className="pointer-events-none fixed inset-y-0 z-[44] border-[3px] border-solid"
      style={{
        left: inset.left,
        right: inset.right,
        borderColor: `color-mix(in srgb, var(--accent-solid) ${
          session.isMine && counting ? 45 : 100
        }%, transparent)`,
      }}
    />
  ) : null;

  let bar: React.ReactNode = null;
  if (session.isMine) {
    if (!counting && session.takeover) {
      bar = (
        <RequestBar
          kind="takeover"
          name={session.takeover.requesterName}
          email={session.takeover.requesterEmail}
          onDeny={() => onAnswerTakeover(false)}
          onAccept={() => onAnswerTakeover(true)}
        />
      );
    } else if (counting) {
      bar = (
        <ToolHint
          tone="accent"
          data-design-spotlight-hint="countdown"
          className="pointer-events-auto"
        >
          <ToolHintLead dot />
          <ToolHintLabel>
            {t("designEditor.spotlight.startsIn", { count: secondsLeft })}
          </ToolHintLabel>
          <ToolHintActions>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button variant="soft" color="gray" onClick={onStopSpotlight}>
                    {t("designEditor.spotlight.cancel")}
                  </Button>
                }
              />
              <TooltipPopup side="bottom">
                {t("designEditor.spotlight.cancel")} <Kbd>Esc</Kbd>
              </TooltipPopup>
            </Tooltip>
          </ToolHintActions>
        </ToolHint>
      );
    } else {
      bar = (
        <ToolHint
          tone="accent"
          data-design-spotlight-hint="self"
          className="pointer-events-auto"
        >
          <ToolHintLead dot />
          <ToolHintLabel>
            {session.progress && session.progress.total > 0
              ? t("designEditor.spotlight.spotlightingProgress", {
                  accepted: session.progress.accepted,
                  total: session.progress.total,
                })
              : t("designEditor.spotlight.spotlightingYou")}
          </ToolHintLabel>
          <ToolHintActions>
            <Button variant="soft" color="gray" onClick={onStopSpotlight}>
              {t("designEditor.spotlight.stop")}
            </Button>
          </ToolHintActions>
        </ToolHint>
      );
    }
  } else if (asked && !menuOpen) {
    bar = (
      <RequestBar
        kind="request"
        name={name}
        email={session.spotlighterEmail}
        onDeny={() => onAnswer("denied")}
        onAccept={() => onAnswer("accepted")}
      />
    );
  } else if (leaving) {
    bar = (
      <ToolHint
        tone="accent"
        data-design-spotlight-hint="following"
        className="pointer-events-auto"
      >
        <ToolHintLead style={leadStyle(session.spotlighterEmail)}>
          {initial(name)}
        </ToolHintLead>
        <ToolHintLabel>
          {t("designEditor.spotlight.following", { name })}
        </ToolHintLabel>
        <ToolHintActions>
          <Button
            variant="soft"
            color="gray"
            onClick={() => {
              onStopFollowing();
              onAnswer("denied");
            }}
          >
            {t("designEditor.spotlight.stop")}
          </Button>
        </ToolHintActions>
      </ToolHint>
    );
  }

  return (
    <>
      {outline}
      {bar}
    </>
  );
}
