import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { DotsHorizontalIcon } from "@radix-ui/react-icons";
import { Fragment, useRef } from "react";

function MoreActionsTrigger({
  label,
  ariaLabel,
}: {
  label: string;
  ariaLabel: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <MenuTrigger
            render={
              <IconButton
                variant="ghost"
                color="gray"
                className="shrink-0"
                aria-label={ariaLabel}
              />
            }
          />
        }
      >
        <DotsHorizontalIcon aria-hidden="true" />
      </TooltipTrigger>
      <TooltipPopup data-review-popover="" side="bottom">
        {label}
      </TooltipPopup>
    </Tooltip>
  );
}

export interface ReviewThreadMenuProps {
  onSendToAgent?: (() => void) | undefined;
  onSuggestChanges?: (() => void) | undefined;
  onApplyAndResolve?: (() => void) | undefined;
  agentActionsDisabled?: boolean | undefined;
  onCopyLink?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
  moreActionsLabel: string;
  sendToAgentLabel: string;
  suggestChangesLabel: string;
  applyAndResolveLabel: string;
  copyLinkLabel: string;
  deleteLabel: string;
}

export function ReviewThreadMenu({
  onSendToAgent,
  onSuggestChanges,
  onApplyAndResolve,
  agentActionsDisabled = false,
  onCopyLink,
  onDelete,
  moreActionsLabel,
  sendToAgentLabel,
  suggestChangesLabel,
  applyAndResolveLabel,
  copyLinkLabel,
  deleteLabel,
}: ReviewThreadMenuProps) {
  const agentItem = (
    key: string,
    label: string,
    onSelect: (() => void) | undefined,
  ) =>
    onSelect ? (
      <MenuItem key={key} disabled={agentActionsDisabled} onClick={onSelect}>
        {label}
      </MenuItem>
    ) : null;
  const groups = [
    [
      agentItem("send", sendToAgentLabel, onSendToAgent),
      agentItem("suggest", suggestChangesLabel, onSuggestChanges),
    ],
    [agentItem("apply", applyAndResolveLabel, onApplyAndResolve)],
    [
      onCopyLink ? (
        <MenuItem key="copy" onClick={onCopyLink}>
          {copyLinkLabel}
        </MenuItem>
      ) : null,
    ],
    [
      onDelete ? (
        <MenuItem key="delete" color="danger" onClick={onDelete}>
          {deleteLabel}
        </MenuItem>
      ) : null,
    ],
  ]
    .map((items) => items.filter(Boolean))
    .filter((items) => items.length > 0);
  if (groups.length === 0) return null;
  return (
    <Menu>
      <MoreActionsTrigger
        label={moreActionsLabel}
        ariaLabel={moreActionsLabel}
      />
      <MenuPopup data-review-popover="" align="end">
        {groups.map((items, index) => (
          <Fragment key={index}>
            {index > 0 ? <MenuSeparator /> : null}
            {items}
          </Fragment>
        ))}
      </MenuPopup>
    </Menu>
  );
}

export interface ReviewCommentMenuProps {
  onEdit?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
  moreActionsLabel: string;
  ariaLabel: string;
  editLabel: string;
  deleteLabel: string;
}

export function ReviewCommentMenu({
  onEdit,
  onDelete,
  moreActionsLabel,
  ariaLabel,
  editLabel,
  deleteLabel,
}: ReviewCommentMenuProps) {
  const editChosenRef = useRef(false);
  const deleteChosenRef = useRef(false);
  if (!onEdit && !onDelete) return null;
  return (
    <Menu
      onOpenChangeComplete={(open) => {
        if (open || !deleteChosenRef.current) return;
        deleteChosenRef.current = false;
        onDelete?.();
      }}
    >
      <MoreActionsTrigger label={moreActionsLabel} ariaLabel={ariaLabel} />
      <MenuPopup
        data-review-popover=""
        align="end"
        finalFocus={() => {
          if (!editChosenRef.current) return true;
          editChosenRef.current = false;
          return false;
        }}
      >
        {onEdit ? (
          <MenuItem
            onClick={() => {
              editChosenRef.current = true;
              onEdit();
            }}
          >
            {editLabel}
          </MenuItem>
        ) : null}
        {onEdit && onDelete ? <MenuSeparator /> : null}
        {onDelete ? (
          <MenuItem
            color="danger"
            onClick={() => {
              deleteChosenRef.current = true;
            }}
          >
            {deleteLabel}
          </MenuItem>
        ) : null}
      </MenuPopup>
    </Menu>
  );
}
