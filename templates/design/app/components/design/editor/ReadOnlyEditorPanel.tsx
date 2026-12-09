import {
  Callout,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import { IconLock } from "@tabler/icons-react";

export function ReadOnlyEditorPanel({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-4">
      <Callout color="gray">
        <CalloutIcon>
          <IconLock />
        </CalloutIcon>
        <CalloutText>
          <strong>{title}</strong>
          {description ? (
            <span className="block text-fg-muted">{description}</span>
          ) : null}
        </CalloutText>
      </Callout>
    </div>
  );
}
