import { appBasePath } from "@agent-native/core/client/api-path";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";

import { registerKeyHandler } from "../../lib/key-dispatcher";
import {
  currentLocationHtml,
  currentLocationLink,
  isCurrentLocationShortcut,
} from "./current-location-link";

export function useCurrentLocationCopy(
  accountEmail: string | null | undefined,
) {
  const location = useLocation();
  const [notice, setNotice] = useState<{
    message: string;
    failed: boolean;
    identity: string;
  } | null>(null);
  const serial = useRef(0);
  const identity = `${accountEmail ?? ""}\n${location.pathname}${location.search}`;
  const identityRef = useRef(identity);
  identityRef.current = identity;
  useEffect(
    () => () => {
      serial.current += 1;
    },
    [],
  );
  useEffect(() => {
    setNotice(null);
  }, [identity]);
  const copy = useCallback(() => {
    const attempt = ++serial.current;
    const publish = (message: string, failed: boolean) => {
      if (serial.current === attempt && identityRef.current === identity)
        setNotice({ message, failed, identity });
    };
    let link: string;
    try {
      link = currentLocationLink({
        href: window.location.href,
        pathname: location.pathname,
        basePath: appBasePath(),
        accountEmail: accountEmail ?? "",
      });
    } catch (error) {
      publish(
        error instanceof Error
          ? error.message
          : "Open a mail view before copying its location.",
        true,
      );
      return;
    }
    void writeClipboardText(link, { html: currentLocationHtml(link) }).then(
      (copied) =>
        publish(
          copied
            ? `"${link.replace(/^https?:\/\//, "").split("#")[0]}" copied to clipboard.`
            : "Clipboard access was denied. Allow clipboard access and try again.",
          !copied,
        ),
      () =>
        publish(
          "Clipboard access was denied. Allow clipboard access and try again.",
          true,
        ),
    );
  }, [accountEmail, identity, location.pathname]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!isCurrentLocationShortcut(event, navigator.platform)) return;
      event.preventDefault();
      const target = event.target;
      const editing =
        target instanceof HTMLElement &&
        (target.isContentEditable || target.matches("input, textarea"));
      if (event.repeat && !editing) return;
      copy();
    };
    return registerKeyHandler(handler, { editable: true });
  }, [copy]);
  return {
    copyCurrentLocation: copy,
    locationCopyNotice: notice?.identity === identity ? notice : null,
    dismissLocationCopyNotice: () => setNotice(null),
  };
}
