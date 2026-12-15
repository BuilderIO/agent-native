import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { ChevronDownIcon } from "@radix-ui/react-icons";
import { IconFileStack } from "@tabler/icons-react";

import { prettyScreenName } from "@/lib/screen-names";
import { cn } from "@/lib/utils";

import type { EditorCore } from "../domains/use-editor-core";
import type { EditorFilesAndSaving } from "../domains/use-editor-files-and-saving";
import type { EditorModes } from "../domains/use-editor-modes";

export function renderPendingNodeRewriteButton({
  editorCore,
  editorFilesAndSaving,
  editorModes,
  compact,
}: {
  editorCore: EditorCore;
  editorFilesAndSaving: EditorFilesAndSaving;
  editorModes: EditorModes;
  compact: boolean;
}) {
  const { t } = editorCore;
  const { pendingNodeRewriteProposals } = editorFilesAndSaving;
  const { handleReviewNodeRewrite } = editorModes;

  const soleProposal =
    pendingNodeRewriteProposals.length === 1
      ? pendingNodeRewriteProposals[0]
      : undefined;

  const pendingNodeRewriteLabel = t("designEditor.nodeRewrite.pendingReview", {
    count: pendingNodeRewriteProposals.length,
  });

  const pendingNodeRewriteButtonContent = (
    <>
      {!compact ? <Badge dot color="accent" aria-hidden="true" /> : null}
      <IconFileStack />
      {compact ? (
        <Badge color="accent" className="tabular-nums">
          {pendingNodeRewriteProposals.length}
        </Badge>
      ) : (
        <span className="truncate">{pendingNodeRewriteLabel}</span>
      )}
    </>
  );
  const pendingNodeRewriteButtonClassName = cn(
    compact ? "min-w-10" : "max-w-44",
  );
  return pendingNodeRewriteProposals.length ===
    0 ? null : pendingNodeRewriteProposals.length === 1 ? (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className={pendingNodeRewriteButtonClassName}
            aria-label={pendingNodeRewriteLabel}
            onClick={() =>
              soleProposal && handleReviewNodeRewrite(soleProposal)
            }
            color="gray"
          />
        }
      >
        {pendingNodeRewriteButtonContent}
      </TooltipTrigger>
      {compact ? <TooltipPopup>{pendingNodeRewriteLabel}</TooltipPopup> : null}
    </Tooltip>
  ) : (
    <Menu>
      <Tooltip>
        <TooltipTrigger
          render={
            <MenuTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  className={pendingNodeRewriteButtonClassName}
                  aria-label={pendingNodeRewriteLabel}
                  color="gray"
                />
              }
            />
          }
        >
          {pendingNodeRewriteButtonContent}
          {!compact ? <ChevronDownIcon /> : null}
        </TooltipTrigger>
        {compact ? (
          <TooltipPopup>{pendingNodeRewriteLabel}</TooltipPopup>
        ) : null}
      </Tooltip>
      <MenuPopup size="sm" align="end">
        <MenuGroup>
          <MenuGroupLabel>
            {t("designEditor.nodeRewrite.pendingReviewMenu")}
          </MenuGroupLabel>
          {pendingNodeRewriteProposals.map((proposal) => (
            <MenuItem
              key={proposal.proposalId}
              onClick={() => handleReviewNodeRewrite(proposal)}
              trailing={proposal.variants.length}
            >
              <span className="min-w-0 flex-1 truncate">
                {prettyScreenName(proposal.filename)}
              </span>
            </MenuItem>
          ))}
        </MenuGroup>
      </MenuPopup>
    </Menu>
  );
}
