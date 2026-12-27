// Answers /r/<id>.data with the prerendered root loader data. It reads nothing
// about the clip, so it is the same for every viewer, and netlify.toml can't
// express it: a redirect splat only works at the end of a path, so `/r/*` would
// rewrite these requests to the HTML shell.
const SHELL_DATA_PATH = "/_r-shell.data";

const NOT_STORED = {
  "cache-control": "private, no-store",
  "cdn-cache-control": "no-store",
  "netlify-cdn-cache-control": "no-store",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
};

export default async function recordingShellData(
  request: Request,
): Promise<Response> {
  const asset = await fetch(new URL(SHELL_DATA_PATH, request.url));
  const contentType = asset.headers.get("content-type") ?? "";
  if (!asset.ok || contentType.includes("text/html")) {
    return new Response("Recording page data is unavailable.", {
      status: 502,
      headers: { ...NOT_STORED, "content-type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(request.method === "HEAD" ? null : asset.body, {
    headers: {
      ...NOT_STORED,
      "content-type": "text/x-script; charset=utf-8",
      "x-remix-response": "yes",
    },
  });
}

export const config = {
  pattern: "^/r/.+\\.data$",
};
