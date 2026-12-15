import { appApiPath, appPath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import {
  IconBrandApple,
  IconBrandWindows,
  IconCheck,
  IconDownload,
  IconTerminal2,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { desktopDownloadEnglish } from "../desktop-download-i18n";

export function meta() {
  return [
    { title: desktopDownloadEnglish.pageTitle },
    { name: "description", content: desktopDownloadEnglish.pageDescription },
  ];
}

type PlatformId = "mac" | "windows" | "linux";

interface ReleaseAsset {
  name: string;
  url: string;
  size: number;
  kind: string;
}

interface DesktopRelease {
  version: string;
  tag: string;
  pub_date: string | null;
  assets: ReleaseAsset[];
}

const VARIANTS = [
  {
    id: "mac",
    label: "macOS",
    kinds: ["mac-universal", "mac-arm64", "mac-x64"],
    icon: IconBrandApple,
  },
  {
    id: "windows",
    label: "Windows",
    kinds: ["windows-exe"],
    icon: IconBrandWindows,
  },
  {
    id: "linux",
    label: "Linux",
    kinds: ["linux-appimage", "linux-deb", "linux-rpm"],
    icon: IconTerminal2,
  },
] as const;

function detectPlatform(): PlatformId | null {
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return "windows";
  if (/Mac/i.test(ua)) return "mac";
  if (/Linux|X11/i.test(ua) && !/Android/i.test(ua)) return "linux";
  return null;
}

function assetsForKinds(
  release: DesktopRelease | undefined,
  kinds: readonly string[],
): ReleaseAsset[] {
  if (!release) return [];
  return kinds.flatMap((kind) => {
    const asset = release.assets.find((a) => a.kind === kind);
    return asset ? [asset] : [];
  });
}

function pickAsset(
  release: DesktopRelease | undefined,
  kinds: readonly string[],
): ReleaseAsset | null {
  if (!release) return null;
  for (const kind of kinds) {
    const asset = release.assets.find((a) => a.kind === kind);
    if (asset) return asset;
  }
  return null;
}

async function fetchRelease(): Promise<DesktopRelease> {
  const res = await fetch(appApiPath("/api/desktop-latest.json"));
  if (!res.ok) throw new Error(`Release lookup failed (${res.status})`);
  return (await res.json()) as DesktopRelease;
}

export default function DownloadPage() {
  const t = useT();
  const [detected, setDetected] = useState<PlatformId | null>(null);
  const [startedAssetName, setStartedAssetName] = useState<string | null>(
    null,
  );
  const {
    data: release,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["desktop-release"],
    queryFn: fetchRelease,
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    setDetected(detectPlatform());
  }, []);

  const available = VARIANTS.flatMap((variant) => {
    const asset = pickAsset(release, variant.kinds);
    return asset ? [{ variant, asset }] : [];
  });
  const primary =
    available.find((entry) => entry.variant.id === detected) ?? available[0];
  const detectedLabel = VARIANTS.find((v) => v.id === detected)?.label;
  const unavailableLabel =
    release && detectedLabel && primary?.variant.label !== detectedLabel
      ? detectedLabel
      : null;

  const assetLabel = (asset: ReleaseAsset) => {
    switch (asset.kind) {
      case "mac-arm64":
        return t("desktopDownload.appleSilicon");
      case "mac-x64":
        return t("desktopDownload.intel");
      case "mac-universal":
      case "linux-appimage":
        return t("desktopDownload.universal");
      case "linux-deb":
        return t("desktopDownload.debian");
      case "linux-rpm":
        return t("desktopDownload.rpm");
      default:
        return t("desktopDownload.installer");
    }
  };
  const extension = (asset: ReleaseAsset) => asset.name.split(".").pop();
  const downloadHref = (asset: ReleaseAsset) =>
    appApiPath(`/api/desktop-download?asset=${encodeURIComponent(asset.name)}`);
  const primaryAssets = primary
    ? assetsForKinds(release, primary.variant.kinds)
    : [];
  const alternative =
    primaryAssets.find((a) => a.url !== primary?.asset.url) ?? null;
  const startedAsset =
    primaryAssets.find((a) => a.name === startedAssetName) ?? null;
  // Browsers do not reliably report Mac CPU architecture, so a Mac visitor
  // gets an explicit button per Mac installer in the release instead of
  // whichever asset happens to sort first.
  const primaryButtons =
    primary?.variant.id === "mac"
      ? primaryAssets.map((asset) => ({
          asset,
          platformLabel:
            asset.kind === "mac-universal"
              ? primary.variant.label
              : assetLabel(asset),
        }))
      : primary
        ? [{ asset: primary.asset, platformLabel: primary.variant.label }]
        : [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/40">
        <div className="mx-auto flex h-16 max-w-[1300px] items-center gap-3 border-x border-border/40 px-6 sm:px-10">
          <span className="flex items-center gap-2 font-semibold tracking-tight">
            <img
              src={appPath("/agent-native-icon-light.svg")}
              alt=""
              aria-hidden="true"
              className="block h-4 w-auto shrink-0 dark:hidden"
            />
            <img
              src={appPath("/agent-native-icon-dark.svg")}
              alt=""
              aria-hidden="true"
              className="hidden h-4 w-auto shrink-0 dark:block"
            />
            Agent-Native
          </span>
          <a
            href={appPath("/")}
            className="ms-auto text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {t("desktopDownload.openDispatch")}
          </a>
        </div>
      </header>

      <main>
        <section className="border-b border-border/40">
          <div className="mx-auto flex max-w-[1300px] flex-col items-center border-x border-border/40 px-6 pb-24 pt-28 text-center sm:px-10 sm:pt-36">
            <h1 className="text-[28px] font-medium tracking-tight sm:text-[56px] sm:leading-[1.05]">
              {t("desktopDownload.title")}
            </h1>
            <p className="mt-6 max-w-[560px] text-base leading-snug text-muted-foreground sm:text-lg">
              {t("desktopDownload.subtitle")}
            </p>

            <div className="mt-10 flex flex-col items-center gap-3">
              {primary ? (
                primaryButtons.map(({ asset, platformLabel }) => (
                  <Button
                    key={asset.name}
                    asChild
                    size="lg"
                    className="h-10 min-w-[252px] gap-2"
                  >
                    <a
                      href={downloadHref(asset)}
                      download={asset.name}
                      onClick={() => setStartedAssetName(asset.name)}
                    >
                      {startedAssetName === asset.name ? (
                        <IconCheck className="size-5" />
                      ) : (
                        <IconDownload className="size-5" />
                      )}
                      {startedAssetName === asset.name
                        ? t("desktopDownload.downloadStarted")
                        : t("desktopDownload.downloadFor", {
                            platform: platformLabel,
                          })}
                    </a>
                  </Button>
                ))
              ) : isError ? (
                <div className="flex flex-col items-center gap-3">
                  <p role="alert" className="text-sm text-muted-foreground">
                    {t("desktopDownload.loadError")}
                  </p>
                  <Button variant="outline" onClick={() => void refetch()}>
                    {t("desktopDownload.retry")}
                  </Button>
                </div>
              ) : (
                <Skeleton className="h-10 w-[252px] rounded-md" />
              )}

              {primary?.variant.id !== "mac" && primary && alternative ? (
                <a
                  href={downloadHref(alternative)}
                  download={alternative.name}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {assetLabel(alternative)}
                </a>
              ) : null}

              {startedAsset ? (
                <p aria-live="polite" className="text-xs text-muted-foreground">
                  <a
                    href={downloadHref(startedAsset)}
                    download={startedAsset.name}
                    className="underline underline-offset-2 hover:text-foreground"
                  >
                    {t("desktopDownload.downloadAgain")}
                  </a>
                </p>
              ) : null}

              {unavailableLabel ? (
                <p className="text-xs text-muted-foreground">
                  {t("desktopDownload.unavailableFor", {
                    platform: unavailableLabel,
                  })}
                </p>
              ) : null}
            </div>
          </div>
        </section>

        {available.length > 0 ? (
          <section>
            <div className="mx-auto flex max-w-[1300px] items-center border-x border-b border-border/40 px-6 py-5 sm:px-8">
              <span className="font-mono text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                {t("desktopDownload.allPlatforms")}
              </span>
            </div>
            <div className="mx-auto grid max-w-[1300px] grid-cols-1 border-x border-b border-border/40 sm:grid-cols-3">
              {available.map(({ variant }, index) => {
                const Icon = variant.icon;
                return (
                  <div
                    key={variant.id}
                    className={`flex min-h-48 flex-col gap-5 p-6 sm:p-8 ${
                      index < available.length - 1
                        ? "border-b border-border/40 sm:border-e sm:border-b-0"
                        : ""
                    }`}
                  >
                    <Icon
                      size={24}
                      stroke={1.5}
                      className="text-foreground"
                      aria-hidden="true"
                    />
                    <h2 className="text-lg font-medium">{variant.label}</h2>
                    <div className="-mx-3 flex flex-col items-stretch gap-0.5">
                      {assetsForKinds(release, variant.kinds).map((asset) => (
                        <a
                          key={asset.url}
                          href={downloadHref(asset)}
                          download={asset.name}
                          className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                        >
                          <span>{assetLabel(asset)}</span>
                          <span className="font-mono text-[11px] text-muted-foreground/70">
                            {extension(asset)}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
