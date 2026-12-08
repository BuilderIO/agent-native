import { useEffect, useState } from "react";

import { isBetaDocsDeployment } from "./deployment-links";

const ENV_OVERRIDE =
  import.meta.env.VITE_APPS_DOMAIN_CUTOVER?.trim().toLowerCase();

const APP_ROUTES = new Map([
  ["mail", "mail-2"],
  ["calendar", "calendar-2"],
  ["content", "content-2"],
  ["chat", "slack-2"],
  ["slides", "decks-2"],
  ["analytics", "analytics-2"],
  ["forms", "forms-2"],
  ["clips", "clips"],
  ["design", "design"],
  ["dispatch", "dispatch"],
  ["tasks", "tasks-2"],
  ["brain", "brain-2"],
]);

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
  const [enabled, setEnabled] = useState(ENV_OVERRIDE === "true");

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
  const route = APP_ROUTES.get(slug);
  return route ? `https://apps.agent-native.com/${route}` : legacyAppUrl(slug);
}

export function legacyAppUrl(slug: string) {
  return `https://${slug}.agent-native.com`;
}
