import { useT } from "@agent-native/core/client/i18n";
import type {
  ShareButtonController,
  ShareButtonRole,
  ShareButtonVisibility,
} from "@agent-native/core/client/sharing/useShareButtonController";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
} from "@agent-native/toolkit/ui/base-ui/item";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  ChevronDownIcon,
  GlobeIcon,
  LockClosedIcon,
} from "@radix-ui/react-icons";
import { useRef, type ReactNode } from "react";

import {
  LINK_ROLES,
  VISIBILITIES,
  roleLabel,
  visibilityLabel,
} from "./share-helpers";
import { RoleMenu, ShareAvatar } from "./SharePeople";

function VisibilityConfirmDialog({
  transition,
  returnFocusRef,
}: {
  transition: ShareButtonController["visibilityTransition"];
  returnFocusRef: React.RefObject<HTMLElement | null>;
}) {
  const t = useT();
  const { pending, organizationName, submitting, error } = transition;
  const named = organizationName !== null;
  const toPublic = pending?.to === "public";
  const values = { organization: organizationName ?? "" };
  const title = toPublic
    ? t("agentChat.share.confirmPublicTitle")
    : named
      ? t("agentChat.share.confirmOrganizationTitleNamed", values)
      : t("agentChat.share.confirmOrganizationTitle");
  const description = toPublic
    ? t("agentChat.share.confirmPublicDescription")
    : named
      ? t("agentChat.share.confirmOrganizationDescriptionNamed", values)
      : t("agentChat.share.confirmOrganizationDescription");
  const action = submitting
    ? t("agentChat.share.confirmOrganizationSharing")
    : error
      ? t("agentChat.common.retry")
      : toPublic
        ? t("agentChat.share.confirmPublicAction")
        : t("agentChat.share.confirmOrganizationAction");
  return (
    <AlertDialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) transition.cancel();
      }}
    >
      <AlertDialogPopup
        finalFocus={() => {
          const target = returnFocusRef.current;
          return target?.isConnected ? target : true;
        }}
      >
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
        {error ? (
          <p role="alert" className="type-caption text-fg-danger">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={submitting}>
            {t("agentChat.common.cancel")}
          </AlertDialogCancel>
          <Button
            loading={submitting}
            onClick={() => {
              void transition.confirm();
            }}
          >
            {action}
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}

export function ShareGeneralAccess({
  controller,
  allowedRoles,
  children,
}: {
  controller: ShareButtonController;
  allowedRoles?: readonly ShareButtonRole[] | undefined;
  children?: ReactNode;
}) {
  const t = useT();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const transition = controller.visibilityTransition;
  const organizationName = transition.organizationName;
  const offered = VISIBILITIES.filter(
    (visibility) =>
      visibility === controller.visibility ||
      visibility !== "public" ||
      controller.policy.allowPublic,
  );
  const roles = (allowedRoles ?? ["viewer", "commenter", "editor"]).filter(
    (role) =>
      controller.visibility === "public"
        ? LINK_ROLES.includes(role)
        : role !== "admin",
  );
  return (
    <Item size="sm">
      <ShareAvatar
        label={visibilityLabel(controller.visibility, t, organizationName)}
        icon={
          controller.visibility === "private" ? (
            <LockClosedIcon aria-hidden="true" />
          ) : (
            <GlobeIcon aria-hidden="true" />
          )
        }
      />
      <ItemContent>
        <Menu>
          <MenuTrigger
            render={
              <Button
                ref={triggerRef}
                variant="ghost"
                color="gray"
                className="min-w-0"
                disabled={!controller.canManage || transition.submitting}
                aria-label={t("agentChat.share.generalAccess")}
              />
            }
          >
            <span className="truncate">
              {visibilityLabel(controller.visibility, t, organizationName)}
            </span>
            <ChevronDownIcon aria-hidden="true" />
          </MenuTrigger>
          <MenuPopup align="start">
            <MenuRadioGroup
              value={controller.visibility}
              onValueChange={(visibility) =>
                controller.handleVisibility(visibility as ShareButtonVisibility)
              }
            >
              {offered.map((visibility) => (
                <MenuRadioItem
                  key={visibility}
                  value={visibility}
                  indicator="check"
                >
                  {visibilityLabel(visibility, t, organizationName)}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuPopup>
        </Menu>
      </ItemContent>
      <ItemActions>
        {controller.canSetGeneralAccessRole ? (
          <RoleMenu
            value={controller.generalAccessRole}
            roles={roles}
            disabled={transition.submitting}
            onChange={controller.handleGeneralAccessRole}
          />
        ) : controller.visibility !== "private" ? (
          <span className="type-caption px-2 text-fg-muted">
            {roleLabel(controller.generalAccessRole, t)}
          </span>
        ) : null}
        {children}
      </ItemActions>
      <VisibilityConfirmDialog
        transition={transition}
        returnFocusRef={triggerRef}
      />
    </Item>
  );
}
