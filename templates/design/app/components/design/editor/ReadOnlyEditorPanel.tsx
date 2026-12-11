import {
  Callout,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import { LockClosedIcon } from "@radix-ui/react-icons";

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
          <LockClosedIcon />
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
