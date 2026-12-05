import { useEffect, useState } from "react";

import { isBetaDocsDeployment } from "./deployment-links";

const ENV_OVERRIDE =
  import.meta.env.VITE_APPS_DOMAIN_CUTOVER?.trim().toLowerCase();

const APP_ROUTES: Record<string, string> = {
  slides: "decks",
  clips: "meeting-notes",
  dispatch: "slack",
};

export const LEGACY_APP_SLUGS = [
  "design",
  "slides",
  "clips",
  "plan",
  "content",
  "analytics",
  "mail",
  "forms",
  "assets",
  "calendar",
  "dispatch",
  "chat",
  "tasks",
] as const;

export function isAppsDomainCutoverEnabled({
  hostname,
  search,
  override = ENV_OVERRIDE,
}: {
  hostname: string;
  search: string;
  override?: string | undefined;
}) {
  const normalizedOverride =
    typeof override === "string" ? override.trim().toLowerCase() : undefined;
  if (normalizedOverride === "true" || normalizedOverride === "false") {
    return normalizedOverride === "true";
  }
  return (
    isBetaDocsDeployment(hostname) ||
    new URLSearchParams(search).get("appsCutover") === "1"
  );
}

export function useAppsDomainCutover() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    setEnabled(
      isAppsDomainCutoverEnabled({
        hostname: window.location.hostname,
        search: window.location.search,
      }),
    );
  }, []);

  return enabled;
}

export function appsDomainUrl(slug: string) {
  return `https://apps.agent-native.com/${APP_ROUTES[slug] ?? slug}`;
}

export function legacyAppUrl(slug: string) {
  return `https://${slug === "plan" ? "plan" : slug}.agent-native.com`;
}
