import { lookup } from "node:dns/promises";
import { Agent, get } from "node:https";
import { isIPv4, isIP } from "node:net";
import { networkInterfaces } from "node:os";
import { createGunzip, createBrotliDecompress, createInflate } from "node:zlib";

export function publicAddress(address: string) {
  if (!isIPv4(address)) return false;
  const [a, b, c] = address.split(".").map(Number);
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 &&
      (b === 168 ||
        (b === 0 && [0, 2].includes(c)) ||
        (b === 88 && c === 99) ||
        (b === 31 && c === 196) ||
        (b === 52 && c === 193) ||
        (b === 175 && c === 48))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113) ||
    address === "168.63.129.16" ||
    Object.values(networkInterfaces()).some((rows) =>
      rows?.some((row) => row.address === address),
    )
  );
}
export function destination(input: string) {
  if (
    typeof input !== "string" ||
    input.length > 3072 ||
    /[\\\x00-\x20]/.test(input)
  )
    throw Error("Invalid address");
  const url = new URL(input);
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    isIP(url.hostname) ||
    !/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$/i.test(url.hostname) ||
    /(?:^|\.)(?:internal|local|localhost|invalid|test|example|home|arpa|lan|onion|corp|private|intranet|localdomain|metadata\.google\.internal)$/i.test(
      url.hostname,
    ) ||
    /(?:^|[\/?&#;=._-])(?:auth|oauth2?|logout|login|signin|sign-in|password|account|accounts|checkout|payment|session|access_token|token|secret|key|signature|credential|callback|verify|reset|invite|sso)(?:$|[\/?&#;=._-])/i.test(
      decodeURIComponent(url.href),
    )
  )
    throw Error("Only public HTTPS pages without sign-ins are supported.");
  return url;
}
export async function connectSite(
  target: URL,
  signal: AbortSignal,
  budget = { remaining: 16 * 1024 * 1024, requests: 96 },
  scope: "page" | "image" | "fiddle" | "preview" = "page",
  staticBudget = budget,
) {
  const records = await lookup(target.hostname, { family: 4, all: true });
  if (!records.length || !records.every((r) => publicAddress(r.address)))
    throw Error("Private or reserved address blocked.");
  // Resolve once per visit. TLS uses the original name, the socket only the verified public IP.
  const address = records[0].address;
  signal.throwIfAborted();
  const agent = new Agent({
    keepAlive: true,
    maxSockets: 2,
    maxFreeSockets: 2,
  });
  signal.addEventListener("abort", () => agent.destroy(), { once: true });

  async function fetchPage(
    url: URL,
    redirects = 0,
  ): Promise<{
    url: URL;
    body: Buffer;
    contentType: string;
    status: number;
    headers: { name: string; value: string }[];
  }> {
    const allowance =
      scope === "fiddle" && url.pathname.startsWith("/static/")
        ? staticBudget
        : budget;
    if (
      signal.aborted ||
      url.origin !== target.origin ||
      redirects > 4 ||
      --allowance.requests < 0 ||
      allowance.remaining <= 0
    )
      throw Error("Blocked request");
    if (scope === "image" && !url.pathname.startsWith("/wikipedia/"))
      throw Error("Image path blocked");
    if (
      scope === "fiddle" &&
      !/^\/(?:static\/(?:js|css)|js)\//.test(url.pathname)
    )
      throw Error("Script path blocked");
    const response = await new Promise<import("node:http").IncomingMessage>(
      (resolve, reject) => {
        const req = get(
          {
            hostname: address,
            port: 443,
            rejectUnauthorized: true,
            servername: target.hostname,
            path: url.pathname + url.search,
            agent,
            signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
            headers: {
              Host: target.hostname,
              "User-Agent":
                "BloodBrowserLocal/0.1.14 (testing; https://github.com/context-dot-dev/blood-browser)",
              "Accept-Encoding": "gzip, br",
              Accept: "*/*",
            },
          },
          resolve,
        );
        req.on("error", reject);
      },
    );
    const status = response.statusCode || 0;
    if (
      [301, 302, 303, 307, 308].includes(status) &&
      response.headers.location
    ) {
      response.destroy();
      const next = destination(new URL(response.headers.location, url).href);
      if (
        scope === "preview" &&
        target.origin === "https://preview.builder.codes" &&
        next.origin === "https://cdn.builder.codes"
      )
        return {
          url,
          status,
          contentType: "",
          headers: [{ name: "Location", value: next.href }],
          body: Buffer.alloc(0),
        };
      if (next.origin !== target.origin)
        throw Error(
          "Redirect to another site blocked. Enter its public address separately.",
        );
      return fetchPage(next, redirects + 1);
    }
    const contentType =
      response.headers["content-type"] || "application/octet-stream";
    if (
      !status ||
      response.headers["content-disposition"]?.includes("attachment")
    ) {
      response.destroy();
      throw Error("Download blocked");
    }
    const encoding = response.headers["content-encoding"];
    const decoder =
      encoding === "gzip"
        ? createGunzip()
        : encoding === "br"
          ? createBrotliDecompress()
          : encoding === "deflate"
            ? createInflate()
            : null;
    if (decoder) response.on("error", (e) => decoder.destroy(e));
    const chunks: Buffer[] = [];
    let size = 0;
    try {
      for await (const chunk of decoder ? response.pipe(decoder) : response) {
        size += chunk.length;
        allowance.remaining -= chunk.length;
        if (
          size >
            (scope === "fiddle" && url.pathname.startsWith("/static/js/")
              ? 20
              : 4) *
              1024 *
              1024 ||
          allowance.remaining < 0
        )
          throw Error("Page too large");
        chunks.push(chunk);
      }
    } finally {
      response.destroy();
    }
    const headers = [{ name: "Content-Type", value: contentType }];
    for (const name of [
      "access-control-allow-origin",
      "content-security-policy",
      "x-frame-options",
      "cross-origin-resource-policy",
      "cross-origin-opener-policy",
      "cross-origin-embedder-policy",
      "x-content-type-options",
    ]) {
      const value = response.headers[name];
      if (typeof value === "string") headers.push({ name, value });
    }
    return { url, body: Buffer.concat(chunks), contentType, status, headers };
  }
  return { load: (raw: string) => fetchPage(destination(raw)) };
}
