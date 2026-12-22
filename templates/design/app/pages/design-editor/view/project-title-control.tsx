import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";

import type { EditorCore } from "../domains/use-editor-core";
import type { EditorFilesAndSaving } from "../domains/use-editor-files-and-saving";
import type { EditorGenerationAndAccess } from "../domains/use-editor-generation-and-access";
import type { DesignData } from "../types";

interface ProjectTitleControlProps {
  editorCore: EditorCore;
  editorGenerationAndAccess: EditorGenerationAndAccess;
  editorFilesAndSaving: EditorFilesAndSaving;
  design: DesignData;
}

function ProjectTitleControl({
  editorCore,
  editorGenerationAndAccess,
  editorFilesAndSaving,
  design,
}: ProjectTitleControlProps) {
  const { t } = editorCore;
  const { canEditDesign } = editorGenerationAndAccess;
  const {
    titleEditing,
    titleDraft,
    setTitleDraft,
    commitTitleEdit,
    handleTitleInputKeyDown,
    setTitleEditing,
  } = editorFilesAndSaving;

  if (titleEditing && canEditDesign) {
    return (
      <span className="flex min-w-0 flex-1 font-semibold">
        <Input
          autoFocus
          value={titleDraft}
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={commitTitleEdit}
          onKeyDown={handleTitleInputKeyDown}
          aria-label={t("designEditor.fileMenu.rename")}
          className="min-w-0 flex-1"
        />
      </span>
    );
  }

  if (!canEditDesign) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              tabIndex={0}
              className="type-label block truncate font-semibold"
            />
          }
        >
          {design.title}
        </TooltipTrigger>
        <TooltipPopup className="max-w-sm break-words">
          <span>{design.title}</span>
        </TooltipPopup>
      </Tooltip>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            color="gray"
            highContrast
            className="min-w-0 max-w-full"
            onClick={() => {
              setTitleDraft(design.title);
              setTitleEditing(true);
            }}
          />
        }
      >
        <span className="truncate font-semibold">{design.title}</span>
      </TooltipTrigger>
      <TooltipPopup>{t("designEditor.fileMenu.rename")}</TooltipPopup>
    </Tooltip>
  );
}

export function renderProjectTitleControl(props: ProjectTitleControlProps) {
  return <ProjectTitleControl {...props} />;
}
