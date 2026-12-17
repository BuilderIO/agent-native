import { uploadEditorImage } from "@agent-native/core/client/uploads";
import { readSettingsReturnPath } from "@agent-native/toolkit/app/settings/shell";
import { DEFAULT_CALENDAR_VIEW_SETTINGS } from "@shared/calendar-view-settings";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";

import { CalendarSettingsDialogFrame } from "@/components/calendars/LazyCalendarStudioSettingsSurface";
import { useCalendarActionMutation } from "@/components/calendars/useCalendarActionMutation";
import {
  CalendarSettingsHost,
  type CalendarProfileSettings,
} from "@/components/settings";
import {
  callInteractiveAction,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";
import {
  calendarProfilePhotoQueryOptions,
  commitCalendarProfilePhoto,
} from "@/lib/calendar-profile-photo-query";
import { useCalendarProfileName } from "@/lib/use-calendar-profile-name";

import type { CalendarProfileSettingsUpdate } from "./CalendarSettingsPages";

export function CalendarProfileSettingsEntry({
  settingsPageTitle,
}: {
  settingsPageTitle: string;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useSession();
  const sessionEmail = session.session?.email ?? null;
  const isAuthenticated =
    session.status === "authenticated" && sessionEmail !== null;
  const profilePhotoQuery = useActionQuery<{ url?: string | null }>(
    "get-profile-photo",
    {},
    calendarProfilePhotoQueryOptions(isAuthenticated, sessionEmail),
  );
  const usernameQuery = useActionQuery<{ username?: string }>(
    "get-calendar-username",
    {},
    {
      enabled: isAuthenticated,
      queryKeyScope: [sessionEmail],
      staleTime: 60_000,
    },
  );
  const displayName = useCalendarProfileName(
    isAuthenticated,
    sessionEmail,
    session.session?.name,
  );
  const profilePhotoMutation = useCalendarActionMutation<
    unknown,
    { url: string | null }
  >("update-profile-photo");
  const usernameMutation = useCalendarActionMutation<
    unknown,
    { username: string }
  >("update-calendar-username");
  const deleteAccountMutation = useCalendarActionMutation<
    unknown,
    Record<string, never>
  >("delete-calendar-account");
  const userProfileMutation = useCalendarActionMutation<
    unknown,
    { name: string }
  >("update-user-profile");
  const username = usernameQuery.data?.username;
  const customProfilePhotoUrl = profilePhotoQuery.data?.url ?? null;
  const profile: CalendarProfileSettings = {
    displayName,
    avatarUrl: customProfilePhotoUrl ?? session.session?.image ?? null,
    hasCustomAvatar: customProfilePhotoUrl !== null,
    fallbackAvatarUrl: session.session?.image ?? null,
    ...(username === undefined
      ? {}
      : {
          username,
          publicSchedulingUrl: `${typeof window === "undefined" ? "" : window.location.origin}/schedule`,
        }),
  };
  const closeSettings = () => {
    void navigate(readSettingsReturnPath() ?? "/home", { replace: true });
  };

  return (
    <CalendarSettingsDialogFrame settingsPageTitle={settingsPageTitle}>
      <CalendarSettingsHost
        viewSettings={DEFAULT_CALENDAR_VIEW_SETTINGS}
        onViewSettingsChange={() => undefined}
        profile={profile}
        conferencingProviders={[]}
        conferencingCustomVideoLinks={[]}
        onCloseSettings={closeSettings}
        {...(isAuthenticated
          ? {
              onUploadProfilePhoto: async (file, uploadOptions) => {
                const { src } = await uploadEditorImage(file);
                uploadOptions?.onUploaded?.(src);
                await profilePhotoMutation.mutateAsync({ url: src });
                commitCalendarProfilePhoto(queryClient, sessionEmail, src);
                return src;
              },
              onRemoveProfilePhoto: async () => {
                await profilePhotoMutation.mutateAsync({ url: null });
                commitCalendarProfilePhoto(queryClient, sessionEmail, null);
              },
              onCheckUsernameAvailability: async (value: string) => {
                const result = await callInteractiveAction<{
                  available: boolean;
                }>(
                  "check-calendar-username-availability",
                  { username: value },
                  { method: "GET" },
                );
                return result.available;
              },
              onSaveUsername: async (value: string) => {
                await usernameMutation.mutateAsync({ username: value });
              },
              onDeleteAccount: async () => {
                await deleteAccountMutation.mutateAsync({});
              },
              onSaveProfile: async ({
                displayName,
              }: CalendarProfileSettingsUpdate) => {
                if (displayName === undefined) return;
                await userProfileMutation.mutateAsync({ name: displayName });
                session.retry();
              },
            }
          : {})}
      />
    </CalendarSettingsDialogFrame>
  );
}
