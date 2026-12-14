import { signOut, useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useResourceAccessGate } from "@agent-native/core/client/sharing";
import { AgentNativeIcon } from "@agent-native/toolkit/app/shared";
import { ResourceAccessScreen } from "@agent-native/toolkit/app/sharing";
import { Button, ButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
import { Heading } from "@agent-native/toolkit/ui/base-ui/heading";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Link as RouterLink } from "react-router";

import { DesignOrgAutoSwitch } from "@/components/design/editor/DesignOrgAutoSwitch";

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
  const [awaitingAccessFor, setAwaitingAccessFor] = useState<string | null>(
    null,
  );
  const [reloadedFor, setReloadedFor] = useState<string | null>(null);
  const gate = useResourceAccessGate({
    resourceType: "design",
    resourceId: designId,
    onAccessGranted: () => {
      if (awaitingAccessFor !== designId) return;
      setReloadedFor(designId);
      onReload();
    },
  });
  const seenState = gate.status?.state;
  if (seenState && seenState !== "allowed" && awaitingAccessFor !== designId) {
    setAwaitingAccessFor(designId);
  }

  if (gate.isError) {
    return (
      <DesignAccessError
        description={t("designEditor.accessCheckFailed")}
        retrying={reloading}
        onRetry={() => void gate.refetch()}
        landmark={landmark}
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
      <>
        <DesignOrgAutoSwitch designId={designId} />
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
      </>
    );
  }

  if (state === "allowed") {
    const reloadDue =
      awaitingAccessFor === designId && reloadedFor !== designId;
    if (reloading || reloadDue) return <>{loading}</>;
    return (
      <DesignAccessError
        description={t("designEditor.designLoadFailed")}
        retrying={reloading}
        onRetry={onReload}
        landmark={landmark}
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
  landmark,
}: {
  description?: string;
  retrying: boolean;
  onRetry: () => void;
  landmark: boolean;
}) {
  const t = useT();
  const headingId = useId();
  const Root = landmark ? "main" : "div";

  useEffect(() => {
    document.getElementById(headingId)?.focus({ preventScroll: true });
  }, [headingId]);

  return (
    <Root className="flex min-h-dvh flex-1 items-center justify-center bg-surface-canvas px-6 py-12">
      <div className="flex w-full max-w-sm flex-col items-center gap-5 text-center">
        <AgentNativeIcon size={40} aria-hidden="true" />
        <div className="flex flex-col items-center gap-2">
          <Heading
            as="h1"
            id={headingId}
            textStyle="title"
            tabIndex={-1}
            className="outline-none"
          >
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
    </Root>
  );
}
