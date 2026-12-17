import { useT } from "@agent-native/core/client/i18n";
import { workspaceProviderOAuthUrl } from "@agent-native/core/client/integrations";
import { sonnerToast } from "@/components/ui/sonner";
import {
  IconArrowRight,
  IconBrandZoom,
  IconChevronDown,
  IconCheck,
  IconCopy,
  IconLink,
  IconVideo,
  IconVideoOff,
} from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useInRouterContext, useNavigate } from "react-router";

import { meetingProviderName } from "@/components/calendars/shortcut-meeting";
import {
  zoomMeetingRequest,
  type ZoomMeetingRequest,
} from "@/components/calendars/zoom-meeting-request";
import { useOptionalQueryClient } from "@/components/event-recents";
import { useConfirmation } from "@/components/house/dialogs";
import {
  EditorMenu,
  EditorMenuSeparator,
  ProviderCommand,
} from "@/components/house/EditorMenu";
import { Button } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";
import { calendarSettingsPathForSection } from "@/components/settings";
import {
  useActionMutation,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";
import { calendarConnectReturnPath } from "@/lib/calendar-connect-return";

import type { CalendarConferencingSettings } from "../../shared/calendar-conferencing-settings.js";
import { isSafeConferenceUrl } from "../../shared/conference-links.js";
import type {
  CalendarEvent,
  CalendarEventConferenceAction,
} from "../../shared/types.js";

// Codes longer than this show their label instead, so the row never grows.
const MAX_INLINE_CODE_LENGTH = 20;

/** A meeting link chosen in the editor that is not saved with the event yet. */
export type PendingMeetingLink = { url: string; title?: string };

export function withoutMeetingLink(value: string, url: string): string {
  return value
    .split("\n")
    .filter((line) => line.trim() !== url)
    .join("\n");
}

export function conferenceCodeFor(
  event: CalendarEvent | undefined,
  url: string | undefined,
): { code: string; label: string } | undefined {
  if (!url) return undefined;
  const entry = event?.conferenceData?.entryPoints?.find(
    (point) => point.uri === url,
  );
  const password = entry?.password || entry?.passcode;
  if (password) return { code: password, label: "Passcode" };
  const id = entry?.meetingCode || entry?.pin;
  if (id) return { code: id, label: "Meeting ID" };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  const provider = meetingProviderName(url);
  if (provider === "Zoom") {
    const password = parsed.searchParams.get("pwd");
    if (password) return { code: password, label: "Passcode" };
    const id = parsed.pathname.split("/")[2];
    return id ? { code: id, label: "Meeting ID" } : undefined;
  }
  if (provider === "Google Meet") {
    const segments = parsed.pathname.split("/").filter(Boolean);
    const code = segments.length === 1 ? segments[0] : undefined;
    return code ? { code, label: "Meeting code" } : undefined;
  }
  return undefined;
}

type ProviderRow = {
  key: string;
  title: string;
  detail?: string | undefined;
  icon: ReactNode;
  selected?: boolean;
  onSelect: () => void;
};

// Built-in providers and saved links share one list ordered by title.
function ProviderItems({
  rows,
  links,
  selectedUrl,
  onSelectLink,
}: {
  rows: ProviderRow[];
  links: { id: string; label: string; url: string }[];
  selectedUrl?: string | undefined;
  onSelectLink: (link: { label: string; url: string }) => void;
}) {
  const all = [
    ...rows,
    ...links.map((link) => ({
      key: link.id,
      title: link.label,
      icon: <IconLink size={16} aria-hidden="true" />,
      selected: link.url === selectedUrl,
      onSelect: () => onSelectLink(link),
    })),
  ].sort((a, b) => (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
  return (
    <>
      {all.map((row) => (
        <ProviderCommand
          key={row.key}
          icon={row.icon}
          title={row.title}
          selected={row.selected}
          detail={"detail" in row ? row.detail : undefined}
          onSelect={row.onSelect}
        />
      ))}
    </>
  );
}

type AccountState = {
  /** Undefined while the connection read is in flight. */
  zoomConnected?: boolean | undefined;
  zoomOAuthConfigured?: boolean | undefined;
  zoomConnectionReadFailed?: boolean | undefined;
  settings?: CalendarConferencingSettings | undefined;
  /** Ignored while a previous request is in flight. */
  createZoomMeeting?:
    | ((handlers: {
        request: ZoomMeetingRequest;
        onSuccess: (joinUrl: string) => void;
        onError: () => void;
      }) => void)
    | undefined;
};

// Mounted only while the menu is open, so the account reads happen on demand.
function ProviderMenuWithAccounts({
  rowsFor,
  selectedUrl,
  onSelectLink,
}: {
  rowsFor: (state: AccountState) => ProviderRow[];
  selectedUrl?: string | undefined;
  onSelectLink: (link: { label: string; url: string }) => void;
}) {
  const session = useSession();
  const sessionEmail = session.session?.email ?? null;
  const queryOptions =
    sessionEmail !== null
      ? { queryKeyScope: [sessionEmail], staleTime: 60_000 }
      : { staleTime: 60_000 };
  const settings = useActionQuery(
    "get-conferencing-settings",
    {},
    queryOptions,
  );
  const zoom = useActionQuery("get-zoom-connection", {}, queryOptions);
  const createZoomMeeting = useActionMutation("create-zoom-meeting");
  const state = {
    createZoomMeeting: ({
      request,
      onSuccess,
      onError,
    }: {
      request: ZoomMeetingRequest;
      onSuccess: (joinUrl: string) => void;
      onError: () => void;
    }) => {
      if (createZoomMeeting.isPending) return;
      // Selecting the row closes the menu and unmounts this component, which
      // drops mutate's per-call callbacks; the returned promise still settles.
      createZoomMeeting.mutateAsync(request).then(
        ({ joinUrl }) => onSuccess(joinUrl),
        () => onError(),
      );
    },
    settings: settings.data,
    zoomConnected: zoom.isError ? false : zoom.data?.connected,
    zoomOAuthConfigured: zoom.data?.oauthConfigured,
    zoomConnectionReadFailed: zoom.isError,
  };
  return (
    <ProviderItems
      rows={rowsFor(state)}
      links={(settings.data?.customVideoLinks ?? []).filter((link) =>
        isSafeConferenceUrl(link.url),
      )}
      selectedUrl={selectedUrl}
      onSelectLink={onSelectLink}
    />
  );
}

// The menu that triggers the prompt unmounts when the choice is applied, so the
// owner of the dialog is the editor, not the menu.
export function useAutoAddConferencingPrompt() {
  const [open, setOpen] = useState(false);
  return {
    show: () => setOpen(true),
    dialog: open ? (
      <AutoAddConferencingDialog onClose={() => setOpen(false)} />
    ) : null,
  };
}

function AutoAddConferencingDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
  } = useConfirmation();
  const mutation = useActionMutation("update-conferencing-settings");
  const provider = t("calendarStudio.googleMeet");
  const markViewed = useRef(mutation.mutate);
  const settled = useRef(false);
  useEffect(() => {
    markViewed.current({ operation: "mark-auto-add-prompt-viewed" });
  }, []);
  const finish = (confirmed: boolean) => {
    if (settled.current) return;
    settled.current = true;
    if (confirmed) {
      const errorTitle = t("calendarStudio.autoAddToastNotSet");
      const errorDescription = t("calendarStudio.autoAddToastChangeInSettings");
      mutation
        .mutateAsync({
          operation: "select-provider",
          providerId: "meet",
        })
        .then(
          () =>
            sonnerToast(t("calendarStudio.autoAddToastSet"), {
              description: t("calendarStudio.autoAddToastWillAdd", {
                provider,
              }),
            }),
          () =>
            sonnerToast.error(errorTitle, {
              description: errorDescription,
            }),
        );
    } else {
      sonnerToast(t("calendarStudio.autoAddToastNotSet"), {
        description: t("calendarStudio.autoAddToastChangeInSettings"),
      });
    }
    onClose();
  };
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) finish(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("calendarStudio.autoAddTitle", { provider })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("calendarStudio.autoAddBody", { provider })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            onClick={(event) => {
              event.preventDefault();
              finish(false);
            }}
          >
            {t("calendarStudio.autoAddDontChange")}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              finish(true);
            }}
          >
            {t("calendarStudio.autoAddConfirm", { provider })}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ManageConferencingItem() {
  const t = useT();
  const navigate = useNavigate();
  return (
    <ProviderCommand
      icon={<IconArrowRight size={16} aria-hidden="true" />}
      title={t("calendarStudio.manageConferencing")}
      onSelect={() => navigate(calendarSettingsPathForSection("conferencing"))}
    />
  );
}

const ZOOM_AUTH_POLL_MS = 2000;
// Closing the authorization window without connecting shows nothing, so the
// wait has to end on its own.
const ZOOM_AUTH_WAIT_MS = 5 * 60 * 1000;

// Mounted from the handoff until the connection flips to connected, then
// until the meeting request settles: unmounting earlier drops its callbacks.
function ZoomAuthorizationWatch({
  request,
  onJoinUrl,
  onFailed,
  onStop,
}: {
  request: ZoomMeetingRequest;
  onJoinUrl: (joinUrl: string) => void;
  onFailed: () => void;
  onStop: () => void;
}) {
  const t = useT();
  const session = useSession();
  const sessionEmail = session.session?.email ?? null;
  const createMeeting = useActionMutation("create-zoom-meeting");
  const connection = useActionQuery(
    "get-zoom-connection",
    {},
    {
      ...(sessionEmail !== null ? { queryKeyScope: [sessionEmail] } : {}),
      refetchOnWindowFocus: (query) => query.state.data?.connected !== true,
      refetchInterval: (query) =>
        query.state.data?.connected ? false : ZOOM_AUTH_POLL_MS,
    },
  );
  const started = useRef(false);
  const mounted = useRef(true);
  const latest = useRef({ request, onJoinUrl, onFailed, onStop });
  latest.current = { request, onJoinUrl, onFailed, onStop };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const connected = connection.data?.connected === true;
  useEffect(() => {
    if (!connected || started.current) return;
    started.current = true;
    createMeeting.mutate(latest.current.request, {
      onSuccess: ({ joinUrl }) => {
        if (!mounted.current) return;
        latest.current.onJoinUrl(joinUrl);
        latest.current.onStop();
      },
      onError: () => {
        if (!mounted.current) return;
        sonnerToast.error(t("calendarStudio.zoomMeetingUnavailableTitle"), {
          description: t("calendarStudio.zoomMeetingUnavailableMessage"),
        });
        latest.current.onStop();
      },
    });
  }, [connected]);
  useEffect(() => {
    if (connection.isError && !started.current) latest.current.onFailed();
  }, [connection.isError]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (mounted.current && !started.current) latest.current.onStop();
    }, ZOOM_AUTH_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}

// Zoom is authorized in a second window. This window keeps reading the
// connection and adds the meeting once it is connected; it only reports a
// failure when the connection cannot be read.
function useZoomHandoff({
  watching,
  request,
  onJoinUrl,
}: {
  watching: boolean;
  request: ZoomMeetingRequest;
  onJoinUrl: (joinUrl: string) => void;
}) {
  const t = useT();
  const [waiting, setWaiting] = useState(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const fail = () => {
    if (!mountedRef.current) return;
    setWaiting(false);
    sonnerToast.error(t("calendarStudio.zoomConnectFailedTitle"), {
      description: t("calendarStudio.zoomConnectFailedMessage"),
      action: { label: t("calendarStudio.retry"), onClick: start },
    });
  };
  const start = () => {
    if (!mountedRef.current) return;
    const url = workspaceProviderOAuthUrl("zoom", {
      appId: "calendar-2",
      returnPath: calendarConnectReturnPath(),
    });
    if (!window.open(url, "_blank")) {
      fail();
      return;
    }
    setWaiting(true);
  };
  const watcher =
    waiting && watching ? (
      <ZoomAuthorizationWatch
        request={request}
        onJoinUrl={onJoinUrl}
        onFailed={fail}
        onStop={() => setWaiting(false)}
      />
    ) : null;
  return { start, watcher };
}

export function EventConferencingMenu({
  variant,
  googleMeetAvailable = true,
  event,
  conferenceUrl,
  conferenceAction,
  pendingLink,
  onPendingLinkChange,
  readOnly,
  location,
  description,
  fieldName,
  onConferenceActionChange,
  onLocationChange,
  onDescriptionChange,
  onAutoAddPrompt,
  zoomRequest,
}: {
  /** "add" replaces the empty-state plus button; "provider" is the row under Join. */
  variant: "add" | "provider";
  googleMeetAvailable?: boolean | undefined;
  event?: CalendarEvent | undefined;
  conferenceUrl?: string | undefined;
  conferenceAction?: CalendarEventConferenceAction | undefined;
  pendingLink?: PendingMeetingLink | undefined;
  onPendingLinkChange?: (link: PendingMeetingLink | undefined) => void;
  readOnly: boolean;
  location: string;
  // guard:allow-required-description - calendar event description passed for conference link parsing, not UI chrome
  description: string;
  /** Marks the trigger so the editor can focus this field from a chord.
 * The catalog binds `e j` to edit conferencing; without a stable hook on the
 * trigger that binding had nothing to focus. */
  fieldName?: string | undefined;
  onConferenceActionChange: (
    action: CalendarEventConferenceAction | undefined,
  ) => void;
  onLocationChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  /** Called after the first provider choice when no default is set yet. */
  onAutoAddPrompt?: (() => void) | undefined;
  zoomRequest?: ZoomMeetingRequest | undefined;
}) {
  const t = useT();
  const inRouter = useInRouterContext();
  const queryClient = useOptionalQueryClient();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [zoomCreating, setZoomCreating] = useState(false);
  const zoomCreatingRef = useRef(false);
  const hasMeeting =
    Boolean(pendingLink) || (Boolean(conferenceUrl) && !conferenceAction);
  const provider = conferenceUrl
    ? meetingProviderName(conferenceUrl)
    : undefined;
  const meetsPending = conferenceAction === "create_google_meet";
  const code = hasMeeting ? conferenceCodeFor(event, conferenceUrl) : undefined;
  const currentTitle = meetsPending
    ? t("calendarStudio.googleMeet")
    : hasMeeting
      ? (pendingLink?.title ??
        provider ??
        (event?.conferenceData?.conferenceSolution?.name ||
          t("calendarStudio.conferencingProvider")))
      : t("calendarStudio.conferencing");
  const meetSelected =
    meetsPending || (hasMeeting && provider === "Google Meet");
  const zoomSelected = hasMeeting && provider === "Zoom";
  // A meeting from any other provider is listed as the current choice, named
  // by the calendar's own label when the link is not a known provider.
  const nativeTitle =
    hasMeeting && !meetSelected && !zoomSelected
      ? (provider ??
        event?.conferenceData?.conferenceSolution?.name ??
        t("calendarStudio.conferencingProvider"))
      : undefined;

  const withoutReplacedLinks = (value: string) =>
    [pendingLink?.url, conferenceUrl].reduce<string>(
      (next, url) => (url ? withoutMeetingLink(next, url) : next),
      value,
    );

  // A chosen link replaces the previous draft link, and a meeting already saved
  // on the event is removed when the draft is saved.
  const applyMeetingLink = (link: PendingMeetingLink) => {
    const nextLocation = withoutReplacedLinks(location);
    const nextDescription = withoutReplacedLinks(description);
    if (!nextLocation.trim()) {
      onLocationChange(link.url);
      if (nextDescription !== description) onDescriptionChange(nextDescription);
    } else {
      if (nextLocation !== location) onLocationChange(nextLocation);
      if (!nextDescription.includes(link.url))
        onDescriptionChange(
          nextDescription ? `${nextDescription}\n${link.url}` : link.url,
        );
      else if (nextDescription !== description)
        onDescriptionChange(nextDescription);
    }
    onPendingLinkChange?.(link);
    if (!pendingLink)
      onConferenceActionChange(conferenceUrl ? "remove" : undefined);
  };
  const applyMeetingLinkRef = useRef(applyMeetingLink);
  applyMeetingLinkRef.current = applyMeetingLink;
  const dropPendingLink = () => {
    if (!pendingLink) return;
    onLocationChange(withoutMeetingLink(location, pendingLink.url));
    onDescriptionChange(withoutMeetingLink(description, pendingLink.url));
    onPendingLinkChange?.(undefined);
  };
  const dropReplacedLinks = () => {
    const nextLocation = withoutReplacedLinks(location);
    const nextDescription = withoutReplacedLinks(description);
    if (nextLocation !== location) onLocationChange(nextLocation);
    if (nextDescription !== description) onDescriptionChange(nextDescription);
    if (pendingLink) onPendingLinkChange?.(undefined);
  };

  const dropSavedTextLink = () => {
    if (!conferenceUrl) return;
    if (
      event?.conferenceData?.entryPoints?.some(
        (point) => point.uri === conferenceUrl,
      )
    )
      return;
    const nextLocation = withoutMeetingLink(location, conferenceUrl);
    const nextDescription = withoutMeetingLink(description, conferenceUrl);
    if (nextLocation !== location) onLocationChange(nextLocation);
    if (nextDescription !== description) onDescriptionChange(nextDescription);
  };

  const meetingRequest =
    zoomRequest ?? zoomMeetingRequest({ title: event?.title });
  const zoomHandoff = useZoomHandoff({
    watching: Boolean(queryClient),
    request: meetingRequest,
    onJoinUrl: (joinUrl) => applyMeetingLinkRef.current({ url: joinUrl }),
  });
  const providerRows = ({
    zoomConnected,
    zoomOAuthConfigured,
    zoomConnectionReadFailed,
    settings,
    createZoomMeeting,
  }: AccountState) => {
    const connectZoom = () => {
      if (zoomOAuthConfigured === false) {
        sonnerToast.error(t("calendarStudio.zoomConnectNotConfiguredTitle"), {
          description: t("calendarStudio.zoomConnectNotConfiguredMessage"),
        });
        return;
      }
      if (zoomConnectionReadFailed || zoomOAuthConfigured !== true) {
        sonnerToast.error(t("calendarStudio.zoomConnectFailedTitle"), {
          description: t("calendarStudio.zoomConnectFailedMessage"),
        });
        return;
      }
      zoomHandoff.start();
    };
    const rows: ProviderRow[] = [
      {
        key: "googleMeet",
        title: t("calendarStudio.googleMeet"),
        icon: <IconVideo size={16} aria-hidden="true" />,
        selected: meetSelected,
        onSelect: () => {
          if (meetSelected) return;
          dropReplacedLinks();
          onConferenceActionChange("create_google_meet");
          if (
            settings &&
            !settings.autoAddPromptViewed &&
            !settings.selectedProviderId
          )
            onAutoAddPrompt?.();
        },
      },
      {
        key: "zoom",
        title: t("calendarStudio.conferencingZoom"),
        // The connection read has no answer yet: show nothing rather than a
        // Connect label that may flip.
        detail:
          queryClient && zoomConnected === undefined
            ? undefined
            : zoomConnected
              ? undefined
              : t("calendarStudio.conferencingConnect"),
        icon: <IconBrandZoom size={16} aria-hidden="true" />,
        selected: zoomSelected,
        onSelect: zoomConnected
          ? () => {
              if (zoomSelected || zoomCreatingRef.current || !createZoomMeeting)
                return;
              zoomCreatingRef.current = true;
              setZoomCreating(true);
              createZoomMeeting({
                request: meetingRequest,
                onSuccess: (joinUrl) => {
                  zoomCreatingRef.current = false;
                  if (!mountedRef.current) return;
                  setZoomCreating(false);
                  applyMeetingLinkRef.current({ url: joinUrl });
                },
                onError: () => {
                  zoomCreatingRef.current = false;
                  if (!mountedRef.current) return;
                  setZoomCreating(false);
                  sonnerToast.error(
                    t("calendarStudio.zoomMeetingUnavailableTitle"),
                    {
                      description: t(
                        "calendarStudio.zoomMeetingUnavailableMessage",
                      ),
                    },
                  );
                },
              });
            }
          : connectZoom,
      },
    ];
    if (!googleMeetAvailable && !meetSelected) rows.shift();
    const customSelected = settings?.customVideoLinks.some(
      (link) => link.url === conferenceUrl,
    );
    if (nativeTitle && !customSelected)
      rows.push({
        key: "native",
        title: nativeTitle,
        icon: <IconVideo size={16} aria-hidden="true" />,
        selected: true,
        onSelect: () => {},
      });
    return rows;
  };

  const mountedRef = useRef(true);
  const copiedTimerRef = useRef<number | null>(null);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const copy = (value: string) => {
    const writeText = navigator.clipboard?.writeText;
    if (typeof writeText !== "function") {
      sonnerToast.error(t("calendarStudio.copyConferencingLinkFailed"));
      return;
    }
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(value))
      .then(
        () => {
          if (!mountedRef.current) return;
          setCopied(true);
          if (copiedTimerRef.current !== null) {
            window.clearTimeout(copiedTimerRef.current);
          }
          copiedTimerRef.current = window.setTimeout(() => {
            copiedTimerRef.current = null;
            setCopied(false);
          }, 1500);
          sonnerToast(t("calendarStudio.copiedToClipboard"), {
            description: t("calendarStudio.copiedEmailQuote", { text: value }),
          });
        },
        () => {
          if (!mountedRef.current) return;
          sonnerToast.error(t("calendarStudio.copyConferencingLinkFailed"));
        },
      );
  };

  const house = useIsHouseSkin();
  const Action = house ? Button : "button";
  const triggerRef = useRef<HTMLButtonElement>(null);
  const trigger =
    variant === "add" ? (
      <Action
        {...(house ? { variant: "ghost" as const } : {})}
        ref={triggerRef}
        className="calendar-event-editor-add-meeting"
        type="button"
        disabled={readOnly}
        data-calendar-field={fieldName}
        aria-label={t("calendarStudio.addGoogleMeet")}
      >
        <IconVideo size={18} aria-hidden="true" />
        <span>{t("calendarStudio.conferencing")}</span>
        <IconChevronDown
          className="calendar-event-editor-field-chevron"
          size={14}
          aria-hidden="true"
        />
      </Action>
    ) : (
      <Action
        {...(house ? { variant: "ghost" as const } : {})}
        ref={triggerRef}
        type="button"
        className="calendar-event-editor-meeting-provider-trigger"
        disabled={readOnly}
        data-calendar-field={fieldName}
        aria-label={t("calendarStudio.conferencingProvider")}
      >
        {meetSelected ? (
          <IconVideo size={16} aria-hidden="true" />
        ) : provider === "Zoom" ? (
          <IconBrandZoom size={16} aria-hidden="true" />
        ) : pendingLink?.title ? (
          <IconLink size={16} aria-hidden="true" />
        ) : hasMeeting ? (
          <IconVideo size={18} aria-hidden="true" />
        ) : (
          <IconVideoOff size={15} aria-hidden="true" />
        )}
        <div className="calendar-event-editor-meeting-provider-name">
          {currentTitle}
        </div>
      </Action>
    );

  const menu = (
    <EditorMenu
      trigger={trigger}
      open={open}
      onOpenChange={setOpen}
      anchorRef={triggerRef}
      width={209}
      className="calendar-event-editor-provider-menu"
      style={{ minWidth: 209 }}
    >
      {variant === "provider" ? (
        <>
          <ProviderCommand
            icon={<IconVideoOff size={16} aria-hidden="true" />}
            title={t("calendarStudio.noConferencing")}
            onSelect={() => {
              if (pendingLink) dropPendingLink();
              else {
                if (conferenceUrl && !meetsPending) dropSavedTextLink();
                onConferenceActionChange(
                  meetsPending && !conferenceUrl ? undefined : "remove",
                );
              }
            }}
          />
          <EditorMenuSeparator />
        </>
      ) : null}
      {queryClient ? (
        <ProviderMenuWithAccounts
          rowsFor={providerRows}
          selectedUrl={hasMeeting ? conferenceUrl : undefined}
          onSelectLink={({ label, url }) =>
            applyMeetingLink({ url, title: label })
          }
        />
      ) : (
        <ProviderItems
          rows={providerRows({})}
          links={[]}
          onSelectLink={({ label, url }) =>
            applyMeetingLink({ url, title: label })
          }
        />
      )}
      {inRouter ? (
        <>
          <EditorMenuSeparator />
          <ManageConferencingItem />
        </>
      ) : null}
    </EditorMenu>
  );
  if (zoomCreating)
    return (
      <div role="status" className="calendar-event-editor-meeting-note">
        {t("calendarStudio.zoomMeetingCreating")}
      </div>
    );
  if (variant === "add")
    return (
      <>
        {menu}
        {zoomHandoff.watcher}
      </>
    );
  return (
    <div className="calendar-event-editor-meeting-provider">
      {menu}
      {zoomHandoff.watcher}
      {code ? (
        <label
          className="calendar-event-editor-meeting-code"
          title={`${code.label}: ${code.code}`}
          role="button"
          tabIndex={0}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            copy(code.code);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            event.stopPropagation();
            copy(code.code);
          }}
        >
          {code.code.length > MAX_INLINE_CODE_LENGTH ? code.label : code.code}
        </label>
      ) : null}
      {hasMeeting && conferenceUrl ? (
        <Action
          {...(house
            ? { variant: "ghost" as const, size: "icon-xs" as const }
            : {})}
          type="button"
          className="calendar-event-editor-meeting-copy"
          title={t("calendarStudio.copyConferencingLink")}
          aria-label={t("calendarStudio.copyConferencingLink")}
          onClick={() => copy(conferenceUrl)}
        >
          {copied ? (
            <IconCheck size={14} aria-hidden="true" />
          ) : (
            <IconCopy size={14} aria-hidden="true" />
          )}
        </Action>
      ) : null}
    </div>
  );
}
