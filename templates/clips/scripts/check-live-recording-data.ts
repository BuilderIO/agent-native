#!/usr/bin/env tsx

// Asks a deployed Clips site for `/r/<id>.data` with no session and fails if it
// gets anything but impersonal, unstored React Router data:
//   pnpm exec tsx templates/clips/scripts/check-live-recording-data.ts \
//     https://beta.clips.agent-native.com <privateRecordingId> [privateText...]

import { pathToFileURL } from "node:url";

import { assertImpersonalRecordingShellData } from "./emit-netlify-recording-shell.js";

export async function checkLiveRecordingData(options: {
  baseUrl: string;
  recordingId: string;
  privateText?: string[];
  request?: typeof fetch;
}): Promise<Headers> {
  const { baseUrl, recordingId, privateText = [], request = fetch } = options;
  const read = async (id: string) => {
    const response = await request(new URL(`/r/${id}.data`, baseUrl));
    return { response, body: await response.text() };
  };
  const { response, body } = await read(recordingId);
  const problems: string[] = [];
  const expect = (ok: boolean, problem: string) => {
    if (!ok) problems.push(problem);
  };

  expect(response.status === 200, `status ${response.status}`);
  const contentType = response.headers.get("content-type") ?? "";
  expect(
    contentType.startsWith("text/x-script"),
    `content-type ${contentType}`,
  );
  expect(
    response.headers.get("x-remix-response") === "yes",
    "missing x-remix-response",
  );
  expect(!body.trimStart().startsWith("<"), "body is HTML");
  const cacheControl = response.headers.get("cache-control") ?? "";
  expect(/\bno-store\b/.test(cacheControl), `cache-control ${cacheControl}`);
  for (const name of [
    "cache-control",
    "cdn-cache-control",
    "netlify-cdn-cache-control",
  ]) {
    const value = response.headers.get(name) ?? "";
    expect(!/\bpublic\b|s-maxage/.test(value), `shared ${name}: ${value}`);
  }
  for (const text of [recordingId, ...privateText]) {
    expect(!body.includes(text), "body carries private clip text");
  }
  // Identical to an id that doesn't exist: nothing in it came from the clip.
  const missing = await read("check-no-such-recording");
  expect(body === missing.body, "body differs from a missing recording's");
  if (problems.length === 0) assertImpersonalRecordingShellData(body);

  if (problems.length > 0) {
    throw new Error(
      `${baseUrl}/r/${recordingId}.data failed: ${problems.join("; ")}`,
    );
  }
  return response.headers;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [baseUrl, recordingId, ...privateText] = process.argv.slice(2);
  if (!baseUrl || !recordingId) {
    throw new Error(
      "Usage: check-live-recording-data.ts <baseUrl> <recordingId> [privateText...]",
    );
  }
  const headers = await checkLiveRecordingData({
    baseUrl,
    recordingId,
    privateText,
  });
  console.log(
    `OK ${baseUrl}/r/<id>.data cache-control="${headers.get("cache-control")}" content-type="${headers.get("content-type")}"`,
  );
}
