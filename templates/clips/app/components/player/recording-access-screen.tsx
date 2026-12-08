import {
  signOut,
  useActionMutation,
  useSession,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  useResourceAccessGate,
  type ResourceAccessGateRole,
} from "@agent-native/core/client/sharing";
import { ResourceAccessScreen } from "@agent-native/toolkit/app/sharing";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

function canRestoreClip(role: ResourceAccessGateRole | undefined) {
  return role === "owner" || role === "admin" || role === "editor";
}

export function RecordingAccessScreen({
  recordingId,
  reloading = false,
  onReload,
  onSignIn,
  loading,
  unavailable,
  renderError,
}: {
  recordingId: string;
  reloading?: boolean;
  onReload: () => void;
  onSignIn?: () => void;
  loading: ReactNode;
  unavailable: ReactNode;
  renderError: (retry: () => void) => ReactNode;
}) {
  const t = useT();
  const { session } = useSession();
  const [reloadedFor, setReloadedFor] = useState<string | null>(null);
  const gate = useResourceAccessGate({
    resourceType: "recording",
    resourceId: recordingId,
    onAccessGranted: () => {
      setReloadedFor(recordingId);
      onReload();
    },
  });
  const restore = useActionMutation<unknown, { id: string }>(
    "restore-recording",
  );

  if (gate.isError) return <>{renderError(() => void gate.refetch())}</>;
  if (!gate.status) return <>{loading}</>;

  const goToLibrary = (
    <Button asChild>
      <Link to="/library">{t("sharePage.goToLibrary")}</Link>
    </Button>
  );
  const { state, role, canRequest, request } = gate.status;

  if (state === "signed-out") {
    return (
      <ResourceAccessScreen
        state="signed-out"
        acceptsRequests
        {...(onSignIn ? { onSignIn } : {})}
        landmark
        className="min-h-screen"
      />
    );
  }

  if (state === "denied") {
    const offersRequest = Boolean(canRequest || request);
    return (
      <ResourceAccessScreen
        state="denied"
        title={t("sharePage.clipNoAccess")}
        signedInEmail={session?.email ?? null}
        {...(offersRequest
          ? {
              request: {
                sent: Boolean(request),
                onRequest: gate.requestAccess,
                sending: gate.isRequesting,
                error: gate.requestError,
              },
            }
          : { actions: goToLibrary })}
        onSwitchAccount={() => void signOut()}
        landmark
        className="min-h-screen"
      />
    );
  }

  if (state === "trashed") {
    const canRestore = canRestoreClip(role);
    const restoreClip = async () => {
      try {
        await restore.mutateAsync({ id: recordingId });
        toast.success(t("trashRoute.restored"));
        void gate.refetch();
      } catch {
        toast.error(t("trashRoute.restoreFailed"));
      }
    };
    return (
      <ResourceAccessScreen
        state="trashed"
        title={t("sharePage.clipInTrash")}
        {...(canRestore
          ? {
              actions: (
                <Button
                  onClick={() => void restoreClip()}
                  disabled={restore.isPending || restore.isSuccess || reloading}
                >
                  {t("trashRoute.restore")}
                </Button>
              ),
            }
          : {
              description: t("sharePage.clipInTrashAskOwner"),
              actions: goToLibrary,
            })}
        landmark
        className="min-h-screen"
      />
    );
  }

  if (state === "allowed") {
    if (reloading || reloadedFor !== recordingId) return <>{loading}</>;
    return <>{unavailable}</>;
  }

  return (
    <ResourceAccessScreen
      state="missing"
      title={t("sharePage.clipMissing")}
      actions={goToLibrary}
      landmark
      className="min-h-screen"
    />
  );
}
