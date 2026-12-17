import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/base-ui/avatar";
import {
  readParticipantPhoto,
  type ParticipantPhoto,
} from "@shared/participant-photo";
import { useEffect, useRef, useState, type ComponentPropsWithRef } from "react";

import { useIsHouseSkin } from "@/components/house/kit";

import "./CalendarParticipantAvatar.css";

/** The response badge remains outside the image so it also survives image failure. */
export function CalendarParticipantAvatar({
  name,
  label,
  photo,
  children,
  className,
  ...spanProps
}: ComponentPropsWithRef<"span"> & {
  name: string;
  label: string;
  photo?: ParticipantPhoto | undefined;
}) {
  const validPhoto = readParticipantPhoto(photo);
  const url = validPhoto?.url;
  const imgRef = useRef<HTMLImageElement>(null);
  const [loadedURL, setLoadedURL] = useState<string | undefined>();
  const [failedURL, setFailedURL] = useState<string | undefined>();
  useEffect(() => {
    const image = imgRef.current;
    if (url && image && image.complete && image.naturalWidth > 0) {
      setLoadedURL(url);
    }
  }, [url]);
  const loaded = !!url && loadedURL === url && failedURL !== url;
  const initial = Array.from(name)[0] ?? "";
  const house = useIsHouseSkin();
  if (house)
    return (
      <span
        {...spanProps}
        className={`calendar-event-guest-avatar${className ? ` ${className}` : ""}`}
        role="img"
        aria-label={label}
      >
        <Avatar aria-hidden="true">
          {url ? (
            <AvatarImage
              src={url}
              alt=""
              referrerPolicy="no-referrer"
              draggable={false}
            />
          ) : null}
          <AvatarFallback>{initial.toUpperCase()}</AvatarFallback>
        </Avatar>
        {children}
      </span>
    );
  return (
    <span
      {...spanProps}
      className={`calendar-event-guest-avatar${className ? ` ${className}` : ""}`}
      role="img"
      aria-label={label}
    >
      {!loaded && initial ? (
        <div className="calendar-event-guest-avatar-initials">
          {initial.toUpperCase()}
        </div>
      ) : null}
      {url && failedURL !== url ? (
        <img
          ref={imgRef}
          className="calendar-event-guest-avatar-photo"
          src={url}
          alt=""
          aria-hidden="true"
          data-loaded={loaded ? "true" : "false"}
          referrerPolicy="no-referrer"
          draggable={false}
          onLoad={() => setLoadedURL(url)}
          onError={() => setFailedURL(url)}
        />
      ) : null}
      {children}
    </span>
  );
}
