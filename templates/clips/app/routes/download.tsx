import {
  appPath,
  WorkspaceAppMountResolutionError,
} from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import { docsUrl } from "@agent-native/core/shared";
import {
  IconBrandApple,
  IconBrandChrome,
  IconHelpCircle,
} from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import enMessages from "@/i18n/en-US";
import {
  clipsChromeExtensionUrl,
  useClipsChromeExtensionEnabled,
} from "@/lib/capture-install-options";
import { desktopDownloadUrl } from "@/lib/desktop-download";

const CHROME_EXTENSION_DOCS_URL = docsUrl("template-clips-capture-everywhere", {
  hash: "browser-logs-with-the-chrome-extension",
});

export function meta() {
  return [{ title: enMessages.downloadRoute.pageTitle }];
}

function getDownloadHeaderPath(path: string): string | undefined {
  try {
    return appPath(path);
  } catch (error) {
    if (!(error instanceof WorkspaceAppMountResolutionError)) throw error;
    return undefined;
  }
}

export default function DownloadPage() {
  const t = useT();
  const chromeExtensionEnabled = useClipsChromeExtensionEnabled();
  const brandHref = getDownloadHeaderPath("/");
  const lightIconSrc = getDownloadHeaderPath("/agent-native-icon-light.svg");
  const darkIconSrc = getDownloadHeaderPath("/agent-native-icon-dark.svg");
  const libraryHref = getDownloadHeaderPath("/library");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/40">
        <div className="mx-auto flex h-16 max-w-[1300px] items-center gap-3 border-x border-border/40 px-6 sm:px-10">
          <a
            href={brandHref}
            className="flex items-center gap-2 font-semibold tracking-tight"
          >
            {lightIconSrc !== undefined && (
              <img
                src={lightIconSrc}
                alt=""
                aria-hidden="true"
                className="block h-4 w-auto shrink-0 dark:hidden"
              />
            )}
            {darkIconSrc !== undefined && (
              <img
                src={darkIconSrc}
                alt=""
                aria-hidden="true"
                className="hidden h-4 w-auto shrink-0 dark:block"
              />
            )}
            <span>Clips</span>
          </a>
          {libraryHref !== undefined && (
            <a
              href={libraryHref}
              className="ms-auto text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {t("downloadRoute.backToLibrary")}
            </a>
          )}
        </div>
      </header>

      <main>
        <section className="border-b border-border/40">
          <div className="mx-auto flex max-w-[1300px] flex-col items-center border-x border-border/40 px-6 pb-24 pt-36 text-center sm:px-10">
            <h1 className="text-4xl font-medium tracking-tight sm:text-[56px] sm:leading-[1.05]">
              {t("captureInstall.desktopTitle")}
            </h1>
            <Button asChild size="lg" className="mt-10 gap-2">
              <a href={desktopDownloadUrl}>
                <IconBrandApple aria-hidden="true" />
                {t("downloadRoute.downloadFor", {
                  platform: "macOS (Apple Silicon)",
                })}
              </a>
            </Button>
          </div>
        </section>

        {chromeExtensionEnabled && (
          <section className="mx-auto max-w-[1300px] border-x border-b border-border/40">
            <div className="flex flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:px-8">
              <IconBrandChrome
                size={24}
                stroke={1.5}
                className="text-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-medium">
                  {t("downloadRoute.chromeTitle")}
                </h2>
                <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                  {t("captureInstall.chromeDescription")}
                </p>
              </div>
              <a
                href={CHROME_EXTENSION_DOCS_URL}
                target="_blank"
                rel="noreferrer"
                aria-label={t("downloadRoute.chromeTitle")}
                title={t("downloadRoute.chromeTitle")}
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <IconHelpCircle className="size-3" aria-hidden="true" />
              </a>
              <Button
                asChild={Boolean(clipsChromeExtensionUrl)}
                disabled={!clipsChromeExtensionUrl}
                variant="outline"
                size="sm"
              >
                {clipsChromeExtensionUrl ? (
                  <a
                    href={clipsChromeExtensionUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <IconBrandChrome className="h-4 w-4" />
                    {t("downloadRoute.installChrome")}
                  </a>
                ) : (
                  <>
                    <IconBrandChrome className="h-4 w-4" />
                    {t("downloadRoute.chromePending")}
                  </>
                )}
              </Button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
