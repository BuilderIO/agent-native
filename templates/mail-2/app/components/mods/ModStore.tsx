import type { ModStoreTab } from "@agent-native/toolkit/app/house/mod-store";
import {
  ModStore,
  useModStoreAvailable,
} from "@agent-native/toolkit/app/house/mod-store-ui";
import { setClientAppState } from "@agent-native/core/client/application-state";
import { useT } from "@agent-native/core/client/i18n";
import { Badge } from "@agent-native/toolkit/ui/badge";
import {
  IconCheck,
  IconCircleDot,
  IconFlag,
  IconListCheck,
  IconPuzzle,
} from "@tabler/icons-react";
import { useEffect, useState, type CSSProperties } from "react";
import { useSearchParams } from "react-router";

import {
  checkModManifest,
  MOD_STORE_SURFACE_KEY,
  modIdSchema,
  type ModSummary,
} from "../../../shared/mods";
import { cn } from "../../lib/utils";
import { useDemoMode } from "../experience/DemoModeProvider";
import { Button } from "../ui/button";
import { DialogContent } from "../ui/dialog";
import { ModControl } from "./ModControl";

function reportSurface(
  tab: ModStoreTab | null,
  previewId: string | null = null,
) {
  void setClientAppState(MOD_STORE_SURFACE_KEY, { tab, previewId }).catch(
    (error: unknown) => {
      console.warn(
        "Could not sync the Mail mod store surface.",
        error instanceof Error ? error.name : "UnknownError",
      );
    },
  );
}

export function ModStoreButton({ className }: { className?: string }) {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const demoMode = useDemoMode().enabled;
  const available = useModStoreAvailable(!demoMode);
  if (!available) return null;
  return (
    <Button
      variant="ghost"
      size="icon"
      type="button"
      className={className}
      aria-label={t("mail.mods.title")}
      aria-haspopup="dialog"
      title={t("mail.mods.title")}
      onClick={() => {
        const next = new URLSearchParams(params);
        next.set("mods", "1");
        setParams(next, { replace: true });
      }}
    >
      <IconPuzzle aria-hidden="true" className="size-4" />
    </Button>
  );
}

export function ModStoreHost({
  onAskAgent,
}: {
  onAskAgent: (prompt: string) => void;
}) {
  const demoMode = useDemoMode().enabled;
  const available = useModStoreAvailable(!demoMode);
  const t = useT();
  const [params, setParams] = useSearchParams();
  const draftId = modIdSchema.safeParse(params.get("mod")).data;
  const directReview = params.get("mods") === "review";
  const requested = params.get("mods") === "1" || directReview;

  useEffect(() => {
    if (!available) return;
    if (draftId) reportSurface("mine", draftId);
    else if (requested && !directReview) reportSurface("store");
  }, [available, directReview, draftId, requested]);

  function close() {
    const next = new URLSearchParams(params);
    next.delete("mod");
    next.delete("mods");
    setParams(next, { replace: true });
    reportSurface(null);
  }

  if (!available || (!draftId && !requested)) return null;
  return (
    <ModStore
      key={draftId ?? (directReview ? "review" : "store")}
      draftId={draftId}
      directReview={directReview}
      Button={Button}
      DialogContent={DialogContent}
      tabClassName="mail-inbox-split-tab"
      t={(key, options) => t(`mail.mods.${key}`, options)}
      renderPreview={(mod: ModSummary) => <ModPreview mod={mod} />}
      renderTilePreview={(mod: ModSummary) => <ModTilePreview mod={mod} />}
      onSurfaceChange={reportSurface}
      onAskAgent={(prompt) => {
        reportSurface(null);
        onAskAgent(prompt);
      }}
      close={close}
      closeLabel={t("mail.accounts.close")}
    />
  );
}

function ModPreview({ mod }: { mod: ModSummary }) {
  const t = useT();
  const [active, setActive] = useState(false);
  const underSubject = mod.manifest.mount.slot === "mail.message.toolbar";
  return (
    <div className="grid gap-1.5">
      <div className="grid justify-items-start gap-2 rounded-lg border border-border p-3">
        <p
          className={
            underSubject
              ? "text-sm font-semibold"
              : "text-sm text-muted-foreground"
          }
        >
          {t(
            underSubject
              ? "mail.mods.sampleSubject"
              : "mail.mods.sampleMessage",
          )}
        </p>
        <ModControl
          manifest={mod.manifest}
          active={active}
          onToggle={() => setActive((value) => !value)}
          unavailable={t("mail.mods.unavailable")}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {t("mail.mods.preview")} ·{" "}
        {t(underSubject ? "mail.mods.toolbar" : "mail.mods.footer")}
      </p>
    </div>
  );
}

const tilePreviews = {
  "mail.message.footer": {
    Toggle: { tint: "brand", wash: "danger", Icon: IconCheck },
    Label: { tint: "success", wash: "info", Icon: IconListCheck },
  },
  "mail.message.toolbar": {
    Toggle: { tint: "brand", wash: "info", Icon: IconFlag },
    Label: { tint: "warning", wash: "warning", Icon: IconCircleDot },
  },
} as const;

function ModTilePreview({ mod }: { mod: ModSummary }) {
  const { mount, ui } = mod.manifest;
  const { tint, wash, Icon } = tilePreviews[mount.slot][ui.type];
  const showReply = mount.slot === "mail.message.footer" && ui.type === "Label";
  const chip = checkModManifest(mod.manifest).ok ? (
    <Badge
      variant="secondary"
      className="h-5 min-w-0 max-w-full gap-1 rounded-full border-0 bg-[color-mix(in_srgb,var(--mod-preview-accent)_14%,transparent)] px-1.5 text-[10px] font-medium text-(--mod-preview-ink) dark:bg-[color-mix(in_srgb,var(--mod-preview-accent)_22%,transparent)]"
    >
      <Icon className="size-3 shrink-0" />
      <span className="min-w-0 truncate">
        {ui.type === "Toggle" ? ui.activeLabel : ui.label}
      </span>
    </Badge>
  ) : null;
  return (
    <div
      inert
      aria-hidden="true"
      className="grid aspect-[1.75] min-h-40 place-items-center border-b border-border bg-card bg-[linear-gradient(130deg,color-mix(in_srgb,var(--mod-preview-wash)_10%,transparent),color-mix(in_srgb,var(--mod-preview-accent)_23%,transparent))] px-5 py-4 dark:bg-[linear-gradient(130deg,color-mix(in_srgb,var(--mod-preview-wash)_15%,transparent),color-mix(in_srgb,var(--mod-preview-accent)_27%,transparent))]"
      style={
        {
          "--mod-preview-accent": `var(--${tint}-9)`,
          "--mod-preview-wash": `var(--${wash}-9)`,
          "--mod-preview-ink": `var(--${tint}-11)`,
        } as CSSProperties
      }
    >
      <div className="grid min-h-30 w-full max-w-64 min-w-0 content-center gap-2.5 rounded-xl bg-card px-3.5 py-3 text-card-foreground shadow-lg shadow-foreground/10 ring-1 ring-border/40 dark:shadow-background/40">
        {["Mara", "Ivo"].map((sender, index) => (
          <div key={sender} className="flex min-w-0 items-center gap-2.5">
            <span
              className={cn(
                "size-2 shrink-0 rounded-full",
                index === 0
                  ? "bg-(--mod-preview-accent)/65"
                  : "bg-foreground/15",
              )}
            />
            <div className="grid min-w-10 flex-1 gap-1">
              <span className="text-[11px] leading-3 font-medium">
                {sender}
              </span>
              <span
                className={cn(
                  "h-1.5 rounded-full bg-foreground/10",
                  index === 0 ? "w-11/12" : "w-3/5",
                )}
              />
            </div>
            {index === 0 && !showReply ? chip : null}
          </div>
        ))}
        {showReply ? (
          <div className="flex min-w-0 items-center justify-between gap-1 rounded-md border border-border/75 bg-muted/35 px-1.5 py-1">
            <span className="h-1.5 w-3 shrink-0 rounded-full bg-foreground/10" />
            {chip}
          </div>
        ) : null}
      </div>
    </div>
  );
}
