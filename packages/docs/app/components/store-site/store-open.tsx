import { useT } from "@agent-native/core/client/i18n";
import { IconCopy, IconCheck } from "@tabler/icons-react";
import { useState } from "react";

import { SITE_URL } from "../../seo";
import { Button } from "../website-redesign/ds/button";
import { Input } from "../website-redesign/ds/input";
import { isLinuxOnly } from "./store-content";
import { storeDestination, type StoreTarget } from "./store-destination";
import { useDesktopDownloadPath, useMobileDevice } from "./store-site-flag";

export function CopyDesktopLink({ href }: { href: string }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const url = SITE_URL + href;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("manual");
    }
  }
  if (state === "manual") {
    return (
      <Input
        readOnly
        value={url}
        aria-label={t("downloadPage.copyDesktop")}
        autoFocus
        onFocus={(event) => event.currentTarget.select()}
      />
    );
  }
  return (
    <Button
      variant="cta"
      className="max-w-full whitespace-normal!"
      icon={null}
      onClick={() => void copy()}
      aria-live="polite"
    >
      {state === "copied" ? (
        <IconCheck size={16} aria-hidden />
      ) : (
        <IconCopy size={16} aria-hidden />
      )}
      {t(state === "copied" ? "common.copied" : "downloadPage.copyDesktop")}
    </Button>
  );
}

export function StoreActions(target: StoreTarget) {
  const t = useT();
  const mobile = useMobileDevice();
  const destination = storeDestination(target);
  const download = useDesktopDownloadPath(destination);
  if (!destination) return null;
  const { app, mod, directMod, search } = destination;
  if (mobile) return <CopyDesktopLink key={download} href={download} />;
  const primary = (
    <Button
      variant="cta"
      href={download}
      className="max-w-full whitespace-normal! text-center"
    >
      {isLinuxOnly(app.id)
        ? t("downloadPage.platforms.linux.primary")
        : mod
          ? t("store.modDetail.get")
          : t("header.download")}
    </Button>
  );
  return (
    <div
      className={`flex max-w-full flex-wrap items-center gap-x-5 gap-y-3 ${mod ? "justify-end" : ""}`}
    >
      {!mod && primary}
      <a
        href={destination.desktop}
        className="text-sm font-medium underline-offset-4 hover:underline!"
      >
        {search
          ? t("downloadPage.findApp", { app: app.name })
          : mod && !directMod
            ? t("store.open", { app: app.name })
            : t("store.openInAgentNative")}
      </a>
      {mod && primary}
    </div>
  );
}
