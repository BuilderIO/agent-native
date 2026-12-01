import { z } from "zod";

import type { GoogleBrokerService } from "../../db/google-broker-admission.js";

const MAX_PROVIDER_BYTES = 128 * 1024;
const REQUEST_TIMEOUT_MS = 5_000;

const operations = {
  listMail: {
    service: "gmail",
    url: "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25&fields=messages(id)",
    listKey: "messages",
  },
  listCalendars: {
    service: "calendar",
    url: "https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=25&fields=items(id)",
    listKey: "items",
  },
  listDriveFiles: {
    service: "drive",
    url: "https://www.googleapis.com/drive/v3/files?pageSize=25&fields=files(id)",
    listKey: "files",
  },
} as const satisfies Record<
  string,
  { service: GoogleBrokerService; url: string; listKey: string }
>;

const googleBrokerOperations = z.enum([
  "listMail",
  "listCalendars",
  "listDriveFiles",
]);

const googleBrokerExecute = z.strictObject({
  jsonrpc: z.literal("2.0"),
  id: z.number().int().nonnegative(),
  method: z.literal("google/execute"),
  params: z.strictObject({
    operation: googleBrokerOperations,
  }),
});

const googleBrokerClaim = z.strictObject({
  jsonrpc: z.literal("2.0"),
  id: z.number().int().nonnegative(),
  method: z.literal("google/claim"),
  params: z.strictObject({ operation: googleBrokerOperations }),
});

export const googleBrokerRequest = z.discriminatedUnion("method", [
  googleBrokerExecute,
  googleBrokerClaim,
]);

type Operation = z.infer<typeof googleBrokerOperations>;

export function googleBrokerService(operation: Operation): GoogleBrokerService {
  return operations[operation].service;
}

export async function readGoogleBrokerResponse(
  response: Response,
): Promise<unknown> {
  if (!response.body) throw new Error("Missing Google broker response body");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_PROVIDER_BYTES)
        throw new Error("Google broker response exceeded its limit");
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } finally {
    await reader.cancel();
  }
}

export async function executeGoogleBrokerOperation(
  operation: Operation,
  credentials: { accessToken: string; refreshToken?: string },
  fetchProvider: typeof fetch = fetch,
): Promise<{ ids: string[] }> {
  const target = operations[operation];
  const response = await fetchProvider(target.url, {
    method: "GET",
    headers: { Authorization: `Bearer ${credentials.accessToken}` },
    redirect: "error",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("Google broker provider request failed");
  }
  const items = z
    .object({
      [target.listKey]: z
        .array(z.object({ id: z.string() }))
        .max(25)
        .optional(),
    })
    .parse(await readGoogleBrokerResponse(response))[target.listKey];
  const secrets = [credentials.accessToken, credentials.refreshToken].filter(
    Boolean,
  );
  const ids = (items ?? []).map(({ id }) => id);
  if (
    ids.some(
      (id) =>
        !/^[A-Za-z0-9_.@#-]{1,254}$/.test(id) ||
        secrets.some((secret) => secret && id.includes(secret)),
    )
  )
    throw new Error("Invalid Google broker provider response");
  return { ids };
}
