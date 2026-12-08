import { signOut, useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useResourceAccessGate } from "@agent-native/core/client/sharing";
import { AgentNativeIcon } from "@agent-native/toolkit/app/shared";
import { ResourceAccessScreen } from "@agent-native/toolkit/app/sharing";
import { Button, ButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
import { Heading } from "@agent-native/toolkit/ui/base-ui/heading";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { useState, type ReactNode } from "react";
import { Link as RouterLink } from "react-router";

export function DesignAccessScreen({
  designId,
  reloading = false,
  onReload,
  loading,
  landmark = false,
}: {
  designId: string;
  reloading?: boolean;
  onReload: () => void;
  loading: ReactNode;
  landmark?: boolean;
}) {
  const t = useT();
  const { session } = useSession();
  const [reloadedFor, setReloadedFor] = useState<string | null>(null);
  const gate = useResourceAccessGate({
    resourceType: "design",
    resourceId: designId,
    onAccessGranted: () => {
      setReloadedFor(designId);
      onReload();
    },
  });

  if (gate.isError) {
    return (
      <DesignAccessError
        description={t("designEditor.accessCheckFailed")}
        retrying={reloading}
        onRetry={() => void gate.refetch()}
      />
    );
  }
  if (!gate.status) return <>{loading}</>;

  const backToDesigns = (
    <ButtonLink size="lg" render={<RouterLink to="/home" />}>
      {t("designEditor.backToDesigns")}
    </ButtonLink>
  );
  const page = landmark ? { landmark: true, className: "min-h-dvh" } : {};
  const { state, canRequest, request } = gate.status;

  if (state === "signed-out") {
    return (
      <ResourceAccessScreen state="signed-out" acceptsRequests {...page} />
    );
  }

  if (state === "denied") {
    const offersRequest = Boolean(canRequest || request);
    return (
      <ResourceAccessScreen
        state="denied"
        title={t("designEditor.noAccessTitle")}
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
          : { actions: backToDesigns })}
        onSwitchAccount={() => void signOut()}
        {...page}
      />
    );
  }

  if (state === "allowed") {
    if (reloading || reloadedFor !== designId) return <>{loading}</>;
    return (
      <DesignAccessError
        description={t("designEditor.designLoadFailed")}
        retrying={reloading}
        onRetry={onReload}
      />
    );
  }

  return (
    <ResourceAccessScreen
      state="missing"
      title={t("designEditor.notFound")}
      description={t("designEditor.designNotFoundDescription")}
      actions={backToDesigns}
      {...page}
    />
  );
}

function DesignAccessError({
  description,
  retrying,
  onRetry,
}: {
  description?: string;
  retrying: boolean;
  onRetry: () => void;
}) {
  const t = useT();
  return (
    <div className="flex min-h-dvh flex-1 items-center justify-center bg-surface-canvas px-6 py-12">
      <div className="flex w-full max-w-sm flex-col items-center gap-5 text-center">
        <AgentNativeIcon size={40} aria-hidden="true" />
        <div className="flex flex-col items-center gap-2">
          <Heading as="h1" textStyle="title">
            {t("common.genericError")}
          </Heading>
          {description ? (
            <Text as="p" className="text-fg-muted">
              {description}
            </Text>
          ) : null}
        </div>
        <div className="flex w-full flex-col items-center gap-2">
          <Button type="button" size="lg" onClick={onRetry} loading={retrying}>
            {t("designEditor.retryAccessCheck")}
          </Button>
          <ButtonLink
            size="lg"
            variant="ghost"
            color="gray"
            render={<RouterLink to="/home" />}
          >
            {t("designEditor.backToDesigns")}
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
