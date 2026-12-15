import { useActionMutation } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Checkbox } from "@agent-native/toolkit/ui/base-ui/checkbox";
import {
  Field,
  FieldError,
  FieldLabel,
} from "@agent-native/toolkit/ui/base-ui/field";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { IconBroadcast } from "@tabler/icons-react";
import { useState } from "react";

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
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <IconButton
                  variant="ghost"
                  color="gray"
                  aria-label={t("designEditor.livePreview.share")}
                />
              }
            />
          }
        >
          <IconBroadcast aria-hidden="true" />
        </TooltipTrigger>
        <TooltipPopup>{t("designEditor.livePreview.share")}</TooltipPopup>
      </Tooltip>
      <PopoverPopup className="z-[100010] flex w-80 flex-col gap-3" align="end">
        <Text as="p" textStyle="caption" color="gray">
          {t("designEditor.livePreview.instructions")}
        </Text>
        <Field invalid={error ? true : undefined}>
          <Input
            aria-label={t("designEditor.livePreview.tunnelUrl")}
            placeholder="https://example.ngrok-free.app"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
          />
          <FieldError match={error ? true : undefined} role="alert">
            {error}
          </FieldError>
        </Field>
        <Field>
          <FieldLabel>
            <Checkbox
              checked={liveCollaborationEnabled || enableCollaboration}
              disabled={liveCollaborationEnabled}
              onCheckedChange={setEnableCollaboration}
            />
            {t("designEditor.livePreview.enableCollaboration")}
          </FieldLabel>
        </Field>
        <div className="flex justify-end">
          <Button
            size="md"
            disabled={mutation.isPending}
            onClick={() => void save()}
          >
            {t("designEditor.livePreview.save")}
          </Button>
        </div>
      </PopoverPopup>
    </Popover>
  );
}
