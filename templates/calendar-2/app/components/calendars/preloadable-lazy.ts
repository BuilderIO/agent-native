import { createElement, lazy, useRef, type ComponentType } from "react";

const RETRY_AFTER_MS = 1000;

/**
 * A lazy component whose module can be fetched before its first render.
 *
 * `React.lazy` suspends on its first render even when the module is already in
 * memory, and React keeps a revealed Suspense fallback up for at least 300 ms.
 * A preloaded event surface therefore still opened ~330 ms after its fallback.
 * Once `preload` has settled, a new mount renders the module directly and never
 * suspends; before that it falls back to the ordinary lazy path.
 */
export function preloadableLazy<P extends object>(
  load: () => Promise<ComponentType<P>>,
): {
  isLoaded: () => boolean;
  Component: ComponentType<P>;
  preload: () => Promise<ComponentType<P>>;
} {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const preload = () => {
    pending ??= load().then(
      (component) => {
        loaded = component;
        return component;
      },
      (error: unknown) => {
        pending = null;
        failedAt = Date.now();
        throw error;
      },
    );
    return pending;
  };
  const createLazy = () => lazy(async () => ({ default: await preload() }));
  const replaced = new WeakSet<ComponentType<P>>();
  let Lazy = createLazy();
  let failedAt = 0;
  const current = () => {
    if (failedAt !== 0 && Date.now() - failedAt >= RETRY_AFTER_MS) {
      replaced.add(Lazy);
      Lazy = createLazy();
      failedAt = 0;
    }
    return Lazy;
  };
  function PreloadableLazy(props: P) {
    const chosen = useRef<ComponentType<P> | null>(null);
    const next = loaded ?? current();
    if (chosen.current === null || replaced.has(chosen.current))
      chosen.current = next;
    return createElement(chosen.current, props);
  }
  return {
    Component: PreloadableLazy,
    preload,
    isLoaded: () => loaded !== null,
  };
}
