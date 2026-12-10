import { ButtonLink, Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";

import type { EditorCore } from "../domains/use-editor-core";
import type { EditorFilesAndSaving } from "../domains/use-editor-files-and-saving";
import { buildSignInHrefForDesignIntent } from "../editor-helpers";

export function renderSignedOutPersistenceActions({
  editorCore,
  editorFilesAndSaving,
  signInToShareHref,
}: {
  editorCore: EditorCore;
  editorFilesAndSaving: EditorFilesAndSaving;
  signInToShareHref: string;
}) {
  const { t } = editorCore;
  const { hasLocalhostScreens } = editorFilesAndSaving;

  const signInToSaveHref = buildSignInHrefForDesignIntent("save");

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <ButtonLink
              href={signInToSaveHref}
              variant="soft"
              size="sm"
              className="min-w-0 shrink"
              aria-label={t("designEditor.signUpToSave")}
            />
          }
        >
          <span className="truncate">{t("designEditor.signUpToSave")}</span>
        </TooltipTrigger>
        <TooltipPopup>{t("designEditor.signUpToSave")}</TooltipPopup>
      </Tooltip>
      {hasLocalhostScreens ? (
        <Popover>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="solid"
                size="sm"
                aria-label={t("designEditor.share")}
              />
            }
          >
            {t("designEditor.share")}
          </PopoverTrigger>
          <PopoverPopup align="end">
            <ButtonLink href={signInToShareHref} variant="ghost" size="sm">
              {t("designEditor.signUpToShareLiveCanvas")}
            </ButtonLink>
          </PopoverPopup>
        </Popover>
      ) : (
        <Tooltip>
          <TooltipTrigger
            render={
              <ButtonLink
                href={signInToShareHref}
                variant="solid"
                size="sm"
                aria-label={t("designEditor.share")}
              />
            }
          >
            <span>{t("designEditor.share")}</span>
          </TooltipTrigger>
          <TooltipPopup>{t("designEditor.signUpToShare")}</TooltipPopup>
        </Tooltip>
      )}
    </>
  );
}
