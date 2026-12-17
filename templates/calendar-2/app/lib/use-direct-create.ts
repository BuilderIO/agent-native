import { useEffect, useRef, type RefObject } from "react";

const CREATE_PATH = "/event/create";

export function useDirectCreate({
  pathname,
  omit,
  hasDraft = false,
  ready,
  open,
  close,
}: {
  pathname: string;
  omit: boolean;
  hasDraft?: boolean;
  ready: boolean;
  open: RefObject<() => void>;
  /** Runs when the route leaves the create page, so a draft never outlives its address. */
  close?: RefObject<() => void>;
}) {
  const started = useRef(false);
  const previousPathname = useRef(pathname);
  useEffect(() => {
    const leftCreate =
      previousPathname.current === CREATE_PATH && pathname !== CREATE_PATH;
    previousPathname.current = pathname;
    if (pathname !== CREATE_PATH) {
      started.current = false;
      if (leftCreate) close?.current();
      return;
    }
    if (hasDraft) {
      started.current = true;
      return;
    }
    if (started.current || !ready || omit) return;
    started.current = true;
    open.current();
  }, [pathname, omit, hasDraft, ready, open, close]);
}
