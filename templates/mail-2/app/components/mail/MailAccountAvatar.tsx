import { useAvatarUrl } from "@agent-native/core/client/use-avatar";
import { useSession } from "@agent-native/core/client/use-session";
import { useState } from "react";

import { accountInitial } from "./account-preferences";

interface MailAccountAvatarProps {
  email: string | null | undefined;
  imageUrl?: string | undefined;
  name?: string | undefined;
  preferProfileInitial?: boolean;
}

function AccountAvatarImage({
  email,
  imageUrl,
  name,
  preferProfileInitial,
}: MailAccountAvatarProps) {
  const storedImage = useAvatarUrl(email);
  const [failedImages, setFailedImages] = useState<readonly string[]>([]);
  const { session } = useSession();
  // Accounts connected before the profile scope was requested have no stored
  // photo; the signed-in Google account's own session photo covers them.
  const isSessionAccount =
    email &&
    session?.email &&
    session.email.trim().toLowerCase() === email.trim().toLowerCase();
  const sessionImage = isSessionAccount ? session.image : undefined;
  const image = [imageUrl, sessionImage, storedImage].find(
    (candidate) => candidate && !failedImages.includes(candidate),
  );
  if (!image) {
    const profileName =
      isSessionAccount && preferProfileInitial ? session.name : null;
    const initialSource = name?.trim() || profileName?.trim() || email;
    return <>{initialSource ? accountInitial(initialSource) : "G"}</>;
  }
  return (
    <img
      alt=""
      aria-hidden="true"
      draggable={false}
      src={image}
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        borderRadius: "inherit",
      }}
      onError={() => setFailedImages((prev) => [...prev, image])}
    />
  );
}

export function MailAccountAvatar(props: MailAccountAvatarProps) {
  return (
    <AccountAvatarImage
      key={props.email?.trim().toLowerCase() ?? ""}
      {...props}
    />
  );
}
