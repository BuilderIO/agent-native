import type { MailVacationSettings } from "../../shared/mail-vacation.js";
import {
  GmailReadError,
  requestGmailJson,
  type GmailConnection,
} from "./gmail-connection.js";

const VACATION_PATH = "/users/me/settings/vacation";
const VACATION_MAX_BYTES = 64 * 1024;

type GmailVacationResource = {
  enableAutoReplier?: unknown;
  responseSubject?: unknown;
  responseBodyPlainText?: unknown;
  responseBodyHtml?: unknown;
  restrictToContacts?: unknown;
  startTime?: unknown;
  endTime?: unknown;
};

function epochMs(value: unknown): number | null {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) && parsed > 0
    ? parsed
    : null;
}

function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

async function readResource(
  connection: GmailConnection,
): Promise<GmailVacationResource> {
  const resource = await requestGmailJson(
    connection,
    VACATION_PATH,
    {},
    VACATION_MAX_BYTES,
  );
  if (typeof resource !== "object" || resource === null) {
    throw new GmailReadError(
      "Gmail returned an unreadable vacation responder.",
      "gmail_invalid_response",
      502,
    );
  }
  return resource as GmailVacationResource;
}

export async function readGmailVacation(
  connection: GmailConnection,
): Promise<MailVacationSettings> {
  const resource = await readResource(connection);
  const plain =
    typeof resource.responseBodyPlainText === "string"
      ? resource.responseBodyPlainText
      : "";
  const html =
    typeof resource.responseBodyHtml === "string"
      ? resource.responseBodyHtml
      : "";
  return {
    enabled: resource.enableAutoReplier === true,
    message: plain || htmlToText(html),
    restrictToContacts: resource.restrictToContacts === true,
    startTime: epochMs(resource.startTime),
    endTime: epochMs(resource.endTime),
  };
}

/** Gmail's PUT replaces the whole resource, so the stored subject is re-sent. */
export async function writeGmailVacation(
  connection: GmailConnection,
  settings: MailVacationSettings,
): Promise<MailVacationSettings> {
  if (settings.enabled && !settings.message.trim()) {
    throw new GmailReadError(
      "Enter a message before turning on Out of Office Reply.",
      "gmail_request_rejected",
      400,
    );
  }
  if (
    settings.startTime !== null &&
    settings.endTime !== null &&
    settings.endTime <= settings.startTime
  ) {
    throw new GmailReadError(
      "The last day must be after the first day.",
      "gmail_request_rejected",
      400,
    );
  }
  const current = await readResource(connection);
  await requestGmailJson(connection, VACATION_PATH, {}, VACATION_MAX_BYTES, {
    method: "PUT",
    body: {
      enableAutoReplier: settings.enabled,
      responseSubject:
        typeof current.responseSubject === "string"
          ? current.responseSubject
          : "",
      responseBodyPlainText: settings.message,
      restrictToContacts: settings.restrictToContacts,
      restrictToDomain: false,
      ...(settings.startTime === null
        ? {}
        : { startTime: String(settings.startTime) }),
      ...(settings.endTime === null
        ? {}
        : { endTime: String(settings.endTime) }),
    },
  });
  return settings;
}
