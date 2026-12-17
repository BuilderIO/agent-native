type PreloadableLazyComponent = {
  _init?: (payload: unknown) => unknown;
  _payload?: unknown;
};

export function preloadLazyComponent(component: unknown): void {
  const lazy = component as PreloadableLazyComponent;
  if (typeof lazy._init === "function" && lazy._payload !== undefined) {
    lazy._init(lazy._payload);
  }
}
