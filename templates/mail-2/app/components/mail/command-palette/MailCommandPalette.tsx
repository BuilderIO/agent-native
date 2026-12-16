import { useEffect, useRef, useState } from "react";

import { registerKeyHandler } from "../../../lib/key-dispatcher";
import { isCommandPaletteShortcut } from "../command-palette-state";
import type { MailCommandEligibilityContext } from "./command-registry";
import { MailSharedCommandMenu } from "./MailSharedCommandMenu";

export function MailCommandPalette({
  context,
  actions,
  placeholder,
}: {
  context: Partial<MailCommandEligibilityContext>;
  actions: Readonly<Record<string, () => void>>;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      return;
    }
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;
    const opener = openerRef.current;
    openerRef.current = null;
    const timer = window.setTimeout(() => {
      const active = document.activeElement;
      if (opener?.isConnected && (!active || active === document.body)) {
        opener.focus({ preventScroll: true });
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        !isCommandPaletteShortcut(
          event.key,
          event.metaKey,
          event.ctrlKey,
          event.shiftKey,
          event.altKey,
        )
      )
        return;
      event.preventDefault();
      setOpen((current) => {
        if (!current && document.activeElement instanceof HTMLElement) {
          openerRef.current = document.activeElement;
        }
        return !current;
      });
    };
    return registerKeyHandler(onKeyDown, { editable: true });
  }, []);
  return (
    <MailSharedCommandMenu
      open={open}
      onOpenChange={setOpen}
      context={context}
      actions={actions}
      placeholder={placeholder}
    />
  );
}
