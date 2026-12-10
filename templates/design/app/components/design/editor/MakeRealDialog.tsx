import { agentNativePath } from "@agent-native/core/client/api-path";
import { useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { withBuilderUtmTrackingParams } from "@agent-native/core/shared";
import {
  BuilderConnectPopover,
  useBuilderConnectFlow,
} from "@agent-native/toolkit/app/settings";
import { Button, ButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
import {
  DataList,
  DataListItem,
  DataListLabel,
  DataListValue,
} from "@agent-native/toolkit/ui/base-ui/data-list";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import {
  Field,
  FieldError,
  FieldLabel,
} from "@agent-native/toolkit/ui/base-ui/field";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import { Link } from "@agent-native/toolkit/ui/base-ui/link";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  CheckCircledIcon,
  ExternalLinkIcon,
  RocketIcon,
} from "@radix-ui/react-icons";
import { useEffect, useState } from "react";

import { useAnStudioEnabled } from "../../../lib/an-studio";

export interface DesignMigrationResult {
  branchName?: string;
  url?: string;
  versionId?: string;
  seedFileCount?: number;
  status?: string;
  projectId?: string;
  cta?: {
    kind: string;
    label: string;
    description?: string;
    connectUrl?: string;
    primaryAction: string;
  };
}

function isBuilderEmail(email: string | null | undefined): boolean {
  return email?.toLowerCase().endsWith("@builder.io") === true;
}

export function MakeRealDialog({
  open,
  onOpenChange,
  result,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  result: DesignMigrationResult | null;
  pending: boolean;
  onConfirm: () => void;
}) {
  const t = useT();
  const { session } = useSession();
  const canMigrate = isBuilderEmail(session?.email);
  const anStudioEnabled = useAnStudioEnabled();

  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [joiningWaitlist, setJoiningWaitlist] = useState(false);
  const [waitlistJoined, setWaitlistJoined] = useState(false);
  const [waitlistError, setWaitlistError] = useState<string | null>(null);

  const builderConnect = useBuilderConnectFlow({
    enabled: open && canMigrate,
    popupUrl:
      result?.status === "not-configured" &&
      result.cta?.kind === "connect-builder"
        ? result.cta.connectUrl
        : undefined,
    provisionAccount: true,
    trackingSource: "design_make_real_dialog",
    trackingFlow: "design_migration",
  });

  useEffect(() => {
    if (!open) {
      setJoiningWaitlist(false);
      setWaitlistJoined(false);
      setWaitlistError(null);
      return;
    }
    setWaitlistEmail(session?.email ?? "");
  }, [open, session?.email]);

  const handleJoinWaitlist = async () => {
    const trimmed = waitlistEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setWaitlistError("Enter a valid email address." /* i18n-ignore */);
      return;
    }

    setJoiningWaitlist(true);
    setWaitlistError(null);
    try {
      const res = await fetch(
        agentNativePath("/_agent-native/builder/branch-waitlist"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: trimmed,
            pageUrl:
              typeof window === "undefined" ? undefined : window.location.href,
            useCase: "design_make_real_waitlist",
            source: "design_make_real_dialog",
          }),
        },
      );
      const responseText = await res.text();
      let payload: { error?: unknown } | null = null;
      if (responseText) {
        try {
          const parsed: unknown = JSON.parse(responseText);
          if (parsed !== null && typeof parsed === "object") {
            payload = parsed as { error?: unknown };
          }
        } catch {
          // coercion-ok: non-JSON bodies still fail via !res.ok below.
          payload = null;
        }
      }
      if (!res.ok) {
        throw new Error(
          typeof payload?.error === "string"
            ? payload.error
            : "Couldn't join the waitlist. Please try again." /* i18n-ignore */,
        );
      }
      const formSubmitted =
        payload !== null &&
        "formSubmitted" in payload &&
        (payload as { formSubmitted?: unknown }).formSubmitted === true;
      if (!formSubmitted) {
        throw new Error(
          "Waitlist signup isn't available right now. Please try again later." /* i18n-ignore */,
        );
      }
      setWaitlistJoined(true);
    } catch (err) {
      setWaitlistError(
        err instanceof Error
          ? err.message
          : "Couldn't join the waitlist. Please try again." /* i18n-ignore */,
      );
    } finally {
      setJoiningWaitlist(false);
    }
  };

  const busy = pending || joiningWaitlist;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
    >
      <DialogPopup>
        {!canMigrate ? (
          waitlistJoined ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Text color="success">
                    <CheckCircledIcon />
                  </Text>
                  {"You're on the waitlist" /* i18n-ignore */}
                </DialogTitle>
                <DialogDescription>
                  {"We'll email you when access opens." /* i18n-ignore */}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button onClick={() => onOpenChange(false)}>
                  {"Close" /* i18n-ignore */}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <RocketIcon />
                  {"Make this a real app" /* i18n-ignore */}
                </DialogTitle>
                <DialogDescription>
                  {
                    "Convert designs into real React + Tailwind code with components and git branches. Join the waitlist for early access." /* i18n-ignore */
                  }
                </DialogDescription>
              </DialogHeader>
              <form
                className="grid gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleJoinWaitlist();
                }}
              >
                <Field invalid={Boolean(waitlistError)}>
                  <FieldLabel>{t("makeReal.emailLabel")}</FieldLabel>
                  <Input
                    type="email"
                    value={waitlistEmail}
                    onChange={(event) => setWaitlistEmail(event.target.value)}
                    placeholder={"you@company.com" /* i18n-ignore */}
                    autoComplete="email"
                    disabled={joiningWaitlist}
                  />
                  {waitlistError ? (
                    <FieldError match role="alert">
                      {waitlistError}
                    </FieldError>
                  ) : null}
                </Field>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    disabled={joiningWaitlist}
                    color="gray"
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={joiningWaitlist}>
                    {joiningWaitlist ? (
                      <>
                        <Spinner />
                        {"Joining…" /* i18n-ignore */}
                      </>
                    ) : (
                      "Join waitlist" /* i18n-ignore */
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </>
          )
        ) : result?.status === "not-configured" && result.cta ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <RocketIcon />
                {result.cta.label}
              </DialogTitle>
              {result.cta.description ? (
                <DialogDescription>{result.cta.description}</DialogDescription>
              ) : null}
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                color="gray"
              >
                Cancel
              </Button>
              {result.cta.connectUrl ? (
                result.cta.kind === "connect-builder" ? (
                  <BuilderConnectPopover flow={builderConnect}>
                    <Button>
                      {result.cta.primaryAction}
                      <ExternalLinkIcon />
                    </Button>
                  </BuilderConnectPopover>
                ) : (
                  <ButtonLink
                    href={result.cta.connectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {result.cta.primaryAction}
                    <ExternalLinkIcon />
                  </ButtonLink>
                )
              ) : null}
            </DialogFooter>
          </>
        ) : result?.status === "processing" ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Text color="success">
                  <CheckCircledIcon />
                </Text>
                {"Migration started" /* i18n-ignore */}
              </DialogTitle>
              <DialogDescription>
                {
                  "Builder is generating your React app branch." /* i18n-ignore */
                }
              </DialogDescription>
            </DialogHeader>
            {(result.branchName || result.url) && (
              <div className="flex flex-col gap-2">
                {result.branchName ? (
                  <DataList>
                    <DataListItem>
                      <DataListLabel>{t("makeReal.branchLabel")}</DataListLabel>
                      <DataListValue>{result.branchName}</DataListValue>
                    </DataListItem>
                  </DataList>
                ) : null}
                {result.url && !anStudioEnabled ? (
                  <Link
                    href={withBuilderUtmTrackingParams(result.url, {
                      campaign: "product",
                      content: "design_migration",
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1"
                  >
                    {"Open in Builder" /* i18n-ignore */}
                    <ExternalLinkIcon />
                  </Link>
                ) : null}
              </div>
            )}
            <DialogFooter>
              <Button onClick={() => onOpenChange(false)}>
                {"Done" /* i18n-ignore */}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <RocketIcon />
                {"Make this a real app" /* i18n-ignore */}
              </DialogTitle>
              <DialogDescription>
                {
                  "Export this design as a full React + Tailwind app with components, state, and Git branches." /* i18n-ignore */
                }
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={pending}
                color="gray"
              >
                Cancel
              </Button>
              <Button onClick={() => onConfirm()} disabled={pending}>
                {pending ? (
                  <>
                    <Spinner />
                    {"Starting migration…" /* i18n-ignore */}
                  </>
                ) : (
                  "Start migration" /* i18n-ignore */
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogPopup>
    </Dialog>
  );
}
