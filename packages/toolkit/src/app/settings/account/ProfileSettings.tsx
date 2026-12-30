import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useOrg } from "@agent-native/core/client/org";
import type { UserProfile } from "@agent-native/core/user-profile/shared";
import { Avatar } from "@agent-native/toolkit/design-system";
import { Alert, AlertDescription } from "@agent-native/toolkit/ui/alert";
import { Button } from "@agent-native/toolkit/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@agent-native/toolkit/ui/dialog";
import { Input } from "@agent-native/toolkit/ui/input";
import { Label } from "@agent-native/toolkit/ui/label";
import { Spinner } from "@agent-native/toolkit/ui/spinner";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { personInitials } from "../../shared/person-initials.js";
import { SettingsGroup, SettingsRow } from "../SettingsRow.js";
import { useAvatarUpload, useEmailChange } from "./account-hooks.js";

const key = (name: string) => `agentChat.settingsShell.account.${name}`;

/** Account › Profile: photo, name, and email. */
export function ProfileSettings() {
  const t = useT();
  const { session } = useSession();
  const email = session?.email;
  const profileQuery = useActionQuery<UserProfile>(
    "get-user-profile",
    undefined,
    { enabled: !!email },
  );
  const profileName = profileQuery.data?.name || session?.name || "";

  return (
    <SettingsGroup id="details" title={t("agentChat.common.details")}>
      <ProfilePhotoRow email={email} name={profileName || email || ""} />
      <ProfileNameRow
        email={email}
        profileName={profileName}
        loading={!!email && profileQuery.isLoading}
      />
      <ProfileEmailSettings />
    </SettingsGroup>
  );
}

function ProfilePhotoRow({
  email,
  name,
}: {
  email: string | undefined;
  name: string;
}) {
  const t = useT();
  const { avatarUrl, uploading, status, upload, remove } =
    useAvatarUpload(email);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void upload(file);
  };

  return (
    <SettingsRow
      id="profile-photo"
      label={t(key("profilePhoto"))}
      description={
        status === "saved" ? (
          <span className="text-primary" role="status">
            {t(key("photoUpdated"))}
          </span>
        ) : status === "removed" ? (
          <span className="text-primary" role="status">
            {t(key("photoRemoved"))}
          </span>
        ) : status === "error" ? (
          <span className="text-destructive" role="alert">
            {t(key("photoError"))}
          </span>
        ) : undefined
      }
      control={
        <div className="flex items-center gap-3">
          <Avatar
            name={name}
            src={status === "removed" ? null : avatarUrl}
            fallback={personInitials(name)}
            size="default"
            className="size-8 shrink-0 rounded-full border border-border bg-accent text-xs font-semibold text-muted-foreground"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleChange}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!email || uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? <Spinner aria-hidden="true" /> : null}
            {uploading ? t(key("uploading")) : t(key("change"))}
          </Button>
          {avatarUrl ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!email || uploading}
              onClick={() => void remove()}
            >
              {t(key("removePhoto"))}
            </Button>
          ) : null}
        </div>
      }
    />
  );
}

function ProfileNameRow({
  email,
  profileName,
  loading,
}: {
  email: string | undefined;
  profileName: string;
  loading: boolean;
}) {
  const t = useT();
  const updateProfile = useActionMutation<UserProfile, { name: string }>(
    "update-user-profile",
  );
  const [draft, setDraft] = useState(profileName);
  const [saved, setSaved] = useState(profileName);
  const editedRef = useRef(false);

  useEffect(() => {
    if (editedRef.current) return;
    setDraft(profileName);
    setSaved(profileName);
  }, [profileName]);

  const commit = () => {
    const next = draft.trim();
    if (!email || updateProfile.isPending) return;
    if (!next) {
      editedRef.current = false;
      setDraft(saved);
      return;
    }
    if (next === saved.trim()) {
      editedRef.current = false;
      return;
    }
    const previous = saved;
    setSaved(next);
    updateProfile.mutate(
      { name: next },
      {
        onSuccess: (profile) => {
          editedRef.current = false;
          setDraft(profile.name);
          setSaved(profile.name);
        },
        onError: () => {
          setSaved(previous);
        },
      },
    );
  };

  const revert = () => {
    editedRef.current = false;
    updateProfile.reset();
    setDraft(saved);
  };

  return (
    <SettingsRow
      id="profile-name"
      label={t(key("name"))}
      description={
        updateProfile.error ? (
          <span className="text-destructive" role="alert">
            {t(key("nameSaveError"))}
          </span>
        ) : updateProfile.isSuccess ? (
          <span className="text-primary" role="status">
            {t(key("nameSaved"))}
          </span>
        ) : (
          t(key("nameDescription"))
        )
      }
      control={
        <Input
          id="agent-native-profile-name"
          size="sm"
          value={draft}
          onChange={(event) => {
            editedRef.current = true;
            updateProfile.reset();
            setDraft(event.currentTarget.value);
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
            } else if (event.key === "Escape") {
              revert();
            }
          }}
          placeholder={t(key("namePlaceholder"))}
          disabled={!email || loading}
          aria-label={t(key("name"))}
          aria-invalid={updateProfile.error ? true : undefined}
          autoComplete="name"
          className="w-full sm:w-64"
        />
      }
    />
  );
}

export function ProfileEmailSettings() {
  const { session, status } = useSession();
  return status === "authenticated" && session?.email ? (
    <EmailRow key={session.email} email={session.email} />
  ) : null;
}

function EmailRow({ email }: { email: string }) {
  const t = useT();
  // A deployment without an email provider can never deliver the confirmation,
  // so the row says that up front instead of failing after a submit.
  const org = useOrg();
  const emailDeliveryAvailable = org.data?.emailConfigured !== false;
  const [open, setOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const { pending, status, setStatus, submit } = useEmailChange();

  const trimmed = newEmail.trim();
  const canSend =
    !pending &&
    emailDeliveryAvailable &&
    !!trimmed &&
    trimmed.toLowerCase() !== email.toLowerCase();

  const openDialog = (next: boolean) => {
    setOpen(next);
    if (next) {
      setNewEmail("");
      setStatus("idle");
    }
  };

  const send = async () => {
    if (!canSend) return;
    if (await submit(trimmed)) setOpen(false);
  };

  return (
    <SettingsRow
      id="email"
      label={t(key("email"))}
      description={
        status === "sent" && !open ? (
          <span className="text-primary" role="status">
            {t(key("emailChangeSent"))}
          </span>
        ) : emailDeliveryAvailable ? (
          email
        ) : (
          <span className="text-muted-foreground" role="status">
            {t(key("emailDeliveryUnavailable"))}
          </span>
        )
      }
      control={
        <Dialog open={open} onOpenChange={openDialog}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!emailDeliveryAvailable}
            onClick={() => openDialog(true)}
          >
            {t(key("change"))}
          </Button>
          <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>{t(key("changeEmail"))}</DialogTitle>
            </DialogHeader>
            <form
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                event.stopPropagation();
                void send();
              }}
            >
              <div className="grid gap-2">
                <Label htmlFor="agent-native-new-email">
                  {t(key("newEmail"))}
                </Label>
                <Input
                  id="agent-native-new-email"
                  type="email"
                  value={newEmail}
                  onChange={(event) => {
                    setStatus("idle");
                    setNewEmail(event.currentTarget.value);
                  }}
                  autoComplete="email"
                  autoFocus
                  required
                  readOnly={pending}
                />
              </div>
              {status === "error" ? (
                <Alert variant="destructive">
                  <AlertDescription>
                    {t(key("emailChangeError"))}
                  </AlertDescription>
                </Alert>
              ) : null}
              <DialogFooter className="gap-2 sm:space-x-0">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => openDialog(false)}
                >
                  {t("agentChat.common.cancel")}
                </Button>
                <Button type="submit" disabled={!canSend}>
                  {pending ? <Spinner aria-hidden="true" /> : null}
                  {pending ? t(key("sending")) : t(key("sendConfirmation"))}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      }
    />
  );
}
