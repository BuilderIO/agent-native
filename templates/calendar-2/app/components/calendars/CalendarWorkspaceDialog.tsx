import { useT } from "@agent-native/core/client/i18n";
import { IconBriefcase } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { useFormDialog } from "@/components/house/dialogs";
import { Button } from "@/components/house/forms";

import "./CalendarWorkspaceDialog.css";

export function CalendarWorkspaceDialog({
  open,
  onOpenChange,
  onConnect,
  returnFocusElement,
  connectConfigured,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConnect: (onPopupBlocked: () => void) => void;
  returnFocusElement: HTMLElement | null;
  connectConfigured?: boolean | undefined;
}) {
  const {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
  } = useFormDialog();
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  useEffect(() => {
    if (!open) setError(null);
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="calendar-workspace-dialog"
        onCloseAutoFocus={(event) => {
          if (returnFocusElement?.isConnected) {
            event.preventDefault();
            returnFocusElement.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {t(/* i18n-key-ignore */ "calendarStudio.workspaceDialog.title", {
              defaultValue: "Add Workspace",
            })}
          </DialogTitle>
          <DialogDescription>
            {t(/* i18n-key-ignore */ "calendarStudio.workspaceDialog.description", {
              defaultValue: "Connect your workspace to Calendar.",
            })}
          </DialogDescription>
        </DialogHeader>
        <Button
          className="calendar-workspace-connect"
          variant="secondary"
          onClick={() => {
            setError(null);
            if (connectConfigured === false) {
              setError(
                t(/* i18n-key-ignore */ "calendarStudio.workspaceDialog.notConfigured", {
                  defaultValue:
                    "Workspace sign-in isn't configured. Ask a workspace admin to add workspace credentials before connecting.",
                }),
              );
              return;
            }
            try {
              onConnect(() => {
                if (!mountedRef.current || !openRef.current) return;
                setError(
                  t(/* i18n-key-ignore */ "calendarStudio.workspaceDialog.popupBlocked", {
                    defaultValue:
                      "Allow popups for this site, then choose Connect workspace again.",
                  }),
                );
              });
            } catch (cause) {
              setError(
                cause instanceof Error
                  ? cause.message
                  : t(/* i18n-key-ignore */ "calendarStudio.workspaceDialog.connectionError", {
                      defaultValue:
                        "The workspace connection could not start. Try Connect workspace again.",
                    }),
              );
            }
          }}
        >
          <IconBriefcase size={16} aria-hidden="true" />
          {t(/* i18n-key-ignore */ "calendarStudio.workspaceDialog.connect", {
            defaultValue: "Connect workspace",
          })}
        </Button>
        {error ? <p role="alert">{error}</p> : null}
      </DialogContent>
    </Dialog>
  );
}
