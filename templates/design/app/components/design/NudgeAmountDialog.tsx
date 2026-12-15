import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Dialog,
  DialogClose,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@agent-native/toolkit/ui/base-ui/field";
import { InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import { NumberField } from "@agent-native/toolkit/ui/base-ui/number-field";
import { useRef } from "react";

import {
  MAX_NUDGE_AMOUNT,
  MIN_NUDGE_AMOUNT,
  normalizeNudgeAmount,
} from "@/pages/design-editor/editor-preferences";
import {
  DEFAULT_NUDGE_AMOUNTS,
  type NudgeAmounts,
} from "@/pages/design-editor/nudge-intent";

interface NudgeAmountDialogProps {
  open: boolean;
  onClose: () => void;
  nudgeAmounts?: NudgeAmounts;
  onNudgeAmountsChange: (next: NudgeAmounts) => void;
}

export function NudgeAmountDialog({
  open,
  onClose,
  nudgeAmounts = DEFAULT_NUDGE_AMOUNTS,
  onNudgeAmountsChange,
}: NudgeAmountDialogProps) {
  const t = useT();
  const smallRef = useRef<HTMLInputElement>(null);

  const field = (key: keyof NudgeAmounts) => (
    <Field>
      <FieldLabel htmlFor={`nudge-amount-${key}`}>
        {t(`designEditor.keyboardShortcuts.nudgeAmount.${key}`)}
      </FieldLabel>
      <NumberField
        id={`nudge-amount-${key}`}
        data-nudge-amount={key}
        inputRef={key === "small" ? smallRef : undefined}
        aria-describedby={`nudge-amount-${key}-description`}
        min={MIN_NUDGE_AMOUNT}
        max={MAX_NUDGE_AMOUNT}
        step={1}
        value={nudgeAmounts[key]}
        onValueChange={(value) => {
          if (value === null) return;
          onNudgeAmountsChange({
            ...nudgeAmounts,
            [key]: normalizeNudgeAmount(value, nudgeAmounts[key]),
          });
        }}
      >
        <InputSlot side="right">
          {t("designEditor.keyboardShortcuts.nudgeAmount.unit")}
        </InputSlot>
      </NumberField>
      <FieldDescription id={`nudge-amount-${key}-description`}>
        {t(`designEditor.keyboardShortcuts.nudgeAmount.${key}Description`)}
      </FieldDescription>
    </Field>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogPopup
        // Shares the shortcuts dialog's marker so editor hotkeys (arrows,
        // digits, tool letters) stay inert while typing in the number fields.
        data-keyboard-shortcuts-dialog=""
        data-nudge-amount-dialog
        className="max-w-[22.5rem]"
        closeLabel={t("designEditor.keyboardShortcuts.nudgeAmount.close")}
        aria-describedby={undefined}
        initialFocus={() => {
          smallRef.current?.select();
          return smallRef.current;
        }}
        // The editor restores focus itself (handleCloseNudgeAmount).
        finalFocus={false}
      >
        <DialogHeader>
          <DialogTitle>
            {t("designEditor.keyboardShortcuts.nudgeAmount.title")}
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          {field("small")}
          {field("big")}
        </div>
        <DialogFooter>
          <DialogClose render={<Button type="button" />}>
            {t("designEditor.keyboardShortcuts.nudgeAmount.done")}
          </DialogClose>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
