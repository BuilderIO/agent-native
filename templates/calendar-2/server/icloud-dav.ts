import { createHash } from "node:crypto";

import { fail } from "@agent-native/core/action";
import { createProviderApiRuntime } from "@agent-native/core/provider-api";
import { getCredentialContext } from "@agent-native/core/server/request-context";
import {
  resolveExplicitUserConnectionCredential,
  resolveWorkspaceConnectionForApp,
} from "@agent-native/core/workspace-connections";

import {
  davHref,
  davIsCalendar,
  davProperty,
  parseDavMultistatus,
  type DavResource,
} from "./icloud-dav-xml.js";

const APP = "calendar-2";
const PROVIDER = "icloud_calendar";
const ORIGIN = "https://caldav.icloud.com";

// The DAV origin is pinned to iCloud in production. A test runner (VITEST / NODE_ENV=test) may point
// it at a loopback CalDAV server with CALENDAR_ICLOUD_DAV_ORIGIN so the full discovery flow can be
// exercised end to end; the value must be a bare origin (https, or http on loopback) with no userinfo,
// query, hash or path. Anything else falls back to the pinned origin.
function davOrigin(): string {
  const raw = process.env.CALENDAR_ICLOUD_DAV_ORIGIN?.trim();
  if (!raw || !(process.env.VITEST || process.env.NODE_ENV === "test"))
    return ORIGIN;
  try {
    const url = new URL(raw);
    const loopback =
      url.hostname === "127.0.0.1" ||
      url.hostname === "localhost" ||
      url.hostname === "::1";
    if (
      (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.pathname !== "/" && url.pathname !== "")
    )
      return ORIGIN;
    return url.origin;
  } catch {
    return ORIGIN;
  }
}
const DISCOVERY =
  '<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:current-user-principal/><c:calendar-home-set/></d:prop></d:propfind>';
const CALENDARS =
  '<d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:displayname/></d:prop></d:propfind>';

export function icloudCredentialKeys(connectionId: string) {
  const suffix = createHash("sha256").update(connectionId).digest("hex");
  return {
    username: `ICLOUD_DAV_USER_${suffix}`,
    password: `ICLOUD_DAV_PASSWORD_${suffix}`,
  };
}

function invalidTarget(): never {
  return fail(
    "The calendar service returned an unsupported discovery target.",
    { errorCode: "icloud_dav_unsupported_target", statusCode: 422 },
  );
}

function target(raw: string, base = `${davOrigin()}/`): string {
  if (
    !raw ||
    raw.length > 2048 ||
    /[\\\u0000-\u0020]/.test(raw) ||
    /%(?:2f|5c|2e|25|3f|23|0[0-9a-f]|1[0-9a-f]|7f)/i.test(raw) ||
    /(?:^|\/)\.{1,2}(?:\/|$)/.test(raw)
  )
    return invalidTarget();
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    return invalidTarget();
  }
  const origin = davOrigin();
  if (
    url.origin !== origin ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.hostname !== new URL(origin).hostname
  )
    return invalidTarget();
  return url.pathname;
}

function selected(resources: DavResource[], path: string): DavResource {
  const matches = resources.filter(
    (resource) => target(resource.href, `${davOrigin()}${path}`) === path,
  );
  const match = matches[0];
  if (matches.length !== 1 || !match)
    throw new Error(
      "The calendar service returned incomplete discovery metadata.",
    );
  return match;
}

export async function discoverIcloudCalendarMetadata(connectionId: string) {
  const context = getCredentialContext();
  if (!context?.userEmail)
    throw new Error("An authenticated calendar owner is required.");
  const resolved = await resolveWorkspaceConnectionForApp({
    appId: APP,
    provider: PROVIDER,
    connectionId,
    connectionOwnerEmail: context.userEmail,
    requireConnected: true,
  });
  const connection = resolved.connection;
  const grant = connection?.explicitGrant;
  if (
    !resolved.available ||
    !connection ||
    !grant ||
    connection.id !== connectionId ||
    connection.ownerEmail.toLowerCase() !== context.userEmail.toLowerCase() ||
    connection.orgId !== (context.orgId ?? null) ||
    grant.connectionId !== connectionId ||
    grant.appId !== APP ||
    grant.provider !== PROVIDER
  ) {
    return fail(
      "The owner-bound iCloud connection and explicit Calendar grant are required.",
      { errorCode: "icloud_connection_unavailable", statusCode: 403 },
    );
  }
  const expectedKeys = icloudCredentialKeys(connectionId);
  const keyFor = (purpose: string, expected: string) => {
    const refs = grant.credentialRefs.filter((ref) => ref.purpose === purpose);
    const ref = refs[0];
    if (
      refs.length !== 1 ||
      !ref ||
      ref.scope !== "user" ||
      ref.key !== expected
    )
      throw new Error(
        "The iCloud connection credential references are incomplete.",
      );
    return ref.key;
  };
  const usernameKey = keyFor("username", expectedKeys.username);
  const passwordKey = keyFor("app-password", expectedKeys.password);
  if (usernameKey === passwordKey)
    throw new Error("The iCloud connection credential references are invalid.");
  const runtime = createProviderApiRuntime({
    appId: APP,
    providerIds: [],
    unsafeRequestPolicy: "single-attempt",
    getCredentialContext,
    getCustomProviders: async () => [
      {
        id: "icloud-dav-private",
        scope: "user",
        scopeId: context.userEmail,
        label: "iCloud Calendar",
        baseUrl: davOrigin(),
        auth: { type: "basic", usernameKey, passwordKey },
        docsUrls: [],
        allowedHostSuffixes: [],
        defaultHeaders: {},
        notes: "",
        createdAt: 0,
        updatedAt: 0,
      },
    ],
    resolveCredential: async ({ key, connectionId: requested }) => {
      if (
        requested !== connectionId ||
        (key !== usernameKey && key !== passwordKey)
      )
        throw new Error("The iCloud credential request is invalid.");
      const credential = await resolveExplicitUserConnectionCredential({
        appId: APP,
        provider: PROVIDER,
        connectionId,
        key,
      });
      const provenance = credential.provenance;
      if (
        !credential.available ||
        !credential.value ||
        !provenance ||
        provenance.connectionId !== connectionId ||
        provenance.grantId !== grant.id ||
        provenance.resolvedKey !== key ||
        provenance.credentialRef.source !== "grant" ||
        provenance.secretScope !== "user" ||
        provenance.backend !== "secrets"
      )
        throw new Error("The iCloud connection credential is unavailable.");
      return {
        key,
        value: credential.value,
        source: "workspace_connection",
        provider: PROVIDER,
        connectionId,
        scope: "user",
        scopeId: context.userEmail,
      };
    },
  });
  async function propfind(
    start: string,
    depth: "0" | "1",
    body: string,
  ): Promise<{ path: string; resources: DavResource[] }> {
    let path = target(start);
    const seen = new Set<string>();
    for (let hops = 0; hops <= 3; hops++) {
      if (seen.has(path))
        throw new Error(
          "The calendar service returned a discovery redirect loop.",
        );
      seen.add(path);
      const result = await runtime.executeRequest({
        provider: "icloud-dav-private",
        connectionId,
        method: "PROPFIND",
        path,
        headers: {
          Depth: depth,
          "Content-Type": "application/xml; charset=utf-8",
        },
        body,
        maxBytes: 1_000_000,
      });
      if (
        !result ||
        typeof result !== "object" ||
        !("response" in result) ||
        !result.response ||
        typeof result.response !== "object"
      )
        throw new Error("The calendar service returned an invalid response.");
      const response = result.response as {
        status?: number;
        text?: string;
        truncated?: boolean;
        headers?: Record<string, string>;
      };
      if (response.status && response.status >= 300 && response.status < 400) {
        if (hops === 3 || !response.headers?.location)
          throw new Error(
            "The calendar service returned an invalid discovery redirect.",
          );
        path = target(response.headers.location, `${davOrigin()}${path}`);
        continue;
      }
      if (
        response.status !== 207 ||
        response.truncated ||
        typeof response.text !== "string"
      )
        throw new Error(
          "The calendar service could not return complete discovery metadata.",
        );
      const resources = parseDavMultistatus(response.text);
      for (const resource of resources)
        target(resource.href, `${davOrigin()}${path}`);
      return { path, resources };
    }
    throw new Error(
      "The calendar service returned too many discovery redirects.",
    );
  }
  const start = "/";
  const first = await propfind(start, "0", DISCOVERY);
  const initial = selected(first.resources, first.path);
  let home = davProperty(initial, "caldav", "calendar-home-set");
  let homeBase = first.path;
  if (!home) {
    const principal = davProperty(initial, "dav", "current-user-principal");
    if (!principal)
      throw new Error(
        "The calendar service did not identify the account principal.",
      );
    const path = target(davHref(principal), `${davOrigin()}${first.path}`);
    const principalResponse = await propfind(path, "0", DISCOVERY);
    home = davProperty(
      selected(principalResponse.resources, principalResponse.path),
      "caldav",
      "calendar-home-set",
    );
    homeBase = principalResponse.path;
  }
  if (!home)
    throw new Error("The calendar service did not identify the calendar home.");
  const homePath = target(davHref(home), `${davOrigin()}${homeBase}`);
  const listing = await propfind(homePath, "1", CALENDARS);
  selected(listing.resources, listing.path);
  const prefix = listing.path.endsWith("/") ? listing.path : `${listing.path}/`;
  const seen = new Set<string>();
  const calendars = listing.resources.flatMap((entry) => {
    const path = target(entry.href, `${davOrigin()}${listing.path}`);
    if (seen.has(path))
      throw new Error(
        "The calendar service returned duplicate discovery metadata.",
      );
    seen.add(path);
    if (path !== listing.path && !path.startsWith(prefix))
      return invalidTarget();
    if (!davIsCalendar(entry)) return [];
    const name = davProperty(entry, "dav", "displayname")?.text;
    if (!name)
      throw new Error("The calendar service returned an unnamed calendar.");
    return [{ path, name }];
  });
  return { connectionId, calendars };
}
