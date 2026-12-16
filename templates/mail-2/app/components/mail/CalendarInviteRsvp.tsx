import { useT } from "@agent-native/core/client/i18n";
import { IconCheck } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import { Button } from "../ui/button";
import type { CalendarInvite } from "./calendar-invite";
import {
  rsvpOfflineNotice,
  type InviteRsvpAnswer,
  type RsvpableInvite,
} from "./command-palette/invite-rsvp";
import { useWorkspaceOnlineStatus } from "./use-workspace-online-status";

const answers = [
  { response: "accepted", label: "mail.thread.rsvpAnswerYes" },
  { response: "tentative", label: "mail.thread.rsvpAnswerMaybe" },
  { response: "declined", label: "mail.thread.rsvpAnswerNo" },
] as const;

export function CalendarInviteRsvp({
  accountEmail,
  target,
  invite,
}: {
  accountEmail: string;
  target: RsvpableInvite;
  invite: CalendarInvite;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const online = useWorkspaceOnlineStatus();
  const input = {
    accountEmail,
    uid: target.uid,
    occurrenceStart: target.occurrenceStart,
  };
  const readback = useActionQuery<{ response: InviteRsvpAnswer | null }>(
    "get-calendar-invite-response",
    input,
    { method: "POST", uiOnly: true, enabled: online, retry: false },
  );
  const mutation = useActionMutation("respond-to-calendar-invite");
  const inFlight = useRef(false);
  const [pending, setPending] = useState<InviteRsvpAnswer | null>(null);
  const [error, setError] = useState("");
  const icsStatus = invite.attendees
    .find(({ email }) => email === accountEmail.trim().toLowerCase())
    ?.status?.toLowerCase();
  const selected =
    pending ?? (readback.data ? readback.data.response : icsStatus);

  const respond = async (response: InviteRsvpAnswer) => {
    if (inFlight.current) return;
    const offline = rsvpOfflineNotice(online, t);
    if (offline) {
      setError(offline);
      return;
    }
    inFlight.current = true;
    setPending(response);
    setError("");
    try {
      await mutation.mutateAsync({ ...input, response, scope: "this" });
      const queryKey = ["action", "get-calendar-invite-response", input];
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, { response });
    } catch (failure) {
      setError(actionErrorMessage(failure) ?? t("mail.calendar.rsvpError"));
    } finally {
      setPending(null);
      inFlight.current = false;
    }
  };

  return (
    <div className="mt-3">
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label={t("mail.thread.inviteTitle")}
      >
        {answers.map(({ response, label }) => (
          <Button
            key={response}
            type="button"
            size="sm"
            variant={selected === response ? "default" : "outline"}
            aria-pressed={selected === response}
            disabled={pending !== null}
            className="min-h-10 min-w-16"
            onClick={() => void respond(response)}
          >
            {selected === response ? <IconCheck aria-hidden="true" /> : null}
            {t(label)}
          </Button>
        ))}
      </div>
      {error ? (
        <div className="mt-2 text-sm text-destructive" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}
