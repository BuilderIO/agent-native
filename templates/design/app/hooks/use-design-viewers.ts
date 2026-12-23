import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useEffect, useRef } from "react";

export interface DesignViewer {
  email: string;
  name: string;
  avatarUrl: string | null;
  color: string | null;
  lastViewedAt: string;
}

export function useDesignViewers(
  designId: string,
  hasDesign: boolean,
  self: { avatarUrl?: string | undefined; color?: string | undefined } | null,
) {
  const query = useActionQuery<{ viewers: DesignViewer[] }>(
    "list-design-viewers",
    { designId },
    { enabled: Boolean(designId) && hasDesign },
  );
  const record = useActionMutation("record-design-view");
  const recordedFor = useRef<string | null>(null);
  const signedIn = self !== null;
  const avatarUrl = self?.avatarUrl;
  const color = self?.color;
  const { mutate } = record;
  const { refetch } = query;
  useEffect(() => {
    if (
      !designId ||
      !hasDesign ||
      !signedIn ||
      recordedFor.current === designId
    )
      return;
    recordedFor.current = designId;
    mutate({ designId, avatarUrl, color }, { onSuccess: () => void refetch() });
  }, [designId, hasDesign, signedIn, avatarUrl, color, mutate, refetch]);
  return query.data?.viewers;
}
