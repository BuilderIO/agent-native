import { signOut, useSession } from "@agent-native/core/client/hooks";
import { isEmbedAuthActive } from "@agent-native/core/client/host";
import { useT } from "@agent-native/core/client/i18n";
import { useResourceAccessGate } from "@agent-native/core/client/sharing";
import { buildSignInReturnHref } from "@agent-native/core/client/sign-in-return";
import { RequireSession } from "@agent-native/toolkit/app/auth";
import { AgentNativeIcon } from "@agent-native/toolkit/app/shared";
import {
  RequestAccessDialog,
  ResourceAccessScreen,
  type ResourceAccessScreenRequest,
} from "@agent-native/toolkit/app/sharing";
import { Button, ButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
import { Heading } from "@agent-native/toolkit/ui/base-ui/heading";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Link as RouterLink } from "react-router";

import { DesignOrgAutoSwitch } from "@/components/design/editor/DesignOrgAutoSwitch";

/** A link too long to carry through sign-in returns to the plain design path. */
function signInHref(): string {
  const href = buildSignInReturnHref();
  return new URL(href, window.location.origin).searchParams.has("c")
    ? href
    : buildSignInReturnHref({ returnTo: window.location.pathname });
}

/** These keep the Sign in button: a frame's host and a board built signed out aren't ours to navigate away. */
function isEmbedded(): boolean {
  return window.self !== window.top || isEmbedAuthActive();
}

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

  const page = landmark ? { landmark: true, className: "min-h-dvh" } : {};
  const { state, canRequest, request } = gate.status;

  if (state === "signed-out") {
    // The session read has to agree before anyone is sent to sign-in. Sign-in
    // sends an account it recognizes straight back here, so redirecting on this
    // answer alone could loop.
    return (
      <RequireSession
        bypass={isEmbedded()}
        fallback={loading}
        signedOutHref={signInHref}
      >
        <ResourceAccessScreen state="signed-out" acceptsRequests {...page} />
      </RequireSession>
    );
  }

  if (state === "denied") {
    return (
      <>
        <DesignOrgAutoSwitch designId={designId} />
        <DesignAccessDenied
          email={session?.email ?? null}
          request={
            canRequest || request
              ? {
                  sent: Boolean(request),
                  onRequest: gate.requestAccess,
                  sending: gate.isRequesting,
                  error: gate.requestError,
                }
              : undefined
          }
          landmark={landmark}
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
      actions={<BackToDesigns />}
      {...page}
    />
  );
}

function DesignAccessDenied({
  email,
  request,
  landmark,
}: {
  email: string | null;
  request: ResourceAccessScreenRequest | undefined;
  landmark: boolean;
}) {
  const t = useT();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const canSend = request !== undefined && !request.sent;

  return (
    <DesignAccessMessage
      state="denied"
      headingRef={headingRef}
      title={t("designEditor.noAccessTitle")}
      description={
        <span role={request ? "status" : undefined}>
          {canSend
            ? t("designEditor.requestAccessDescription")
            : request
              ? t("agentChat.accessGate.requestSent")
              : t("agentChat.accessGate.deniedDescription")}
        </span>
      }
      landmark={landmark}
      footer={
        <>
          {email ? (
            <Text as="p" textStyle="body" className="break-all text-fg-muted">
              {t("agentChat.accessGate.signedInAs", { email })}
            </Text>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            color="gray"
            onClick={() => void signOut()}
          >
            {t("agentChat.accessGate.switchAccount")}
          </Button>
        </>
      }
    >
      {canSend ? (
        <Button type="button" size="lg" onClick={() => setRequestOpen(true)}>
          {t("agentChat.accessGate.requestAccess")}
        </Button>
      ) : null}
      <BackToDesigns secondary={canSend} />
      {request ? (
        <RequestAccessDialog
          open={requestOpen}
          onOpenChange={setRequestOpen}
          request={request}
          sentFocusRef={headingRef}
        />
      ) : null}
    </DesignAccessMessage>
  );
}

function BackToDesigns({ secondary = false }: { secondary?: boolean }) {
  const t = useT();
  return (
    <ButtonLink
      size="lg"
      {...(secondary ? { variant: "ghost", color: "gray" } : {})}
      render={<RouterLink to="/home" />}
    >
      {t("designEditor.backToDesigns")}
    </ButtonLink>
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
  return (
    <DesignAccessMessage
      title={t("common.genericError")}
      description={description}
      landmark={landmark}
    >
      <Button type="button" size="lg" onClick={onRetry} loading={retrying}>
        {t("designEditor.retryAccessCheck")}
      </Button>
      <BackToDesigns secondary />
    </DesignAccessMessage>
  );
}

function DesignAccessMessage({
  state,
  title,
  description,
  children,
  footer,
  landmark,
  headingRef: givenHeadingRef,
}: {
  state?: "denied";
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  landmark: boolean;
  headingRef?: RefObject<HTMLHeadingElement | null>;
}) {
  const ownHeadingRef = useRef<HTMLHeadingElement>(null);
  const headingRef = givenHeadingRef ?? ownHeadingRef;
  const Root = landmark ? "main" : "div";

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [headingRef]);

  return (
    <Root
      className="flex min-h-dvh flex-1 items-center justify-center bg-surface-canvas px-6 py-12"
      data-access-state={state}
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-5 text-center">
        <AgentNativeIcon size={40} aria-hidden="true" />
        <div className="flex flex-col items-center gap-2">
          <Heading
            as="h1"
            ref={headingRef}
            textStyle="title"
            tabIndex={-1}
            className="outline-none"
          >
            {title}
          </Heading>
          {description ? (
            <Text as="p" textStyle="body" className="text-fg-muted">
              {description}
            </Text>
          ) : null}
        </div>
        <div className="flex w-full flex-col items-center gap-2">
          {children}
        </div>
        {footer ? (
          <div className="flex w-full flex-col items-center gap-1">
            {footer}
          </div>
        ) : null}
      </div>
    </Root>
  );
}
