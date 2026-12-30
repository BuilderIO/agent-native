import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import { isBetaDocsDeployment } from "./deployment-links";

const ENV_OVERRIDE =
  import.meta.env.VITE_APPS_DOMAIN_CUTOVER?.trim().toLowerCase();

export const LAUNCH_APP_SLUGS = [
  "mail",
  "calendar",
  "content",
  "team-chat",
  "design",
  "clips",
] as const;

export type LaunchAppSlug = (typeof LAUNCH_APP_SLUGS)[number];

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
  const [hostname, setHostname] = useState<string>();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    setHostname(window.location.hostname);
  }, []);

  return isAppsDomainCutoverEnabled({
    hostname: hostname ?? "",
    search: hostname === undefined ? "" : searchParams.toString(),
  });
}

export function appsDomainCutoverPreviewQuery(searchParams: URLSearchParams) {
  return ENV_OVERRIDE !== "true" &&
    ENV_OVERRIDE !== "false" &&
    searchParams.get("appsCutover") === "1"
    ? "?appsCutover=1"
    : "";
}
