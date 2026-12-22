import { randomBytes } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";

import type { McpOAuthCredentialBundle } from "../mcp-client/oauth-client.js";
import {
  exchangeBuilderOAuthSignIn,
  startBuilderOAuthSignIn,
} from "../server/builder-oauth.js";
import { openUrlInBrowser } from "./open-url.js";

const SIGN_IN_TIMEOUT_MS = 5 * 60 * 1000;

export interface BuilderSignIn {
  token: string;
  revoke: () => Promise<void>;
}

export interface BuilderSignInOptions {
  openUrl?: (url: string) => void;
  log?: (message: string) => void;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

interface CallbackResult {
  code: string;
  iss?: string;
}

function page(res: http.ServerResponse, status: number, text: string): void {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

function waitForCallback(
  server: http.Server,
  state: string,
  timeoutMs: number,
): Promise<CallbackResult> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          `Builder's sign-in didn't come back within ${Math.round(timeoutMs / 60_000)} minutes. Run the command again to sign in.`,
        ),
      );
    }, timeoutMs);
    server.once("close", () => clearTimeout(timer));
    server.on("request", (req, res) => {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      if (url.pathname !== "/callback") {
        page(res, 404, "Not found.");
        return;
      }
      if (url.searchParams.get("state") !== state) {
        page(
          res,
          400,
          "This sign-in page is out of date. Go back to the terminal.",
        );
        return;
      }
      clearTimeout(timer);
      const error = url.searchParams.get("error");
      const code = url.searchParams.get("code");
      if (error || !code) {
        page(
          res,
          200,
          "Builder sign-in didn't finish. You can close this tab.",
        );
        const description = url.searchParams.get("error_description");
        reject(
          new Error(
            `Builder sign-in didn't finish (${error ?? "no code returned"}${description ? `: ${description}` : ""}).`,
          ),
        );
        return;
      }
      page(
        res,
        200,
        "Signed in to Builder. You can close this tab and go back to the terminal.",
      );
      const iss = url.searchParams.get("iss");
      resolve(iss ? { code, iss } : { code });
    });
  });
}

async function revokeToken(
  endpoint: string,
  clientId: string,
  token: string,
  hint: "refresh_token" | "access_token",
  fetchImpl: typeof fetch,
): Promise<void> {
  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      token,
      token_type_hint: hint,
      client_id: clientId,
    }),
  });
  await response.body?.cancel();
  if (!response.ok) {
    throw new Error(
      `Builder refused to revoke the sign-in (${response.status})`,
    );
  }
}

async function revokeSignIn(
  credentials: McpOAuthCredentialBundle,
  fetchImpl: typeof fetch,
): Promise<void> {
  const metadata = credentials.discoveryState?.authorizationServerMetadata as
    | { revocation_endpoint?: string }
    | undefined;
  const endpoint = metadata?.revocation_endpoint;
  if (!endpoint) {
    throw new Error("Builder's sign-in offers no way to revoke it");
  }
  const clientId = credentials.clientInformation.client_id;
  const { refresh_token: refreshToken, access_token: accessToken } =
    credentials.tokens;
  if (refreshToken) {
    await revokeToken(
      endpoint,
      clientId,
      refreshToken,
      "refresh_token",
      fetchImpl,
    );
  }
  await revokeToken(endpoint, clientId, accessToken, "access_token", fetchImpl);
}

export async function signInToBuilder(
  options: BuilderSignInOptions = {},
): Promise<BuilderSignIn> {
  const log = options.log ?? console.log;
  const state = randomBytes(16).toString("base64url");
  const server = http.createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  try {
    const { port } = server.address() as AddressInfo;
    const started = await startBuilderOAuthSignIn({
      redirectUri: `http://127.0.0.1:${port}/callback`,
      state,
    });
    const callback = waitForCallback(
      server,
      state,
      options.timeoutMs ?? SIGN_IN_TIMEOUT_MS,
    );
    log(
      `Sign in to Builder in your browser, pick the space to send the app to, and click Authorize:\n${started.authorizationUrl}\n`,
    );
    (options.openUrl ?? openUrlInBrowser)(started.authorizationUrl);
    const { code, iss } = await callback;
    const credentials = await exchangeBuilderOAuthSignIn({
      code,
      ...(iss ? { iss } : {}),
      pending: started.pending,
    });
    return {
      token: credentials.tokens.access_token,
      revoke: () => revokeSignIn(credentials, options.fetchImpl ?? fetch),
    };
  } finally {
    server.close();
  }
}
