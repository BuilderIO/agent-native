import { createHash } from "node:crypto";

import { getDbExec } from "@agent-native/core/db";
import {
  isTestIdentity,
  readDeployCredentialEnv,
} from "@agent-native/core/server";
import { assertBodySize, defineEventHandler, getRequestIP } from "h3";
import { z } from "zod";

import {
  docsLocaleFromSegment,
  sitePathForLocale,
} from "../../../app/components/docs-locale";
import { readStoreDestination } from "../../../app/components/store-site/store-destination";
import { SITE_URL } from "../../../app/seo";

const requestSchema = z.strictObject({
  email: z.string().trim().max(254).pipe(z.email()),
  hash: z.string().max(180).default(""),
  locale: z.string().default("en-US"),
});

const windowMs = 15 * 60_000;

// The shared Postgres cache survives worker changes. A single conditional
// upsert prevents two concurrent requests from taking the last slot.
async function takeSlot(identity: string, limit: number) {
  const key = createHash("sha256").update(identity).digest("hex");
  const now = Date.now();
  const { rows } = await getDbExec().execute({
    sql: `WITH cleanup AS (
      DELETE FROM _framework_cache WHERE namespace = 'docs-desktop-link' AND key IN (
        SELECT key FROM _framework_cache WHERE namespace = 'docs-desktop-link'
          AND expires_at <= ? AND key <> ? LIMIT 8 FOR UPDATE SKIP LOCKED
      )
    )
    INSERT INTO _framework_cache AS c (namespace, key, value, expires_at)
      VALUES ('docs-desktop-link', ?, '1', ?)
      ON CONFLICT (namespace, key) DO UPDATE SET
        value = CASE WHEN c.expires_at <= ? THEN '1' ELSE (c.value::int + 1)::text END,
        expires_at = CASE WHEN c.expires_at <= ? THEN excluded.expires_at ELSE c.expires_at END
      WHERE c.expires_at <= ? OR c.value::int < ?
      RETURNING 1`,
    args: [now, key, key, now + windowMs, now, now, now, limit],
  });
  return rows.length > 0;
}

function recipientBucket(email: string) {
  const [local, domain] = email.toLowerCase().split("@");
  const base = local.split("+")[0];
  return domain === "gmail.com" || domain === "googlemail.com"
    ? base.replaceAll(".", "") + "@gmail.com"
    : base + "@" + domain;
}

function reply(status: number) {
  return Response.json(
    { ok: status === 200 },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export default defineEventHandler(async (event) => {
  const { origin, hostname } = new URL(event.req.url);
  const local =
    process.env.NODE_ENV !== "production" &&
    ["localhost", "127.0.0.1"].includes(hostname);
  if (
    event.req.headers.get("origin") !== origin ||
    (!local &&
      origin !== SITE_URL &&
      origin !== "https://beta.agent-native.com")
  )
    return reply(403);
  if (
    event.req.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase() !== "application/json"
  )
    return reply(415);
  let data;
  try {
    assertBodySize(event, 1024);
    data = requestSchema.safeParse(await event.req.json());
  } catch (error) {
    return reply(
      error instanceof Error && "status" in error && error.status === 413
        ? 413
        : 400,
    );
  }
  if (!data.success) return reply(400);
  const { email, hash } = data.data;
  const locale = docsLocaleFromSegment(data.data.locale);
  const destination = readStoreDestination(hash);
  if (!locale || (hash && destination?.hash !== hash) || isTestIdentity(email))
    return reply(400);
  const url =
    SITE_URL +
    sitePathForLocale("/download", locale) +
    (destination?.hash ?? "");

  // Core sendEmail records the recipient and provider payload in email_log.
  // This anonymous, one-off handoff must never add the address to a list or log.
  const sender = readDeployCredentialEnv("EMAIL_FROM")?.trim();
  const from = sender?.match(/<([^<>]+)>$/)?.[1] ?? sender;
  const credential = readDeployCredentialEnv("SENDGRID_API_KEY");
  if (!credential || !z.email().safeParse(from).success) return reply(503);
  try {
    const ip =
      event.req.headers.get("x-nf-client-connection-ip") ||
      getRequestIP(event) ||
      "unknown";
    if (
      !(await takeSlot("ip:" + ip, 6)) ||
      !(await takeSlot("to:" + recipientBucket(email), 1)) ||
      !(await takeSlot("site", 120))
    )
      return reply(429);
    const result = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + credential,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: { email: from, name: "Agent-Native" },
        personalizations: [{ to: [{ email }] }],
        subject: "Your Agent-Native desktop link",
        content: [
          {
            type: "text/plain",
            value:
              "Open this link on your computer to download Agent-Native.\n\n" +
              url +
              "\n\nIf you didn’t request this link, you can ignore this email.",
          },
          {
            type: "text/html",
            value:
              '<p>Open this link on your computer to download Agent-Native.</p><p><a href="' +
              url +
              '">Get Agent-Native for desktop</a></p><p>If you didn’t request this link, you can ignore this email.</p>',
          },
        ],
        tracking_settings: {
          click_tracking: { enable: false, enable_text: false },
          open_tracking: { enable: false },
        },
      }),
    });
    return reply(result.status === 202 ? 200 : 502);
  } catch {
    // Database and provider errors can include PII. Keep the copy action available.
    return reply(503);
  }
});
