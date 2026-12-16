import { useCallback, useEffect, useRef } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router";

export function useOverlayHistoryEntry(
  onClose: () => void,
  marker = "reminder",
) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const pathRef = useRef(location.pathname + location.search);
  pathRef.current = location.pathname + location.search;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const pushedRef = useRef(false);
  const previousKeyRef = useRef(location.key);

  useEffect(() => {
    const locationChanged = previousKeyRef.current !== location.key;
    previousKeyRef.current = location.key;
    if (locationChanged && navigationType === "POP" && pushedRef.current) {
      pushedRef.current = false;
      closeRef.current();
    }
  }, [location.key, navigationType]);

  const open = useCallback(() => {
    if (pushedRef.current) return;
    pushedRef.current = true;
    void navigate(pathRef.current, {
      replace: false,
      state: {
        ...(location.state && typeof location.state === "object"
          ? location.state
          : {}),
        mailBackStack: true,
        mailOverlayPushed: marker,
      },
    });
  }, [location.state, marker, navigate]);

  const close = useCallback(() => {
    const pushed = pushedRef.current;
    pushedRef.current = false;
    closeRef.current();
    if (pushed) void navigate(-1);
  }, [navigate]);

  return { open, close };
}
