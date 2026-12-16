import { layout, route, type RouteConfig } from "@react-router/dev/routes";
import { flatRoutes } from "@react-router/fs-routes";

const workspaceRoutes = await flatRoutes({
  ignoredRouteFiles: [
    "**/*.test.{ts,tsx}",
    "**/*.spec.{ts,tsx}",
    "**/workspace-layout.tsx",
    "**/mail-workspace.tsx",
    "**/card-layout.tsx",
    "**/card.*.tsx",
  ],
});

const sharedWorkspaceRouteIds = new Set([
  "routes/_index",
  "routes/home",
  "routes/search_",
  "routes/search.$query",
]);
const usesSharedWorkspace = ({ id }: { id?: string }) =>
  id !== undefined && sharedWorkspaceRouteIds.has(id);

export default [
  layout("routes/workspace-layout.tsx", [
    layout(
      "routes/mail-workspace.tsx",
      workspaceRoutes.filter(usesSharedWorkspace),
    ),
    ...workspaceRoutes.filter((entry) => !usesSharedWorkspace(entry)),
  ]),
  layout("routes/card-layout.tsx", [
    route("card/compose", "routes/card.compose.tsx"),
    route("card/digest", "routes/card.digest.tsx"),
  ]),
] satisfies RouteConfig;
