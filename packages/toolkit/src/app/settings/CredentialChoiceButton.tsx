import { callAction } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/button";
import { Spinner } from "@agent-native/toolkit/ui/spinner";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { toast } from "../shared/toast.js";

const K = "agentChat.credentialChoice.";

/**
 * Switches which of two same-name credentials the caller runs on: their own
 * (`personal`) or the organization's (`shared`).
 */
export function CredentialChoiceButton({
  name,
  use,
  onChanged,
}: {
  name: string;
  use: "personal" | "shared";
  onChanged?: () => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  const choose = async () => {
    setPending(true);
    try {
      await callAction(
        "set-credential-choice" as never,
        { key: name, use } as never,
        { method: "POST" },
      );
      window.dispatchEvent(
        new CustomEvent("agent-engine:configured-changed", {
          detail: { source: "credential-choice" },
        }),
      );
      await queryClient.invalidateQueries({ queryKey: ["action"] });
      onChanged?.();
    } catch (error) {
      toast.error(t(`${K}switchFailed`), {
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      // guard:allow-part-geometry sits inline in a row description sentence
      className="h-auto p-0 align-baseline text-[length:inherit]"
      disabled={pending}
      aria-busy={pending}
      onClick={() => void choose()}
    >
      {pending ? <Spinner /> : null}
      {use === "shared" ? t(`${K}useOrgs`) : t(`${K}useMine`)}
    </Button>
  );
}
