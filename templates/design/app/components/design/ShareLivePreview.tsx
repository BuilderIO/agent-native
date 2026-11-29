import { useActionMutation } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { IconBroadcast } from "@tabler/icons-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function ShareLivePreview({
  designId,
  fileId,
  tunnelUrl,
  liveCollaborationEnabled,
}: {
  designId: string;
  fileId: string;
  tunnelUrl?: string | undefined;
  liveCollaborationEnabled: boolean;
}) {
  const t = useT();
  const [url, setUrl] = useState("");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [enableCollaboration, setEnableCollaboration] = useState(false);
  const mutation = useActionMutation("update-visual-edit-preview");
  // Each open starts from the saved mapping, so a dismissed draft or a URL
  // another editor saved since is never written back by a later Save.
  function handleOpenChange(next: boolean) {
    if (next) {
      setUrl(tunnelUrl ?? "");
      setEnableCollaboration(liveCollaborationEnabled);
      setError(undefined);
    }
    setOpen(next);
  }
  async function save() {
    setError(undefined);
    try {
      await mutation.mutateAsync({
        designId,
        fileId,
        tunnelUrl: url.trim() || null,
        enableLiveCollaboration: enableCollaboration,
      });
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }
  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t("designEditor.livePreview.share")}
              className="design-focus-ring shrink-0 [&_svg]:size-[var(--design-icon-size)]"
            >
              <IconBroadcast className="design-ui-icon" aria-hidden="true" />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{t("designEditor.livePreview.share")}</TooltipContent>
      </Tooltip>
      <PopoverContent
        className="z-[100010] w-80 space-y-3 data-[state=open]:!animate-none data-[state=closed]:!animate-none"
        align="end"
      >
        <p className="text-xs text-muted-foreground">
          {t("designEditor.livePreview.instructions")}
        </p>
        <Input
          aria-label={t("designEditor.livePreview.tunnelUrl")}
          placeholder="https://example.ngrok-free.app"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
        <label className="flex items-start gap-2 text-xs">
          <Checkbox
            checked={liveCollaborationEnabled || enableCollaboration}
            disabled={liveCollaborationEnabled}
            onCheckedChange={(checked) =>
              setEnableCollaboration(checked === true)
            }
            aria-label={t("designEditor.livePreview.enableCollaboration")}
          />
          <span>{t("designEditor.livePreview.enableCollaboration")}</span>
        </label>
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end">
          <Button
            size="sm"
            disabled={mutation.isPending}
            onClick={() => void save()}
          >
            {t("designEditor.livePreview.save")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
