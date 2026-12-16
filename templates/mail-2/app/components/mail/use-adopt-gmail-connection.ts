import { callAction } from "@agent-native/core/client/hooks";
import { useEffect, useRef } from "react";

const adoptGmailConnection = (): Promise<unknown> =>
  callAction("adopt-gmail-connection", {}, { method: "POST" });

export function useAdoptGmailConnection(
  needsReauth: boolean,
  onAdopted: () => void,
  adopt: () => Promise<unknown> = adoptGmailConnection,
): void {
  const attempted = useRef(false);
  const latestOnAdopted = useRef(onAdopted);
  latestOnAdopted.current = onAdopted;
  useEffect(() => {
    if (!needsReauth || attempted.current) return;
    attempted.current = true;
    void adopt()
      .then((result) => {
        const adopted = (result as { adopted?: unknown } | undefined)?.adopted;
        if (Array.isArray(adopted) && adopted.length > 0)
          latestOnAdopted.current();
      })
      .catch(() => undefined);
  }, [adopt, needsReauth]);
}
