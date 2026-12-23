import { safeParseIconValue, type IconValue } from "@agent-native/core/icons";
import { ResourceIcon } from "@agent-native/toolkit/icons";
import type { ReactNode } from "react";

import { useChatMedia } from "@/components/editor/chat-media";
import { useWorkingCopyEditor } from "@/lib/working-copies";

import {
  contentImageIconUrl,
  workingCopyImageIconUrl,
} from "./private-icon-assets";

interface ContentIconProps {
  value: IconValue | string | null | undefined;
  size?: number;
  className?: string;
  fallback?: ReactNode;
  label?: string;
}

export function contentIconValue(
  value: IconValue | string | null | undefined,
): IconValue | null {
  if (value === undefined) return null;
  const parsed = safeParseIconValue(value);
  return parsed.success ? parsed.data : null;
}

export function workingCopyIconValue(
  value: IconValue | string | null | undefined,
): IconValue | null {
  const icon = contentIconValue(value);
  return icon?.kind === "image" && !workingCopyImageIconUrl(icon) ? null : icon;
}

export function ContentIcon({
  value,
  size,
  className,
  fallback,
  label,
}: ContentIconProps) {
  const workingCopyEditor = useWorkingCopyEditor();
  const chatMedia = useChatMedia();
  return (
    <ResourceIcon
      value={contentIconValue(value)}
      size={size}
      className={className}
      fallback={fallback}
      label={label}
      resolveImageUrl={
        chatMedia
          ? chatMedia.iconUrl
          : workingCopyEditor
            ? workingCopyImageIconUrl
            : contentImageIconUrl
      }
    />
  );
}
