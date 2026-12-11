import { defineAction, embedApp } from "@agent-native/core";
import { fail } from "@agent-native/core/action";
import {
  applyText,
  hasCollabState,
  seedFromText,
} from "@agent-native/core/collab";
import { nextFreeName } from "@agent-native/core/free-name";
import { buildDeepLink } from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { and, desc, eq, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { designChangeResource } from "../server/lib/design-change-resource.js";
import {
  mutateDesignData,
  type DesignDataRecord,
} from "../server/lib/design-data-mutation.js";
import { snapshotDesignBeforeAgentEdit } from "../server/lib/design-versions.js";
import { resolveLocalhostConnectionScope } from "../server/lib/localhost-connection.js";
import {
  assertVisualEditBoardFileCount,
  visualEditCapabilityConnectionClause,
} from "../server/lib/visual-edit-capability.js";
import { withDesignSourceMutationTransaction } from "../server/source-workspace.js";
import {
  mergeCanvasFramePlacements,
  nextCanvasFramePosition,
  nextFreeCanvasRowY,
  parseCanvasFrameGeometryById,
  type CanvasFrameGeometry,
  type CanvasFramePlacement,
} from "../shared/canvas-frames.js";
import { getRotatedFrameCorners } from "../shared/canvas-math.js";
import { isUniqueConstraintViolation } from "../shared/db-conflict.js";
import { getOverviewScreenFileIds } from "../shared/design-files.js";
import { designOutputWriteReceipt } from "../shared/generation-output-receipt.js";
import { getResponsiveBreakpointWidths } from "../shared/responsive-frame-layout.js";
import {
  makeLocalhostRouteId,
  titleFromRoutePath,
  type LocalhostDesignRouteManifest,
} from "../shared/source-mode.js";

const routeInputSchema = z.object({
  routeId: z.string().optional(),
  connectionId: z.string().optional(),
  path: z.string().optional(),
  url: z.string().optional(),
  title: z.string().optional(),
  sourceFile: z.string().optional(),
  sourceKind: z.enum(["react-router", "html", "manual"]).optional(),
  screenshotUrl: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  z: z.number().optional(),
});

type LocalhostScreenInput = z.infer<typeof routeInputSchema>;

function designDeepLink(designId: string): string {
  return buildDeepLink({
    app: "design",
    view: "editor",
    params: { designId, editorView: "overview" },
    to: `/design/${encodeURIComponent(designId)}`,
  });
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function parseDesignDataSnapshot(
  designId: string,
  value: string | null,
): DesignDataRecord {
  if (value === null) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (isRecord(parsed)) return parsed;
  } catch {
    // The error below deliberately refuses to discard malformed legacy data.
  }
  throw new Error(
    `Design "${designId}" has invalid data JSON. Refusing to overwrite it; repair or restore the design data before retrying.`,
  );
}

function jsonValuesEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  try {
    return JSON.stringify(left) === JSON.stringify(right);
  } catch {
    return false;
  }
}

interface PlacementIntent {
  fileId: string;
  filename: string;
  fallback: CanvasFramePlacement;
  existedAtStart: boolean;
  owns: {
    x: boolean;
    y: boolean;
    width: boolean;
    height: boolean;
    z: boolean;
  };
}

function placementAgainstLatest(
  intent: PlacementIntent,
  latest: CanvasFrameGeometry | undefined,
): CanvasFramePlacement {
  const choose = (key: keyof PlacementIntent["owns"]): number | undefined =>
    intent.owns[key]
      ? intent.fallback[key]
      : (latest?.[key] ?? intent.fallback[key]);

  return {
    fileId: intent.fileId,
    filename: intent.filename,
    x: choose("x"),
    y: choose("y"),
    width: choose("width"),
    height: choose("height"),
    z: choose("z"),
    rotation: latest?.rotation,
  };
}

function screenFrameBounds(
  frame: CanvasFrameGeometry,
  fileId: string,
  metadataByFileId: Record<string, unknown>,
) {
  const rawMetadata = metadataByFileId[fileId];
  const metadata = isRecord(rawMetadata) ? rawMetadata : {};
  const width = frame.width ?? metadataNumber(metadata, "width") ?? 0;
  const height = frame.height ?? metadataNumber(metadata, "height") ?? 0;
  if (width <= 0 || height <= 0) return null;
  const corners = getRotatedFrameCorners({
    x: frame.x ?? 0,
    y: frame.y ?? 0,
    width,
    height,
    rotation: frame.rotation ?? 0,
  });
  const xs = corners.map((point) => point.x);
  const ys = corners.map((point) => point.y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function frameBoundsOverlap(
  left: NonNullable<ReturnType<typeof screenFrameBounds>>,
  right: NonNullable<ReturnType<typeof screenFrameBounds>>,
) {
  return (
    left.width > 0 &&
    left.height > 0 &&
    right.width > 0 &&
    right.height > 0 &&
    left.x < right.x + right.width &&
    left.x + left.width > right.x &&
    left.y < right.y + right.height &&
    left.y + left.height > right.y
  );
}

function normalizeBaseUrl(value: string): string {
  const parsed = new URL(value);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("devServerUrl must be an http(s) URL");
  }
  parsed.hash = "";
  return parsed.toString().replace(/\/$/, "");
}

function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    normalized === "localhost" ||
    normalized === "::1" ||
    normalized === "0.0.0.0"
  ) {
    return true;
  }
  return /^127(?:\.\d{1,3}){3}$/.test(normalized);
}

function canonicalLoopbackHostname(hostname: string): string {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return ["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(normalized)
    ? "default-loopback"
    : normalized;
}

function loopbackOriginsMatch(left: string, right: string): boolean {
  const leftUrl = new URL(left);
  const rightUrl = new URL(right);
  return (
    leftUrl.protocol === rightUrl.protocol &&
    leftUrl.port === rightUrl.port &&
    isLoopbackHostname(leftUrl.hostname) &&
    isLoopbackHostname(rightUrl.hostname) &&
    canonicalLoopbackHostname(leftUrl.hostname) ===
      canonicalLoopbackHostname(rightUrl.hostname)
  );
}

function withLocalhostProtocol(value: string): string {
  const raw = value.trim();
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) return raw;
  if (
    /^(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\]|::1)(?::\d+)?(?:[/?#]|$)/i.test(
      raw,
    )
  ) {
    return `http://${raw}`;
  }
  return raw;
}

export function routeUrl(
  baseUrl: string,
  route: { path?: string; url?: string },
) {
  const raw = route.url ?? route.path ?? "/";
  let parsed: URL;
  try {
    parsed = new URL(withLocalhostProtocol(raw), `${baseUrl}/`);
  } catch {
    throw new Error(
      `Invalid localhost screen URL "${raw}". Use a path like /pricing or an http(s) localhost URL.`,
    );
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Localhost screen URL must be an http(s) URL: ${raw}`);
  }
  const base = new URL(baseUrl);
  if (parsed.origin !== base.origin) {
    const equivalentLoopbackOrigin = loopbackOriginsMatch(
      parsed.origin,
      base.origin,
    );
    const separateLoopbackOrigin =
      isLoopbackHostname(parsed.hostname) && isLoopbackHostname(base.hostname);
    if (!separateLoopbackOrigin) {
      throw new Error(
        `Localhost screen URL must stay on the connected dev server or another loopback origin (${base.origin}): ${raw}`,
      );
    }
    if (equivalentLoopbackOrigin) {
      parsed.protocol = base.protocol;
      parsed.host = base.host;
    }
  }
  parsed.hash = "";
  return parsed.toString();
}

export function pathFromUrl(baseUrl: string, url: string, fallback?: string) {
  try {
    const parsed = new URL(url);
    const base = new URL(baseUrl);
    if (
      parsed.origin === base.origin ||
      (isLoopbackHostname(parsed.hostname) && isLoopbackHostname(base.hostname))
    ) {
      return `${parsed.pathname}${parsed.search}` || "/";
    }
  } catch {
    // Fall through to the provided fallback.
  }
  return fallback ?? "/";
}

export function slugForPath(pathOrUrl: string, includeOrigin = false) {
  const parsed = (() => {
    try {
      const url = new URL(withLocalhostProtocol(pathOrUrl));
      return includeOrigin
        ? `${url.host}${url.pathname}${url.search}`
        : url.pathname + url.search;
    } catch {
      return pathOrUrl;
    }
  })();
  const slug = parsed
    .replace(/^\/+/, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return (slug || "home").slice(0, 80);
}

function uniqueFilename(
  pathOrUrl: string,
  used: Set<string>,
  preferred?: string,
  includeOrigin = false,
) {
  const base =
    preferred ?? `localhost-${slugForPath(pathOrUrl, includeOrigin)}.html`;
  const filename = nextFreeName(
    /\.[^.]+$/.test(base) ? base : `${base}.html`,
    used,
  );
  used.add(filename);
  return filename;
}

const MAX_FILENAME_INSERT_ATTEMPTS = 5;

export function viewportFilename(
  pathOrUrl: string,
  width: number,
  height: number,
  includeOrigin = false,
) {
  const viewport = `${Math.round(width)}x${Math.round(height)}`;
  const discriminator = includeOrigin
    ? `-${makeLocalhostRouteId(pathOrUrl).split("-").pop()}`
    : "";
  return `localhost-${slugForPath(pathOrUrl, includeOrigin)}${discriminator}-${viewport}.html`;
}

function metadataNumber(
  metadata: Record<string, unknown> | undefined,
  key: "width" | "height",
) {
  const value = metadata?.[key];
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function metadataForFile(
  fileId: string,
  screenMetadata: Record<string, unknown>,
  localhostScreens: Record<string, unknown>,
): Record<string, unknown> | undefined {
  const primary = screenMetadata[fileId];
  if (isRecord(primary)) return primary;
  const legacy = localhostScreens[fileId];
  return isRecord(legacy) ? legacy : undefined;
}

function routeUrlsMatch(
  left: string,
  right: string,
  options: { includeSearch?: boolean } = {},
): boolean {
  try {
    const includeSearch = options.includeSearch ?? true;
    const leftUrl = new URL(left);
    const rightUrl = new URL(right);
    const sameOrigin =
      leftUrl.origin === rightUrl.origin ||
      loopbackOriginsMatch(leftUrl.origin, rightUrl.origin);
    return (
      sameOrigin &&
      leftUrl.pathname === rightUrl.pathname &&
      (!includeSearch || leftUrl.search === rightUrl.search)
    );
  } catch {
    // coercion-ok: malformed persisted screen URLs are not route matches.
    return false;
  }
}

function canonicalRouteUrl(baseUrl: string, value: string): string {
  try {
    return routeUrl(baseUrl, { url: value });
  } catch {
    // coercion-ok: route resolution validates malformed URLs before placement.
    return value;
  }
}

function metadataMatchesRoute(
  metadata: Record<string, unknown> | undefined,
  args: {
    connectionId: string;
    routeId: string;
    path: string;
    url: string;
    content?: string;
    connectionAmbiguous: boolean;
  },
): boolean {
  if (!metadata || metadata.sourceType !== "localhost") return false;
  const storedConnectionId = metadata.connectionId;
  if (
    typeof storedConnectionId === "string" &&
    storedConnectionId !== args.connectionId
  ) {
    return false;
  }
  if (typeof storedConnectionId !== "string" && args.connectionAmbiguous) {
    return false;
  }
  const storedUrlMatches = [metadata.url, metadata.previewUrl].some(
    (value) => typeof value === "string" && routeUrlsMatch(value, args.url),
  );
  const storedContentMatches =
    typeof args.content === "string" && routeUrlsMatch(args.content, args.url);
  const hasStoredRouteHint =
    typeof metadata.url === "string" || typeof metadata.previewUrl === "string";
  if (hasStoredRouteHint && !storedUrlMatches && !storedContentMatches) {
    return false;
  }
  const hasRouteIdentity =
    storedConnectionId === args.connectionId ||
    storedUrlMatches ||
    storedContentMatches;
  return (
    storedUrlMatches ||
    storedContentMatches ||
    (hasRouteIdentity &&
      (metadata.routeId === args.routeId || metadata.path === args.path))
  );
}

export default defineAction({
  description:
    "Create or refresh URL-backed localhost screens in a design project. " +
    "Use after connect-localhost to place local app routes on the overview " +
    "canvas as iframe-backed artboards with editable URL metadata.",
  schema: z.object({
    designId: z.string().describe("Design project ID to add screens to."),
    pageId: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Page (list-design-pages) that receives the screens. Omit for the first page.",
      ),
    connectionId: z
      .string()
      .optional()
      .describe(
        "Localhost connection ID from connect-localhost. Omit to use the latest connection.",
      ),
    routes: z
      .preprocess(
        (value) => (typeof value === "string" ? JSON.parse(value) : value),
        z.array(routeInputSchema).optional(),
      )
      .describe(
        "Routes or localhost URL states to place. Each may include path, url, connectionId, title, width, height, x/y/z. Absolute URLs can target any registered loopback connection.",
      ),
    paths: z
      .preprocess(
        (value) => (typeof value === "string" ? JSON.parse(value) : value),
        z.array(z.string()).optional(),
      )
      .describe("Shortcut for routes when only paths/URLs are needed."),
    preserveExistingFramePositions: z
      .boolean()
      .optional()
      .describe(
        "Set when route x/y values come from an automatic grid so existing screens stay in place.",
      ),
    defaultWidth: z
      .number()
      .positive()
      .optional()
      .describe("Default iframe viewport width. Defaults to 1280."),
    defaultHeight: z
      .number()
      .positive()
      .optional()
      .describe("Default iframe viewport height. Defaults to 900."),
    startX: z
      .number()
      .optional()
      .describe(
        "Left edge for new screens. Defaults to the right of existing frames.",
      ),
    startY: z
      .number()
      .optional()
      .describe(
        "Top edge for new screens. Defaults to the topmost existing frame.",
      ),
    gap: z.number().optional().default(160),
  }),
  mcpApp: {
    compactCatalog: true,
    resource: embedApp({
      title: "Local visual edit",
      description: "Open local URL-backed screens in Design overview mode.",
      iframeTitle: "Agent-Native Design",
      openLabel: "Open overview",
      height: 680,
    }),
  },
  capabilityScopes: ["visual-edit"],
  run: async (
    {
      designId,
      pageId,
      connectionId,
      routes,
      paths,
      preserveExistingFramePositions,
      defaultWidth,
      defaultHeight,
      startX,
      startY,
      gap,
    },
    context,
  ) => {
    await assertAccess("design", designId, "editor");
    await snapshotDesignBeforeAgentEdit(designId, context);
    const { ownerEmail, orgId } = await resolveLocalhostConnectionScope({
      designId,
    });
    const db = getDb();

    const capabilityClause = await visualEditCapabilityConnectionClause();
    const scopeClauses = [
      eq(schema.designLocalhostConnections.ownerEmail, ownerEmail),
      orgId
        ? eq(schema.designLocalhostConnections.orgId, orgId)
        : isNull(schema.designLocalhostConnections.orgId),
      ...(capabilityClause ? [capabilityClause] : []),
    ];
    const connectionClauses = [...scopeClauses];
    if (connectionId) {
      connectionClauses.push(
        eq(schema.designLocalhostConnections.id, connectionId),
      );
    }

    const [connection] = await db
      .select()
      .from(schema.designLocalhostConnections)
      .where(and(...connectionClauses))
      .orderBy(desc(schema.designLocalhostConnections.updatedAt))
      .limit(1);

    if (!connection) {
      fail(
        connectionId
          ? `No localhost connection found for ${connectionId}.`
          : "No localhost connection found. Run connect-localhost first.",
        { errorCode: "localhost_connection_required" },
      );
    }

    const primaryDevServerUrl = normalizeBaseUrl(connection.devServerUrl);
    let scopedConnections = [connection];
    let allConnectionsLoaded = false;
    const loadScopedConnections = async () => {
      if (allConnectionsLoaded) return scopedConnections;
      scopedConnections = await db
        .select()
        .from(schema.designLocalhostConnections)
        .where(and(...scopeClauses))
        .orderBy(desc(schema.designLocalhostConnections.updatedAt));
      allConnectionsLoaded = true;
      return scopedConnections;
    };
    const connectionOriginMatches = (left: string, right: string) => {
      try {
        const leftUrl = new URL(left);
        const rightUrl = new URL(right);
        return (
          leftUrl.origin === rightUrl.origin ||
          loopbackOriginsMatch(leftUrl.toString(), rightUrl.toString())
        );
      } catch {
        // coercion-ok: malformed persisted connection URLs cannot match a route.
        return false;
      }
    };
    const resolveRouteConnection = async (
      input: LocalhostScreenInput,
      urlHint?: string,
    ) => {
      if (input.connectionId) {
        const target = (await loadScopedConnections()).find(
          (candidate) => candidate.id === input.connectionId,
        );
        if (!target) {
          fail(`No localhost connection found for ${input.connectionId}.`, {
            errorCode: "localhost_connection_required",
          });
        }
        if (
          urlHint &&
          !connectionOriginMatches(
            urlHint,
            normalizeBaseUrl(target.devServerUrl),
          )
        ) {
          fail(
            `Route URL ${urlHint} does not match localhost connection ${input.connectionId} (${target.devServerUrl}).`,
            { errorCode: "localhost_connection_mismatch" },
          );
        }
        return target;
      }
      if (!urlHint) {
        return connection;
      }
      const matchingConnections = (await loadScopedConnections()).filter(
        (candidate) =>
          connectionOriginMatches(
            urlHint,
            normalizeBaseUrl(candidate.devServerUrl),
          ),
      );
      if (matchingConnections.length === 0) {
        fail(
          `No localhost connection is registered for ${new URL(urlHint).origin}. Connect that local app first, then add its URL again.`,
          { errorCode: "localhost_connection_required" },
        );
      }
      if (matchingConnections.length > 1) {
        fail(
          `Multiple localhost connections are registered for ${new URL(urlHint).origin}. Pass the route's connectionId to choose the app with the correct root.`,
          { errorCode: "localhost_connection_ambiguous" },
        );
      }
      return matchingConnections[0]!;
    };
    const manifestForConnection = (sourceConnection: typeof connection) => {
      const devServerUrl = normalizeBaseUrl(sourceConnection.devServerUrl);
      return parseJson<LocalhostDesignRouteManifest>(
        sourceConnection.routeManifest,
        {
          version: 1,
          sourceType: "localhost",
          devServerUrl,
          rootPath: sourceConnection.rootPath ?? undefined,
          routes: [],
          generatedAt: sourceConnection.updatedAt ?? new Date(0).toISOString(),
        },
      );
    };
    const routeManifestCache = new Map<
      string,
      {
        manifest: LocalhostDesignRouteManifest;
        byPath: Map<string, LocalhostDesignRouteManifest["routes"][number]>;
        byUrl: Map<string, LocalhostDesignRouteManifest["routes"][number]>;
        byId: Map<string, LocalhostDesignRouteManifest["routes"][number]>;
      }
    >();
    const manifestIndexesForConnection = (
      sourceConnection: typeof connection,
    ) => {
      const cached = routeManifestCache.get(sourceConnection.id);
      if (cached) return cached;
      const manifest = manifestForConnection(sourceConnection);
      const indexed = {
        manifest,
        byPath: new Map(manifest.routes.map((route) => [route.path, route])),
        byUrl: new Map(
          manifest.routes.flatMap((route) =>
            route.url
              ? [[canonicalRouteUrl(manifest.devServerUrl, route.url), route]]
              : [],
          ),
        ),
        byId: new Map(manifest.routes.map((route) => [route.id, route])),
      };
      routeManifestCache.set(sourceConnection.id, indexed);
      return indexed;
    };
    const primaryManifest = manifestIndexesForConnection(connection);
    const requestedRoutes: LocalhostScreenInput[] = routes?.length
      ? routes
      : paths?.length
        ? paths.map((path) => ({ path }))
        : primaryManifest.manifest.routes.map((route) => ({
            routeId: route.id,
            connectionId: route.connectionId,
            path: route.path,
            url: route.url,
            title: route.title,
            sourceFile: route.sourceFile,
            sourceKind: route.sourceKind,
            screenshotUrl: route.screenshotUrl,
            metadata: route.metadata,
            width:
              typeof route.metadata?.width === "number"
                ? route.metadata.width
                : undefined,
            height:
              typeof route.metadata?.height === "number"
                ? route.metadata.height
                : undefined,
          }));

    if (requestedRoutes.length === 0) {
      throw new Error(
        "No routes were provided and the localhost manifest has no routes.",
      );
    }

    const devServerUrl = primaryDevServerUrl;

    const [design] = await db
      .select({ data: schema.designs.data })
      .from(schema.designs)
      .where(eq(schema.designs.id, designId))
      .limit(1);
    if (!design) throw new Error(`Design "${designId}" not found.`);
    const prevData = parseDesignDataSnapshot(designId, design.data);
    const existingCanvasFrames = parseCanvasFrameGeometryById(
      prevData.canvasFrames,
    );
    const existingMetadata = isRecord(prevData.screenMetadata)
      ? (prevData.screenMetadata as Record<string, unknown>)
      : {};
    const existingLocalhostScreens = isRecord(prevData.localhostScreens)
      ? (prevData.localhostScreens as Record<string, unknown>)
      : {};
    const existingFiles = await db
      .select()
      .from(schema.designFiles)
      .where(eq(schema.designFiles.designId, designId));
    const existingByFilename = new Map(
      existingFiles.map((file) => [file.filename, file]),
    );
    const usedFilenames = new Set(existingFiles.map((file) => file.filename));
    const now = new Date().toISOString();
    const layoutGap = gap ?? 160;
    const responsiveBreakpointWidths = getResponsiveBreakpointWidths(
      prevData.breakpointSet,
    );
    const defaultPosition = nextCanvasFramePosition(
      existingCanvasFrames,
      layoutGap,
      {
        responsiveLayout: {
          screenFileIds: getOverviewScreenFileIds(existingFiles),
          screenMetadataByFileId: existingMetadata,
          breakpointWidths: responsiveBreakpointWidths,
        },
      },
    );
    const layoutStartX = startX ?? defaultPosition.x;
    const layoutStartY = startY ?? defaultPosition.y;
    let layoutCursorX = layoutStartX;
    const savedScreens: Array<{
      id: string;
      filename: string;
      title: string;
      path: string;
      url: string;
      routeId: string;
      sourceFile?: string;
      sourceKind?: "react-router" | "html" | "manual";
      screenshotUrl?: string;
      routeMetadata?: Record<string, unknown>;
      connectionId: string;
      devServerUrl: string;
      bridgeUrl?: string | null;
      previewToken?: string | null;
      width: number;
      height: number;
    }> = [];
    const placementIntents: PlacementIntent[] = [];
    const seenRouteRequestKeys = new Set<string>();
    let placementIndex = 0;

    for (let index = 0; index < requestedRoutes.length; index += 1) {
      const input = requestedRoutes[index]!;
      const primaryManifestRoute =
        (input.url
          ? primaryManifest.byUrl.get(
              canonicalRouteUrl(
                primaryManifest.manifest.devServerUrl,
                input.url,
              ),
            )
          : undefined) ??
        (input.routeId ? primaryManifest.byId.get(input.routeId) : undefined) ??
        (!input.url && input.path
          ? primaryManifest.byPath.get(input.path)
          : undefined);
      const routeInput =
        input.connectionId || !primaryManifestRoute?.connectionId
          ? input
          : { ...input, connectionId: primaryManifestRoute.connectionId };
      const rawUrl =
        input.url ??
        primaryManifestRoute?.url ??
        input.path ??
        primaryManifestRoute?.path;
      const hasUrlHint =
        input.url !== undefined || primaryManifestRoute?.url !== undefined;
      const hintedUrl =
        !routeInput.connectionId && rawUrl && hasUrlHint
          ? routeUrl(primaryDevServerUrl, { url: rawUrl })
          : undefined;
      const routeConnection = await resolveRouteConnection(
        routeInput,
        hintedUrl,
      );
      const routeDevServerUrl = normalizeBaseUrl(routeConnection.devServerUrl);
      const routeManifest = manifestIndexesForConnection(routeConnection);
      const manifestRoute =
        (input.url
          ? routeManifest.byUrl.get(
              canonicalRouteUrl(routeManifest.manifest.devServerUrl, input.url),
            )
          : undefined) ??
        (input.routeId ? routeManifest.byId.get(input.routeId) : undefined) ??
        (!input.url && input.path
          ? routeManifest.byPath.get(input.path)
          : undefined) ??
        (routeConnection.id === connection.id &&
        (!primaryManifestRoute?.connectionId ||
          primaryManifestRoute.connectionId === routeConnection.id)
          ? primaryManifestRoute
          : undefined);
      const primaryRouteForSelectedConnection =
        primaryManifestRoute &&
        (primaryManifestRoute.connectionId === routeConnection.id ||
          (!input.connectionId &&
            primaryManifestRoute.url !== undefined &&
            rawUrl !== undefined &&
            routeUrlsMatch(primaryManifestRoute.url, rawUrl)))
          ? primaryManifestRoute
          : undefined;
      const url = routeUrl(routeDevServerUrl, {
        path:
          input.path ??
          manifestRoute?.path ??
          primaryRouteForSelectedConnection?.path,
        url:
          input.url ??
          manifestRoute?.url ??
          primaryRouteForSelectedConnection?.url,
      });
      if (!connectionOriginMatches(routeDevServerUrl, url)) {
        fail(
          `Route URL ${url} does not match localhost connection ${routeConnection.id} (${routeConnection.devServerUrl}).`,
          { errorCode: "localhost_connection_mismatch" },
        );
      }
      const path = pathFromUrl(
        routeDevServerUrl,
        url,
        input.path ??
          manifestRoute?.path ??
          primaryRouteForSelectedConnection?.path ??
          "/",
      );
      const isSecondaryConnection = routeConnection.id !== connection.id;
      const routeId =
        input.routeId ??
        manifestRoute?.id ??
        primaryRouteForSelectedConnection?.id ??
        makeLocalhostRouteId(
          isSecondaryConnection &&
            (Boolean(input.connectionId) ||
              primaryManifestRoute?.connectionId === routeConnection.id)
            ? `${routeConnection.id}:${path}`
            : isSecondaryConnection
              ? url
              : path,
        );
      const title =
        input.title ??
        manifestRoute?.title ??
        primaryRouteForSelectedConnection?.title ??
        titleFromRoutePath(path);
      const sourceFile =
        input.sourceFile ??
        manifestRoute?.sourceFile ??
        primaryRouteForSelectedConnection?.sourceFile;
      const sourceKind =
        input.sourceKind ??
        manifestRoute?.sourceKind ??
        primaryRouteForSelectedConnection?.sourceKind;
      const screenshotUrl =
        input.screenshotUrl ??
        manifestRoute?.screenshotUrl ??
        primaryRouteForSelectedConnection?.screenshotUrl;
      const routeMetadata = {
        ...(primaryRouteForSelectedConnection?.metadata ?? {}),
        ...(manifestRoute?.metadata ?? {}),
        ...(input.metadata ?? {}),
      };
      const sameOriginSecondaryConnection =
        isSecondaryConnection &&
        connectionOriginMatches(primaryDevServerUrl, url);
      const includeOriginInFilename =
        sameOriginSecondaryConnection ||
        !connectionOriginMatches(primaryDevServerUrl, url);
      const filenameKey = sameOriginSecondaryConnection
        ? `${routeConnection.id}:${path}`
        : includeOriginInFilename
          ? url
          : path;
      const sameOriginConnectionCount = (await loadScopedConnections()).filter(
        (candidate) =>
          connectionOriginMatches(
            routeDevServerUrl,
            normalizeBaseUrl(candidate.devServerUrl),
          ),
      ).length;
      const filenameDiscriminator = includeOriginInFilename
        ? `-${makeLocalhostRouteId(filenameKey).split("-").pop()}`
        : "";
      const basePreferredFilename = `localhost-${slugForPath(filenameKey, includeOriginInFilename)}${filenameDiscriminator}.html`;
      const routeMatchArgs = {
        connectionId: routeConnection.id,
        routeId,
        path,
        url,
        connectionAmbiguous: sameOriginConnectionCount > 1,
      };
      const routeCandidates = existingFiles.filter((file) =>
        metadataMatchesRoute(
          metadataForFile(file.id, existingMetadata, existingLocalhostScreens),
          { ...routeMatchArgs, content: file.content },
        ),
      );
      const filenameBase = existingByFilename.get(basePreferredFilename);
      const existingBase =
        filenameBase &&
        metadataMatchesRoute(
          metadataForFile(
            filenameBase.id,
            existingMetadata,
            existingLocalhostScreens,
          ),
          { ...routeMatchArgs, content: filenameBase.content },
        )
          ? filenameBase
          : routeCandidates.find(
              (candidate) => candidate.filename === basePreferredFilename,
            );
      const requestedViewportExplicitly =
        input.width !== undefined ||
        input.height !== undefined ||
        defaultWidth !== undefined ||
        defaultHeight !== undefined;
      const existingBaseMetadata = existingBase
        ? metadataForFile(
            existingBase.id,
            existingMetadata,
            existingLocalhostScreens,
          )
        : undefined;
      const existingBaseFrame = existingBase
        ? existingCanvasFrames[existingBase.id]
        : undefined;
      const existingBaseWidth =
        existingBaseFrame?.width ??
        metadataNumber(existingBaseMetadata, "width");
      const existingBaseHeight =
        existingBaseFrame?.height ??
        metadataNumber(existingBaseMetadata, "height");
      const requestedWidth =
        input.width ??
        defaultWidth ??
        existingBaseWidth ??
        metadataNumber(routeMetadata, "width") ??
        1280;
      const requestedHeight =
        input.height ??
        defaultHeight ??
        existingBaseHeight ??
        metadataNumber(routeMetadata, "height") ??
        900;
      const viewportDiffersFromBase =
        (typeof existingBaseWidth === "number" &&
          existingBaseWidth !== requestedWidth) ||
        (typeof existingBaseHeight === "number" &&
          existingBaseHeight !== requestedHeight);
      const preferredFilename =
        existingBase && requestedViewportExplicitly && viewportDiffersFromBase
          ? viewportFilename(
              filenameKey,
              requestedWidth,
              requestedHeight,
              includeOriginInFilename,
            )
          : basePreferredFilename;
      const preferredExisting = existingByFilename.get(preferredFilename);
      const matchingPreferredExisting =
        preferredExisting &&
        metadataMatchesRoute(
          metadataForFile(
            preferredExisting.id,
            existingMetadata,
            existingLocalhostScreens,
          ),
          { ...routeMatchArgs, content: preferredExisting.content },
        )
          ? preferredExisting
          : undefined;
      let existing =
        matchingPreferredExisting ??
        routeCandidates.find((candidate) => {
          const frame = existingCanvasFrames[candidate.id];
          const metadata = metadataForFile(
            candidate.id,
            existingMetadata,
            existingLocalhostScreens,
          );
          const candidateWidth =
            frame?.width ?? metadataNumber(metadata, "width");
          const candidateHeight =
            frame?.height ?? metadataNumber(metadata, "height");
          return requestedViewportExplicitly
            ? candidateWidth === requestedWidth &&
                candidateHeight === requestedHeight
            : candidate === existingBase;
        }) ??
        (!requestedViewportExplicitly ? routeCandidates[0] : undefined);
      let filename =
        existing?.filename ??
        uniqueFilename(
          filenameKey,
          usedFilenames,
          preferredFilename,
          includeOriginInFilename,
        );
      let fileId = existing?.id ?? nanoid();
      const existingScreenMetadata = existing
        ? metadataForFile(
            existing.id,
            existingMetadata,
            existingLocalhostScreens,
          )
        : undefined;
      const existingFrame = existing
        ? existingCanvasFrames[existing.id]
        : undefined;
      const width =
        input.width ??
        defaultWidth ??
        existingFrame?.width ??
        metadataNumber(existingScreenMetadata, "width") ??
        metadataNumber(routeMetadata, "width") ??
        1280;
      const height =
        input.height ??
        defaultHeight ??
        existingFrame?.height ??
        metadataNumber(existingScreenMetadata, "height") ??
        metadataNumber(routeMetadata, "height") ??
        900;
      const routeRequestKey = `${routeConnection.id}::${url}::${width}x${height}`;
      if (seenRouteRequestKeys.has(routeRequestKey)) continue;
      seenRouteRequestKeys.add(routeRequestKey);

      if (existing) {
        const updated = await withDesignSourceMutationTransaction(
          designId,
          async (tx) => {
            const [current] = await tx
              .select({ id: schema.designFiles.id })
              .from(schema.designFiles)
              .where(
                and(
                  eq(schema.designFiles.id, existing!.id),
                  eq(schema.designFiles.designId, designId),
                ),
              )
              .limit(1);
            if (!current) return false;
            await tx
              .update(schema.designFiles)
              .set({ content: url, fileType: "html", updatedAt: now })
              .where(eq(schema.designFiles.id, existing!.id));
            return true;
          },
        );
        if (updated) {
          if (await hasCollabState(existing.id)) {
            await applyText(existing.id, url, "content", "agent");
          } else {
            await seedFromText(existing.id, url);
          }
        } else {
          existing = undefined;
        }
      }
      if (!existing) {
        for (let attempt = 0; ; attempt += 1) {
          try {
            await withDesignSourceMutationTransaction(designId, async (tx) => {
              await assertVisualEditBoardFileCount(designId, tx);
              await tx.insert(schema.designFiles).values({
                id: fileId,
                designId,
                filename,
                fileType: "html",
                pageId: pageId ?? null,
                content: url,
                createdAt: now,
                updatedAt: now,
              });
            });
            await seedFromText(fileId, url);
            break;
          } catch (err) {
            if (
              !isUniqueConstraintViolation(err) ||
              attempt >= MAX_FILENAME_INSERT_ATTEMPTS
            ) {
              throw err;
            }
            // Cross-request race: this snapshot's `existingFiles` query ran
            // before another call committed its insert. Only adopt the
            // winner when its persisted URL proves it is the same route;
            // otherwise retry with a distinct filename so a lossy primary
            // slug cannot overwrite a different route.
            const [winner] = await db
              .select()
              .from(schema.designFiles)
              .where(
                and(
                  eq(schema.designFiles.designId, designId),
                  eq(schema.designFiles.filename, filename),
                ),
              )
              .limit(1);
            if (!winner) throw err;
            if (
              typeof winner.content === "string" &&
              routeUrlsMatch(winner.content, url)
            ) {
              fileId = winner.id;
              await withDesignSourceMutationTransaction(designId, (tx) =>
                tx
                  .update(schema.designFiles)
                  .set({ content: url, fileType: "html", updatedAt: now })
                  .where(
                    and(
                      eq(schema.designFiles.id, winner.id),
                      eq(schema.designFiles.designId, designId),
                    ),
                  ),
              );
              if (await hasCollabState(winner.id)) {
                await applyText(winner.id, url, "content", "agent");
              } else {
                await seedFromText(winner.id, url);
              }
              break;
            }
            filename = uniqueFilename(
              filenameKey,
              usedFilenames,
              preferredFilename,
              includeOriginInFilename,
            );
            fileId = nanoid();
          }
        }
      }

      savedScreens.push({
        id: fileId,
        filename,
        title,
        path,
        url,
        routeId,
        sourceFile,
        sourceKind,
        screenshotUrl,
        routeMetadata,
        connectionId: routeConnection.id,
        devServerUrl: routeDevServerUrl,
        bridgeUrl: routeConnection.bridgeUrl,
        previewToken: routeConnection.previewToken,
        width,
        height,
      });
      const frameX = preserveExistingFramePositions
        ? (existingFrame?.x ?? input.x ?? layoutCursorX)
        : (input.x ?? existingFrame?.x ?? layoutCursorX);
      const fallbackPlacement: CanvasFramePlacement = {
        fileId,
        filename,
        x: frameX,
        y: preserveExistingFramePositions
          ? (existingFrame?.y ?? input.y ?? layoutStartY)
          : (input.y ?? existingFrame?.y ?? layoutStartY),
        width,
        height,
        z: input.z ?? existingFrame?.z ?? placementIndex,
      };
      const nextFramePosition = nextCanvasFramePosition(
        {
          [fileId]: {
            x: fallbackPlacement.x,
            y: fallbackPlacement.y,
            width,
            height,
            rotation: existingFrame?.rotation,
          },
        },
        layoutGap,
        {
          responsiveLayout: {
            screenFileIds: [fileId],
            screenMetadataByFileId: {
              [fileId]: { ...routeMetadata, width, height },
            },
            breakpointWidths: responsiveBreakpointWidths,
          },
        },
      );
      layoutCursorX = Math.max(layoutCursorX, nextFramePosition.x);
      placementIndex += 1;
      placementIntents.push({
        fileId,
        filename,
        fallback: fallbackPlacement,
        existedAtStart: Boolean(existingFrame),
        owns: {
          x:
            input.x !== undefined &&
            (!preserveExistingFramePositions || !existingFrame),
          y:
            input.y !== undefined &&
            (!preserveExistingFramePositions || !existingFrame),
          width: input.width !== undefined || defaultWidth !== undefined,
          height: input.height !== undefined || defaultHeight !== undefined,
          z: input.z !== undefined,
        },
      });
    }

    let lastOwnedMetadata = new Map<string, Record<string, unknown>>();
    let lastOwnedFrameFields = new Map<string, Partial<CanvasFrameGeometry>>();

    const { data: persistedData } = await mutateDesignData({
      designId,
      mutate: (currentData, { updatedAt }) => {
        const latestFrames = parseCanvasFrameGeometryById(
          currentData.canvasFrames,
        );
        const previousMetadata = isRecord(currentData.screenMetadata)
          ? { ...currentData.screenMetadata }
          : {};
        const placementCandidates = placementIntents.map((intent) =>
          placementAgainstLatest(intent, latestFrames[intent.fileId]),
        );
        const newPlacementIndexes = placementCandidates.flatMap(
          (placement, index) => {
            if (
              !placement.fileId ||
              placementIntents[index]?.existedAtStart ||
              placementIntents[index]?.owns.y ||
              latestFrames[placement.fileId]
            ) {
              return [];
            }
            return [index];
          },
        );
        const defaultYPlacementIndexes = newPlacementIndexes.filter(
          (index) => !placementIntents[index]?.owns.y,
        );
        const overlapsExistingFrame = defaultYPlacementIndexes.some((index) => {
          const placement = placementCandidates[index];
          if (!placement?.fileId) return false;
          const bounds = screenFrameBounds(
            placement,
            placement.fileId,
            previousMetadata,
          );
          if (!bounds) return false;
          return Object.entries(latestFrames).some(([fileId, frame]) => {
            const existingBounds = screenFrameBounds(
              frame,
              fileId,
              previousMetadata,
            );
            return Boolean(
              existingBounds && frameBoundsOverlap(bounds, existingBounds),
            );
          });
        });
        let placements = placementCandidates;
        if (overlapsExistingFrame && defaultYPlacementIndexes.length > 0) {
          const placementMetadata = {
            ...previousMetadata,
            ...Object.fromEntries(
              savedScreens.map((screen) => {
                const previousScreenMetadata = previousMetadata[screen.id];
                return [
                  screen.id,
                  {
                    ...(isRecord(previousScreenMetadata)
                      ? previousScreenMetadata
                      : {}),
                    width: screen.width,
                    height: screen.height,
                  },
                ];
              }),
            ),
          };
          const screenFileIds = new Set([
            ...Object.keys(latestFrames),
            ...getOverviewScreenFileIds(existingFiles),
            ...savedScreens.map((screen) => screen.id),
          ]);
          const nextRowY = nextFreeCanvasRowY(
            currentData.canvasFrames,
            layoutGap,
            {
              responsiveLayout: {
                screenFileIds: Array.from(screenFileIds),
                screenMetadataByFileId: placementMetadata,
                breakpointWidths: getResponsiveBreakpointWidths(
                  currentData.breakpointSet,
                ),
              },
            },
          );
          const firstNewRowY = Math.min(
            ...defaultYPlacementIndexes.map(
              (index) => placementCandidates[index]?.y ?? 0,
            ),
          );
          const rowOffset = Math.max(0, nextRowY - firstNewRowY);
          placements = placementCandidates.map((placement, index) =>
            defaultYPlacementIndexes.includes(index)
              ? { ...placement, y: (placement.y ?? 0) + rowOffset }
              : placement,
          );
        }
        const mergedFrames = mergeCanvasFramePlacements({
          existing: currentData.canvasFrames,
          placements,
          resolveFileId: (placement) => placement.fileId,
        });
        const previousLocalhostScreens = isRecord(currentData.localhostScreens)
          ? { ...currentData.localhostScreens }
          : {};
        const nextOwnedMetadata = new Map<string, Record<string, unknown>>();
        const nextOwnedFrameFields = new Map<
          string,
          Partial<CanvasFrameGeometry>
        >();

        for (const screen of savedScreens) {
          const currentMetadata = isRecord(previousMetadata[screen.id])
            ? (previousMetadata[screen.id] as Record<string, unknown>)
            : {};
          const currentLocalhostMetadata = isRecord(
            previousLocalhostScreens[screen.id],
          )
            ? (previousLocalhostScreens[screen.id] as Record<string, unknown>)
            : {};
          const frame = mergedFrames.canvasFrames[screen.id] ?? {};
          const ownedMetadata: Record<string, unknown> = {
            sourceType: "localhost",
            previewState: "live",
            title: screen.title,
            width: frame.width ?? screen.width,
            height: frame.height ?? screen.height,
            url: screen.url,
            previewUrl: screen.url,
            connectionId: screen.connectionId,
            routeId: screen.routeId,
            path: screen.path,
            bridgeUrl: screen.bridgeUrl ?? undefined,
            previewToken: screen.previewToken ?? undefined,
          };
          if (screen.sourceFile !== undefined) {
            ownedMetadata.sourceFile = screen.sourceFile;
          }
          if (screen.sourceKind !== undefined) {
            ownedMetadata.sourceKind = screen.sourceKind;
          }
          if (screen.screenshotUrl !== undefined) {
            ownedMetadata.screenshotUrl = screen.screenshotUrl;
          }

          const mergedRouteMetadata = (
            primary: Record<string, unknown>,
            counterpart: Record<string, unknown>,
          ) => ({
            ...(isRecord(counterpart.routeMetadata)
              ? counterpart.routeMetadata
              : {}),
            ...(isRecord(primary.routeMetadata) ? primary.routeMetadata : {}),
            ...(screen.routeMetadata ?? {}),
          });

          previousMetadata[screen.id] = {
            ...currentLocalhostMetadata,
            ...currentMetadata,
            ...ownedMetadata,
            routeMetadata: mergedRouteMetadata(
              currentMetadata,
              currentLocalhostMetadata,
            ),
          };
          previousLocalhostScreens[screen.id] = {
            ...currentMetadata,
            ...currentLocalhostMetadata,
            ...ownedMetadata,
            routeMetadata: mergedRouteMetadata(
              currentLocalhostMetadata,
              currentMetadata,
            ),
          };
          nextOwnedMetadata.set(screen.id, {
            ...ownedMetadata,
            routeMetadata: screen.routeMetadata ?? {},
          });

          const placementIntent = placementIntents.find(
            (intent) => intent.fileId === screen.id,
          );
          const ownedFrameFields: Partial<CanvasFrameGeometry> = {};
          if (placementIntent) {
            for (const key of ["x", "y", "width", "height", "z"] as const) {
              if (
                !placementIntent.existedAtStart ||
                placementIntent.owns[key]
              ) {
                ownedFrameFields[key] = frame[key];
              }
            }
          }
          nextOwnedFrameFields.set(screen.id, ownedFrameFields);
        }

        lastOwnedMetadata = nextOwnedMetadata;
        lastOwnedFrameFields = nextOwnedFrameFields;
        return {
          ...currentData,
          sourceType: "localhost",
          sourceMode: "localhost",
          connectionId: connection.id,
          canvasFrames: mergedFrames.canvasFrames,
          screenMetadata: previousMetadata,
          localhostScreens: previousLocalhostScreens,
          updatedAt,
        };
      },
      isApplied: (data) => {
        if (
          data.sourceType !== "localhost" ||
          data.sourceMode !== "localhost" ||
          data.connectionId !== connection.id
        ) {
          return false;
        }
        const frames = parseCanvasFrameGeometryById(data.canvasFrames);
        const metadataById = isRecord(data.screenMetadata)
          ? data.screenMetadata
          : {};
        const localhostById = isRecord(data.localhostScreens)
          ? data.localhostScreens
          : {};

        for (const screen of savedScreens) {
          const frame = frames[screen.id];
          if (!frame) return false;
          for (const [key, expected] of Object.entries(
            lastOwnedFrameFields.get(screen.id) ?? {},
          )) {
            if (
              !jsonValuesEqual(
                frame[key as keyof CanvasFrameGeometry],
                expected,
              )
            ) {
              return false;
            }
          }

          const expectedMetadata = lastOwnedMetadata.get(screen.id) ?? {};
          for (const rawMetadata of [
            metadataById[screen.id],
            localhostById[screen.id],
          ]) {
            if (!isRecord(rawMetadata)) return false;
            for (const [key, expected] of Object.entries(expectedMetadata)) {
              if (key === "routeMetadata") {
                if (!isRecord(rawMetadata.routeMetadata)) return false;
                for (const [routeKey, routeValue] of Object.entries(
                  expected as Record<string, unknown>,
                )) {
                  if (
                    !jsonValuesEqual(
                      rawMetadata.routeMetadata[routeKey],
                      routeValue,
                    )
                  ) {
                    return false;
                  }
                }
              } else if (!jsonValuesEqual(rawMetadata[key], expected)) {
                return false;
              }
            }
          }
        }
        return true;
      },
    });

    const persistedFrames = parseCanvasFrameGeometryById(
      persistedData.canvasFrames,
    );
    const resultScreens = savedScreens.map((screen) => ({
      ...screen,
      width: persistedFrames[screen.id]?.width ?? screen.width,
      height: persistedFrames[screen.id]?.height ?? screen.height,
    }));
    const placedFrames = placementIntents.map((intent) => ({
      fileId: intent.fileId,
      filename: intent.filename,
      frame:
        persistedFrames[intent.fileId] ??
        parseCanvasFrameGeometryById({
          [intent.fileId]: intent.fallback,
        })[intent.fileId] ??
        {},
    }));

    return {
      designId,
      _receipt: designOutputWriteReceipt(designId, savedScreens.length),
      connectionId: connection.id,
      devServerUrl,
      bridgeUrl: connection.bridgeUrl ?? null,
      screenCount: savedScreens.length,
      screens: resultScreens,
      placedFrames,
      overview: true,
      urlPath: `/design/${designId}`,
    };
  },
  link: ({ result }) => {
    if (!result || typeof result !== "object") return null;
    const designId = (result as { designId?: string }).designId;
    if (!designId) return null;
    return {
      url: designDeepLink(designId),
      label: "Open overview",
      view: "editor",
    };
  },
  changeResource: (p, result) => designChangeResource(p.designId, result),
});
