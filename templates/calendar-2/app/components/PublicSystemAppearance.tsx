import { ThemeProvider } from "next-themes";
import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";

const DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";
const PUBLIC_APPEARANCE_STORAGE_KEY = "public-system-appearance";

type PublicAppearance = "light" | "dark";

function mediaQuery(): MediaQueryList | null {
  if (typeof window === "undefined") return null;
  if (typeof window.matchMedia !== "function") return null;
  return window.matchMedia(DARK_SCHEME_QUERY);
}

function subscribe(onChange: () => void): () => void {
  const media = mediaQuery();
  if (!media) return () => {};
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getSnapshot(): PublicAppearance | undefined {
  const media = mediaQuery();
  if (!media) return undefined;
  return media.matches ? "dark" : "light";
}

function getServerSnapshot(): undefined {
  return undefined;
}

export function PublicSystemAppearance({ children }: { children: ReactNode }) {
  const appearance = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      forcedTheme={appearance}
      storageKey={PUBLIC_APPEARANCE_STORAGE_KEY}
    >
      {children}
    </ThemeProvider>
  );
}
