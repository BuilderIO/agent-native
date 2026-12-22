import { agentNativePath } from "@agent-native/core/client/api-path";
import { callAction } from "@agent-native/core/client/hooks";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogMedia,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { CheckIcon } from "@radix-ui/react-icons";
import { useState, type CSSProperties } from "react";

import { waitlistForLimit } from "../../../shared/limit-waitlist";

export type AppStartLimit = (
  | { kind: "daily" | "monthly"; resetsAt: string }
  | { kind: "apps"; count: number }
) & { onWaitlist: boolean };

/** Explains why a new app can't start, and offers that limit's waitlist. */
export function LimitDialog({
  limit,
  onClose,
}: {
  limit: AppStartLimit | null;
  onClose: () => void;
}) {
  const t = useT();
  const { formatResetTime } = useFormatters();
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);
  const [joinError, setJoinError] = useState(false);
  // The closing animation still shows the last limit after the caller clears it.
  const [shown, setShown] = useState(limit);
  if (limit && limit !== shown) {
    setShown(limit);
    setJoined(false);
    setJoinError(false);
  }

  const join = async () => {
    if (!shown) return;
    const list = waitlistForLimit(shown.kind);
    setJoining(true);
    setJoinError(false);
    try {
      const res = await fetch(
        agentNativePath("/_agent-native/builder/branch-waitlist"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pageUrl: window.location.href,
            source: `design_limit_${shown.kind}_new_app`,
            useCase: `design_more_${list}_waitlist`,
          }),
        },
      );
      const body: unknown = await res.json().catch(
        // coercion-ok: an unreadable body has no formSubmitted, so it counts as a failed signup.
        () => null,
      );
      // A 200 without a configured form submits nothing.
      if (
        !res.ok ||
        !body ||
        typeof body !== "object" ||
        (body as { formSubmitted?: unknown }).formSubmitted !== true
      ) {
        throw new Error(`Waitlist signup failed (${res.status})`);
      }
      setJoined(true);
      await callAction("record-limit-waitlist-join", { list }).catch(
        // coercion-ok: the signup went through; only the note that stops the next ask is lost.
        () => {},
      );
    } catch {
      setJoinError(true);
    } finally {
      setJoining(false);
    }
  };

  let title = "";
  let body = "";
  if (shown && joined) {
    title = t("anStudioLimit.joinedTitle");
  } else if (shown?.kind === "apps") {
    title = t("anStudioLimit.apps", { count: shown.count });
    body = shown.onWaitlist
      ? t("anStudioLimit.appsBodyJoined")
      : t("anStudioLimit.appsBody");
  } else if (shown) {
    const time = formatResetTime(shown.resetsAt);
    title =
      shown.kind === "monthly"
        ? t("anStudioLimit.monthly", { time })
        : t("anStudioLimit.daily", { time });
    body = shown.onWaitlist
      ? t("anStudioLimit.creditsBodyJoined")
      : t("anStudioLimit.creditsBody");
  }

  return (
    <Dialog
      open={limit !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPopup closeLabel={t("anStudioLimit.close")} closeVariant="solid">
        <DialogMedia aria-hidden style={MEDIA}>
          <LimitArt kind={joined ? "joined" : (shown?.kind ?? "daily")} />
        </DialogMedia>
        <DialogBody>
          <DialogTitle>{title}</DialogTitle>
          {body && <DialogDescription>{body}</DialogDescription>}
          {joinError && (
            <Text role="alert" size="2" color="danger">
              {t("anStudioLimit.joinFailed")}
            </Text>
          )}
          <DialogFooter>
            {joined ? (
              <DialogClose render={<Button variant="solid" />}>
                {t("anStudioLimit.done")}
              </DialogClose>
            ) : (
              <>
                {!shown?.onWaitlist && (
                  <Button
                    variant="surface"
                    color="gray"
                    loading={joining}
                    onClick={() => void join()}
                  >
                    {t("anStudioLimit.joinWaitlist")}
                  </Button>
                )}
                <DialogClose render={<Button variant="solid" />}>
                  {t("anStudioLimit.ok")}
                </DialogClose>
              </>
            )}
          </DialogFooter>
        </DialogBody>
      </DialogPopup>
    </Dialog>
  );
}

const MEDIA: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "var(--accent-3)",
};

function LimitArt({ kind }: { kind: AppStartLimit["kind"] | "joined" }) {
  if (kind === "monthly") {
    return (
      <div style={{ display: "flex", alignItems: "flex-end", gap: 12 }}>
        {[
          [38, "--accent-a5"],
          [64, "--accent-a6"],
          [92, "--accent-a7"],
          [122, "--accent-a8"],
          [150, "--accent-solid"],
        ].map(([height, color]) => (
          <div
            key={color}
            style={{
              width: 26,
              height,
              borderRadius: "6px 6px 2px 2px",
              background: `var(${color})`,
            }}
          />
        ))}
      </div>
    );
  }
  if (kind === "apps") {
    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 64px)",
          gap: 12,
        }}
      >
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            style={{
              height: 48,
              borderRadius: 8,
              ...(i === 5
                ? {
                    outline: "2px dashed var(--accent-a8)",
                    outlineOffset: -2,
                  }
                : {
                    background:
                      i === 4 ? "var(--accent-solid)" : "var(--accent-a5)",
                  }),
            }}
          />
        ))}
      </div>
    );
  }
  if (kind === "joined") {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 88,
          height: 88,
          borderRadius: 999,
          background: "var(--accent-solid)",
          color: "var(--accent-contrast)",
        }}
      >
        <CheckIcon width={44} height={44} />
      </div>
    );
  }
  return (
    <div
      style={{
        width: 96,
        height: 96,
        borderRadius: 999,
        background:
          "radial-gradient(circle 48px at 22px 40px, var(--accent-a8) 47.5px, var(--accent-3) 48px)",
      }}
    />
  );
}
