import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";

import type { HubspotEmailConversion } from "../domains/use-hubspot-html-export";

export function HubspotEmailConversionDialog({
  conversion,
  onClose,
  onConvert,
  t,
}: {
  conversion: HubspotEmailConversion | null;
  onClose: () => void;
  onConvert: () => void;
  t: (key: string, options?: Record<string, unknown>) => string;
}) {
  return (
    <Dialog
      open={conversion !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>{t("designEditor.hubspotConversion.title")}</DialogTitle>
          <DialogDescription>
            {t("designEditor.hubspotConversion.description", {
              name: conversion?.title ?? "",
            })}
          </DialogDescription>
        </DialogHeader>
        <p className="type-body max-h-48 overflow-y-auto whitespace-pre-wrap break-words text-fg-muted">
          {conversion?.reason}
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} color="gray">
            {t("designEditor.hubspotConversion.cancel")}
          </Button>
          <Button onClick={onConvert}>
            {t("designEditor.hubspotConversion.convert")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
