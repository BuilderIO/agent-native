import { useT } from "@agent-native/core/client/i18n";
import { useInlineSignIn } from "@agent-native/toolkit/app/auth";
import { AgentNativeIcon } from "@agent-native/toolkit/app/shared";
import { Button, ButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
import { Heading } from "@agent-native/toolkit/ui/base-ui/heading";
import { Link } from "@agent-native/toolkit/ui/base-ui/link";
import { SignInForm } from "@agent-native/toolkit/ui/base-ui/sign-in-form";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router";

export type DesignAccessStatus = {
  exists: boolean;
  hasAccess: boolean;
  signedIn: boolean;
  viewerEmail: string | null;
  viewerName: string | null;
  role: string | null;
  visibility: string | null;
};

type DesignAccessStateProps = {
  accessStatus?: DesignAccessStatus;
  accessStatusError?: boolean;
  readFailed?: boolean;
  accessRequestPending?: boolean;
  accessRequestSent?: boolean;
  signInHref: string;
  onRequestAccess: () => void;
  onRetryAccessCheck: () => void;
};

export function DesignAccessState({
  accessStatus,
  accessStatusError = false,
  readFailed = false,
  accessRequestPending = false,
  accessRequestSent = false,
  signInHref,
  onRequestAccess,
  onRetryAccessCheck,
}: DesignAccessStateProps) {
  const t = useT();
  const signedIn = accessStatus?.signedIn ?? false;
  const noAccess = Boolean(
    accessStatus &&
    !accessStatus.hasAccess &&
    (!signedIn || accessStatus.exists),
  );

  if (accessStatusError) {
    return (
      <AccessLayout
        title={t("common.genericError")}
        description={
          readFailed
            ? t("designEditor.designLoadFailed")
            : t("designEditor.accessCheckFailed")
        }
      >
        <Button type="button" size="lg" onClick={onRetryAccessCheck}>
          {t("designEditor.retryAccessCheck")}
        </Button>
        <BackToDesigns />
      </AccessLayout>
    );
  }

  if (noAccess && !signedIn) {
    return <SignedOutAccess signInHref={signInHref} />;
  }

  if (noAccess && accessRequestSent) {
    return (
      <AccessLayout
        title={t("designEditor.accessRequestSentTitle")}
        description={t("designEditor.accessRequestSentDescription", {
          email: accessStatus?.viewerEmail ?? "",
        })}
      >
        <BackToDesigns />
      </AccessLayout>
    );
  }

  if (noAccess) {
    return (
      <AccessLayout
        title={t("designEditor.noAccessTitle")}
        description={t("designEditor.requestAccessDescription")}
      >
        <Button
          type="button"
          size="lg"
          onClick={onRequestAccess}
          loading={accessRequestPending}
        >
          {t("designEditor.requestAccess")}
        </Button>
        <BackToDesigns />
      </AccessLayout>
    );
  }

  return (
    <AccessLayout
      title={t("designEditor.notFound")}
      description={t("designEditor.designNotFoundDescription")}
    >
      <BackToDesigns primary />
    </AccessLayout>
  );
}

function SignedOutAccess({ signInHref }: { signInHref: string }) {
  const t = useT();
  const signIn = useInlineSignIn({
    fallbackHref: signInHref,
    emailError: t("designEditor.emailSignInFailed"),
    googleError: t("designEditor.googleSignInFailed"),
  });

  if (signIn.sentTo) {
    return (
      <AccessLayout
        title={t("designEditor.checkEmailTitle")}
        description={t("designEditor.checkEmailDescription", {
          email: signIn.sentTo,
        })}
      >
        <Button type="button" size="lg" variant="ghost" onClick={signIn.reset}>
          {t("designEditor.useDifferentEmail")}
        </Button>
      </AccessLayout>
    );
  }

  return (
    <AccessLayout title={t("designEditor.signInToViewTitle")}>
      <SignInForm
        emailLabel={t("designEditor.signInEmailLabel")}
        submitLabel={t("designEditor.continueWithEmail")}
        dividerLabel={t("designEditor.signInOrDivider")}
        google={{
          label: t("designEditor.continueWithGoogle"),
          onClick: signIn.continueWithGoogle,
        }}
        onSubmitEmail={signIn.continueWithEmail}
        pending={signIn.pending}
        error={signIn.error}
        footer={
          <>
            {t("designEditor.noAccountQuestion")}{" "}
            <Link href={signInHref}>{t("designEditor.signUpLink")}</Link>
          </>
        }
      />
    </AccessLayout>
  );
}

function AccessLayout({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-1 items-center justify-center bg-surface-canvas px-6 py-12">
      <div className="flex w-full max-w-sm flex-col items-center gap-5 text-center">
        <AgentNativeIcon size={40} aria-hidden="true" />
        <div className="flex flex-col items-center gap-2">
          <Heading as="h1" textStyle="title">
            {title}
          </Heading>
          {description ? (
            <Text as="p" className="text-fg-muted">
              {description}
            </Text>
          ) : null}
        </div>
        <div className="flex w-full flex-col items-center gap-2">
          {children}
        </div>
      </div>
    </div>
  );
}

function BackToDesigns({ primary = false }: { primary?: boolean }) {
  const t = useT();
  return (
    <ButtonLink
      size="lg"
      variant={primary ? "solid" : "ghost"}
      {...(primary ? {} : { color: "gray" as const })}
      render={<RouterLink to="/home" />}
    >
      {t("designEditor.backToDesigns")}
    </ButtonLink>
  );
}
