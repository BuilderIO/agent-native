import { useT } from "@agent-native/core/client/i18n";
import { Checkbox } from "@agent-native/toolkit/ui/checkbox";
import { IconCheck } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import {
  buildGetMeToZeroQuery,
  getMeToZeroCopy,
  GET_ME_TO_ZERO_DEFAULT_RANGE,
  GET_ME_TO_ZERO_RANGES,
  type GetMeToZeroRangeId,
} from "../../../shared/get-me-to-zero";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

/**
 * Get Me To Zero: move old inbox mail to Done. The copy, ranges and query are defined in this
 * dialog.
 */
export function GetMeToZeroDialog({
  open,
  firstTime = false,
  onClose,
  onConfirm,
}: {
  open: boolean;
  /** First-use variant: different header, lead and confirm label. */
  firstTime?: boolean;
  onClose: () => void;
  /** Receives the search query the cleanup should archive. */
  onConfirm: (query: string) => void;
}) {
  const t = useT();
  const copy = getMeToZeroCopy(firstTime);
  const [rangeId, setRangeId] = useState<GetMeToZeroRangeId>(
    GET_ME_TO_ZERO_DEFAULT_RANGE,
  );
  const [keepUnread, setKeepUnread] = useState(false);
  const [keepStarred, setKeepStarred] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const confirmedRef = useRef(false);
  useEffect(() => {
    confirmedRef.current = false;
    if (!open) {
      setRangeId(GET_ME_TO_ZERO_DEFAULT_RANGE);
      setKeepUnread(false);
      setKeepStarred(false);
      setShowMoreOptions(false);
    }
  }, [open]);
  const range =
    GET_ME_TO_ZERO_RANGES.find((item) => item.id === rangeId) ??
    GET_ME_TO_ZERO_RANGES[2]!;

  if (!open) return null;

  const confirm = () => {
    if (confirmedRef.current) return;
    confirmedRef.current = true;
    onConfirm(
      buildGetMeToZeroQuery({
        rangeId,
        keepUnread,
        keepStarred,
        now: new Date(),
      }),
    );
  };

  return (
    <Dialog open onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent
        aria-describedby={undefined}
        data-get-me-to-zero
        className="max-w-lg"
        onKeyDown={(event) => {
          if (
            event.defaultPrevented ||
            event.key !== "Enter" ||
            event.repeat ||
            event.nativeEvent.isComposing ||
            event.altKey ||
            event.shiftKey ||
            !(event.metaKey || event.ctrlKey)
          ) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          confirm();
        }}
      >
        <DialogTitle className="text-base font-semibold">
          {firstTime
            ? t("mail.getMeToZeroDialog.firstUseHeader", {
                defaultValue: copy.header,
              })
            : copy.header}
        </DialogTitle>
        <div className="grid gap-3 text-sm text-foreground">
          <p data-gmtz-lead>
            {t(
              firstTime
                ? "mail.getMeToZeroDialog.firstUseLead"
                : "mail.getMeToZeroDialog.lead",
              { defaultValue: copy.lead },
            )}
          </p>
          <p className="text-muted-foreground">
            {t("mail.getMeToZeroDialog.moveOldEmail")}
            <br />
            {t("mail.getMeToZeroDialog.findAgain")}
          </p>
          <p className="text-muted-foreground">
            {t("mail.getMeToZeroDialog.whatCountsAsOld")}
            <br />
            {t("mail.getMeToZeroDialog.sayGoodbye")}
          </p>
        </div>
        <div className="mt-2 border-t border-border/60 pt-3">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span>{t("mail.getMeToZeroDialog.cleanUpOlderThan")}</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  data-gmtz-range-trigger
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {range.chosenName ?? range.name}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {GET_ME_TO_ZERO_RANGES.map((item) => (
                  <DropdownMenuItem
                    data-gmtz-range={item.id}
                    key={item.id}
                    onSelect={() => setRangeId(item.id)}
                  >
                    {item.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {!showMoreOptions ? (
            <Button
              className="mt-1 px-0"
              data-gmtz-more-options
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => setShowMoreOptions(true)}
            >
              {t("mail.getMeToZeroDialog.moreOptions")}
            </Button>
          ) : (
            <>
              <p className="mt-3 text-sm text-muted-foreground">
                {t("mail.getMeToZeroDialog.moreOptionsHeading")}
              </p>
              <div className="mt-2 grid gap-2" data-gmtz-more-options-container>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={keepUnread}
                    data-gmtz-keep-unread
                    onCheckedChange={(checked: boolean | "indeterminate") =>
                      setKeepUnread(checked === true)
                    }
                  />
                  <span>{t("mail.getMeToZeroDialog.keepUnread")}</span>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={keepStarred}
                    data-gmtz-keep-starred
                    onCheckedChange={(checked: boolean | "indeterminate") =>
                      setKeepStarred(checked === true)
                    }
                  />
                  <span>{t("mail.getMeToZeroDialog.keepStarred")}</span>
                </label>
              </div>
            </>
          )}
        </div>
        <div className="mt-3 flex items-center justify-end gap-2">
          <Button
            data-gmtz-do-later
            type="button"
            variant="ghost"
            onClick={onClose}
          >
            {t("mail.getMeToZeroDialog.doThisLater")}
          </Button>
          <Button data-gmtz-confirm type="button" onClick={confirm}>
            {firstTime
              ? t("mail.getMeToZeroDialog.firstUseConfirm", {
                  defaultValue: copy.confirmLabel,
                })
              : copy.confirmLabel}
            <IconCheck aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
