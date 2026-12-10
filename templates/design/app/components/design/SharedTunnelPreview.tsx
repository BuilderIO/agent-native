import { useT } from "@agent-native/core/client/i18n";
import { ButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
import { ExternalLinkIcon } from "@radix-ui/react-icons";

export function SharedTunnelPreview({ url }: { url: string }) {
  const t = useT();
  const hostname = new URL(url).hostname;
  return (
    <div className="absolute bottom-2 start-2 z-50 rounded-control border border-line bg-surface-raised p-1 shadow-elevation-1">
      <ButtonLink
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        size="sm"
        variant="ghost"
      >
        <ExternalLinkIcon />
        {t("designEditor.livePreview.openLive", { hostname })}
      </ButtonLink>
    </div>
  );
}
