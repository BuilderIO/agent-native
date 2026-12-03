// Internal: not exported from package.json. Public callers use the function.
/**
 * Text of `resolveMcpAppEmbedBasePath` for inline browser scripts. It is a
 * literal, not `fn.toString()`: the SSR and client bundles compile this module
 * differently (renames, minification, lowering), and React hydrates the
 * first-paint `<script>` body against the server markup byte for byte. Keep it
 * behaviorally identical to `resolveMcpAppEmbedBasePath` in
 * `mcp-app-widget-embed.ts`; `mcp-app-widget-embed.spec.ts` runs both over one
 * table.
 */
export const MCP_APP_EMBED_BASE_PATH_RESOLVER_SOURCE = String.raw`function resolveMcpAppEmbedBasePath(mode, value, options) {
  if (options === undefined) options = {};
  var resolveWorkspacePath = function (pathname, options) {
    var normalize = function (value) {
      if (typeof value !== "string") return "";
      var trimmed = value.trim();
      if (!trimmed || trimmed === "/") return "";
      return "/" + trimmed.replace(/^\/+/, "").replace(/\/+$/, "");
    };
    var matches = function (basePath) {
      return Boolean(basePath) &&
        (pathname === basePath || pathname.startsWith(basePath + "/"));
    };
    var configuredPath = normalize(options.workspaceAppPath);
    var explicitRootPath =
      options.explicitRootPath === true ||
      (typeof options.workspaceAppPath === "string" &&
        options.workspaceAppPath.trim().length > 0 &&
        configuredPath === "");
    var fallbackPath = normalize(options.fallbackPath);
    var routerBasePath = normalize(options.routerBasePath);

    var matchingHostPaths = [routerBasePath, configuredPath]
      .filter(function (basePath) { return basePath && matches(basePath); })
      .sort(function (left, right) { return right.length - left.length; });
    var matchingHostPath = matchingHostPaths[0];
    if (matchingHostPath && !options.preferDeclaredMounts) {
      return matchingHostPath;
    }

    var declaredMounts = (
      Array.isArray(options.workspaceAppMountPaths)
        ? options.workspaceAppMountPaths
        : []
    )
      .filter(function (value) { return typeof value === "string"; })
      .map(normalize)
      .filter(Boolean);
    var matchingMount = declaredMounts
      .filter(function (basePath) { return matches(basePath); })
      .sort(function (left, right) { return right.length - left.length; })[0];
    if (matchingHostPath && options.preferDeclaredMounts) {
      return [matchingHostPath, matchingMount]
        .filter(function (basePath) { return Boolean(basePath); })
        .sort(function (left, right) { return right.length - left.length; })[0];
    }

    var segment = pathname.split("/").find(Boolean);
    if (!segment) {
      if (explicitRootPath) return "";
      return fallbackPath || undefined;
    }
    var frameworkRoutePrefix =
      normalize(options.frameworkRoutePrefix) || "/_agent-native";
    if (
      "/" + segment === "/_agent-native" ||
      "/" + segment === frameworkRoutePrefix ||
      segment === "api"
    ) {
      if (options.preferDeclaredMounts) {
        return explicitRootPath ? "" : undefined;
      }
      return fallbackPath;
    }
    if (matchingMount) return matchingMount;
    if (explicitRootPath) return "";
    if (
      options.preferDeclaredMounts &&
      Array.isArray(options.workspaceAppMountPaths)
    ) {
      return undefined;
    }
    return fallbackPath || undefined;
  };

  if (mode === "workspace-path") {
    return typeof value === "string"
      ? resolveWorkspacePath(value, options)
      : undefined;
  }

  if (typeof value !== "string" || !value.startsWith("/")) return undefined;

  var url = new URL(value, "http://agent-native.invalid");
  var markers = [
    options.frameworkRoutePrefix || "/_agent-native",
    "/_agent-native",
  ];
  for (var m = 0; m < markers.length; m++) {
    var marker = markers[m];
    for (
      var index = url.pathname.indexOf(marker);
      index > 0;
      index = url.pathname.indexOf(marker, index + 1)
    ) {
      var end = index + marker.length;
      if (end === url.pathname.length || url.pathname[end] === "/") {
        var prefix = url.pathname.slice(0, index).trim();
        return prefix ? "/" + prefix.replace(/^\/+|\/+$/g, "") : "";
      }
    }
  }
  if (!options.workspaceRuntime) return undefined;

  var segments = url.pathname.split("/").filter(Boolean);
  var firstSegment = segments[0];
  var routePrefix = options.frameworkRoutePrefix || "/_agent-native";
  var fallbackPath =
    segments.length > 1 &&
    firstSegment &&
    "/" + firstSegment !== "/_agent-native" &&
    "/" + firstSegment !== routePrefix &&
    firstSegment !== "api"
      ? "/" + firstSegment
      : "";
  return resolveWorkspacePath(url.pathname, Object.assign({}, options, {
    fallbackPath: fallbackPath,
    preferDeclaredMounts: true,
  }));
}`;
