let route: "base-ui" | undefined;

export function setAgentKitControlsRoute(next: "base-ui" | undefined): void {
  route = next;
}

export function getAgentKitControlsRoute(): "base-ui" | undefined {
  return route;
}
