import { useLocale, useT } from "@agent-native/core/client/i18n";
import { Fragment, useState, type ReactNode } from "react";

import {
  CALENDAR_INVITE_VIDEO_TITLES,
  cleanInviteDescription,
  formatInviteTime,
  isOneToOneInvite,
  type CalendarInvite,
  type CalendarInviteNotice,
} from "./calendar-invite";
import { senderName } from "./sender-name";

const MAX_WHO = 15;
const ABOUT_LINES = 8;

function linkified(text: string): ReactNode[] {
  return text.split(/(https?:\/\/[^\s<>"]+)/g).map((part, index) =>
    index % 2 ? (
      <a key={index} href={part} rel="noreferrer" target="_blank" tabIndex={-1}>
        {part}
      </a>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

function plainDescription(description: string) {
  return description
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function InviteRow({
  label,
  className,
  children,
}: {
  label: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className="mail-invite-row">
      <span className="mail-invite-question">{label}</span>
      <div className={`mail-invite-property ${className}`}>
        <div>{children}</div>
      </div>
    </div>
  );
}

export function CalendarInviteCard({
  invite,
  notice,
  accountEmail,
  changedFields,
  compact = false,
  rsvp,
}: {
  invite: CalendarInvite;
  notice: CalendarInviteNotice | null;
  accountEmail?: string | undefined;
  changedFields?: string | undefined;
  compact?: boolean;
  rsvp?: ReactNode;
}) {
  const t = useT();
  const { locale } = useLocale();
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const description = plainDescription(
    cleanInviteDescription(invite.description, invite.summary),
  );
  const aboutLines = description.split("\n");
  const aboutTruncated = aboutLines.length > ABOUT_LINES;
  const about =
    aboutTruncated && !aboutExpanded
      ? aboutLines.slice(0, ABOUT_LINES).join("\n")
      : description;
  const noticeText = !notice
    ? null
    : notice.kind === "canceled"
      ? t("mail.thread.inviteCanceled")
      : notice.kind === "changed"
        ? t("mail.thread.inviteChanged")
        : t(
            notice.status === "ACCEPTED"
              ? notice.self
                ? "mail.thread.inviteSelfAccepted"
                : "mail.thread.inviteAccepted"
              : notice.status === "DECLINED"
                ? notice.self
                  ? "mail.thread.inviteSelfDeclined"
                  : "mail.thread.inviteDeclined"
                : notice.self
                  ? "mail.thread.inviteSelfTentative"
                  : "mail.thread.inviteTentative",
            { name: notice.name },
          );
  const videoLabel = invite.videoProvider
    ? invite.videoProvider === "meet"
      ? t("mail.thread.inviteMeet")
      : invite.videoProvider === "teams"
        ? t("mail.thread.inviteTeams")
        : CALENDAR_INVITE_VIDEO_TITLES[invite.videoProvider]
    : "";
  return (
    <div
      className="mail-invite"
      data-invite-status={notice?.kind}
      aria-label={invite.summary || t("mail.thread.inviteTitle")}
    >
      {!compact ? (
        <div
          className={`mail-invite-image${isOneToOneInvite(invite.summary, invite.description) ? " mail-invite-image--one-to-one" : ""}`}
        >
          {noticeText ? (
            <div className="mail-invite-status">
              {noticeText}
              {notice?.kind === "changed" && changedFields
                ? ` - ${changedFields}`
                : null}
            </div>
          ) : null}
        </div>
      ) : null}
      <div className={compact ? "p-4" : "mail-invite-rows"}>
        {compact && noticeText ? (
          <div className="mb-2 text-muted-foreground">
            {noticeText}
            {notice?.kind === "changed" && changedFields
              ? ` - ${changedFields}`
              : null}
          </div>
        ) : null}
        {compact && invite.summary ? (
          <div className="mb-2 font-semibold">{invite.summary}</div>
        ) : null}
        <InviteRow label={t("mail.thread.inviteWhen")} className="">
          <span className="mail-invite-time">
            {formatInviteTime(invite, locale, {
              at: t("mail.thread.inviteAt"),
              allDay: t("mail.thread.inviteAllDay"),
              recurring: t("mail.thread.inviteRecurring"),
            })
              .split(/( at|,|– )/)
              .map((part, index) => (
                <Fragment key={index}>
                  {index > 0 ? <wbr /> : null}
                  {part}
                </Fragment>
              ))}
          </span>
        </InviteRow>
        {invite.location ? (
          <InviteRow
            label={t("mail.thread.inviteWhere")}
            className="mail-invite-property-where"
          >
            {linkified(invite.location)}
          </InviteRow>
        ) : null}
        {invite.videoUrl ? (
          <InviteRow
            label={videoLabel}
            className="mail-invite-property-video-link"
          >
            <a
              href={invite.videoUrl}
              rel="noreferrer"
              target="_blank"
              tabIndex={-1}
            >
              {invite.videoUrl}
            </a>
          </InviteRow>
        ) : null}
        {invite.attendees.length > 0 ? (
          <InviteRow
            label={t("mail.thread.inviteWho")}
            className="mail-invite-property-who"
          >
            {invite.attendees
              .slice(0, MAX_WHO)
              .map((attendee) =>
                accountEmail &&
                attendee.email.toLowerCase() === accountEmail.toLowerCase()
                  ? t("mail.thread.inviteMe")
                  : senderName(attendee.name ?? "", attendee.email, false),
              )
              .join(", ")}
            {invite.attendees.length > MAX_WHO
              ? ` ${t("mail.thread.inviteMore", { count: invite.attendees.length - MAX_WHO })}`
              : ""}
          </InviteRow>
        ) : null}
        {description ? (
          <InviteRow
            label={t("mail.thread.inviteAbout")}
            className="mail-invite-property-about"
          >
            {linkified(about)}
            {aboutTruncated ? (
              <button
                type="button"
                className="mail-invite-showmore"
                onClick={() => setAboutExpanded((expanded) => !expanded)}
              >
                {t(
                  aboutExpanded
                    ? "mail.thread.inviteShowLess"
                    : "mail.thread.inviteShowMore",
                )}
              </button>
            ) : null}
          </InviteRow>
        ) : null}
        {rsvp}
      </div>
    </div>
  );
}
