import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import type { MailSignOutControl } from "./mail-signout";

export type { MailSignOutControl } from "./mail-signout";

type MailSignOutTranslator = (
  key: string,
  options?: Record<string, unknown>,
) => string;

export function MailSignOutDialog({
  t,
  control,
}: {
  t: MailSignOutTranslator;
  control: MailSignOutControl;
}) {
  const label = t("mail.settingsCopy.signOut" /* i18n-key-ignore */, {
    defaultValue: "Sign Out",
  });
  return (
    <Dialog
      open={control.confirmOpen}
      onOpenChange={(next) => {
        if (!next && !control.busy) control.cancel();
      }}
    >
      <DialogContent className="z-[3003]" overlayClassName="z-[3002]">
        <DialogTitle>{label}</DialogTitle>
        <p className="text-sm text-muted-foreground">
          {control.confirmMessage}
        </p>
        {control.notice ? (
          <p className="text-sm text-destructive" role="status">
            {control.notice}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button
            disabled={control.busy}
            onClick={control.cancel}
            type="button"
            variant="ghost"
          >
            {t("common.cancel", { defaultValue: "Cancel" })}
          </Button>
          <Button
            disabled={control.busy}
            onClick={control.confirm}
            type="button"
          >
            {label}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function MailSignOutRow({
  t,
  control,
}: {
  t: MailSignOutTranslator;
  control: MailSignOutControl;
}) {
  const label = t("mail.settingsCopy.signOut" /* i18n-key-ignore */, {
    defaultValue: "Sign Out",
  });
  return (
    <>
      <button
        className="flex w-full items-center pb-2 text-left text-xs leading-4 text-muted-foreground hover:text-foreground disabled:opacity-60"
        disabled={control.busy}
        onClick={control.request}
        type="button"
      >
        {label}
      </button>
      {control.notice && !control.confirmOpen ? (
        <p
          className="pb-2 text-[11px] leading-4 text-destructive"
          role="status"
        >
          {control.notice}
        </p>
      ) : null}
    </>
  );
}
