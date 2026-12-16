export type LocalNotificationPlatform = "ios" | "android";

export function isLocalNotificationQuickReplyQuery(query: string): boolean {
  const normalized = query.trim().toLocaleLowerCase();
  return (
    normalized.length > 0 &&
    (normalized.includes("quick reply") || normalized.includes("notification"))
  );
}

export type LocalNotificationFixture = {
  platform: LocalNotificationPlatform;
  selfEmail: string;
  sender: { email: string };
  toEmails: string[];
  ccEmails: string[];
  subject: string;
  preview: string;
  signature: string;
  undoMs: number;
};

export type LocalNotificationReplyRecipients = {
  to: string[];
  cc: string[];
};

export type LocalNotificationReplyRecord = {
  id: string;
  to: string[];
  cc: string[];
  body: string;
  createdAt: number;
  undoExpiresAt: number;
};

export function getLocalNotificationFixture(
  platform: LocalNotificationPlatform,
): LocalNotificationFixture {
  return {
    platform,
    selfEmail: "casey@sample.test",
    sender: { email: "nora@sample.test" },
    toEmails: ["casey@sample.test", "alex@sample.test"],
    ccEmails: ["lee@sample.test"],
    subject: "Project planning check-in",
    preview: "Could we move our planning check-in to Thursday?",
    signature: "Thanks,\nCasey Sample",
    undoMs: platform === "ios" ? 30_000 : 20_000,
  };
}

export function getLocalNotificationReplyAllRecipients(
  fixture: Pick<
    LocalNotificationFixture,
    "selfEmail" | "sender" | "toEmails" | "ccEmails"
  >,
): LocalNotificationReplyRecipients {
  const self = fixture.selfEmail.toLocaleLowerCase();
  const seen = new Set([self]);
  const uniqueRecipients = (emails: string[]) =>
    emails.filter((email) => {
      const normalized = email.toLocaleLowerCase();
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });

  return {
    to: uniqueRecipients([fixture.sender.email, ...fixture.toEmails]),
    cc: uniqueRecipients(fixture.ccEmails),
  };
}

export function createLocalNotificationReply(
  fixture: LocalNotificationFixture,
  body: string,
  id: string,
  now: number,
): LocalNotificationReplyRecord | null {
  const trimmedBody = body.trim();
  if (!trimmedBody) return null;

  const recipients = getLocalNotificationReplyAllRecipients(fixture);
  return {
    id,
    ...recipients,
    body: `${trimmedBody}\n\n${fixture.signature}`,
    createdAt: now,
    undoExpiresAt: now + fixture.undoMs,
  };
}

export function saveLocalNotificationReply(
  current: readonly LocalNotificationReplyRecord[],
  reply: LocalNotificationReplyRecord,
): LocalNotificationReplyRecord[] {
  return [...current.filter((item) => item.id !== reply.id), reply];
}

export function undoLocalNotificationReply(
  current: readonly LocalNotificationReplyRecord[],
  replyId: string,
  now: number,
): LocalNotificationReplyRecord[] {
  const reply = current.find((item) => item.id === replyId);
  if (!reply || now >= reply.undoExpiresAt) return [...current];
  return current.filter((item) => item.id !== replyId);
}
