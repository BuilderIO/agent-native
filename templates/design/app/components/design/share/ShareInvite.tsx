import { useT } from "@agent-native/core/client/i18n";
import type {
  ShareButtonAgent,
  ShareButtonController,
  ShareButtonGroup,
  ShareButtonOrgMember,
  ShareButtonRole,
  ShareButtonShare,
} from "@agent-native/core/client/sharing/useShareButtonController";
import {
  Autocomplete,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompletePopup,
  AutocompleteStatus,
} from "@agent-native/toolkit/ui/base-ui/autocomplete";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Checkbox } from "@agent-native/toolkit/ui/base-ui/checkbox";
import { Field, FieldLabel } from "@agent-native/toolkit/ui/base-ui/field";
import { InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import { TextArea } from "@agent-native/toolkit/ui/base-ui/text-area";
import { useRef } from "react";

import { RoleMenu } from "./SharePeople";

const USER_SHARE_PRINCIPAL = /^[^\s@]+@[^\s@]+$/;

type ShareSuggestion =
  | (ShareButtonOrgMember & { principalType: "user" })
  | (ShareButtonGroup & { principalType: "group" })
  | (ShareButtonAgent & { principalType: "agent" });

function suggestionKey(suggestion: ShareSuggestion): string {
  return suggestion.principalType === "group"
    ? `group:${suggestion.id}`
    : `${suggestion.principalType}:${suggestion.email.trim().toLowerCase()}`;
}

function sharedKey(share: ShareButtonShare): string {
  return share.principalType === "group"
    ? `group:${share.principalId}`
    : `${share.agent ? "agent" : "user"}:${share.principalId.trim().toLowerCase()}`;
}

function suggestionLabel(suggestion: ShareSuggestion): string {
  return suggestion.principalType === "group"
    ? suggestion.name
    : suggestion.name?.trim() || suggestion.email;
}

function groupSuggestions(
  suggestions: readonly ShareSuggestion[],
  shares: readonly ShareButtonShare[],
) {
  const shared = new Set(shares.map(sharedKey));
  const already: ShareSuggestion[] = [];
  const rest: ShareSuggestion[] = [];
  for (const suggestion of suggestions) {
    (shared.has(suggestionKey(suggestion)) ? already : rest).push(suggestion);
  }
  return [
    ...(already.length ? [{ value: "already" as const, items: already }] : []),
    ...(rest.length ? [{ value: "not" as const, items: rest }] : []),
  ];
}

export function ShareInvite({
  controller,
  allowedRoles,
}: {
  controller: ShareButtonController;
  allowedRoles?: readonly ShareButtonRole[] | undefined;
}) {
  const t = useT();
  const highlighted = useRef<ShareSuggestion | null>(null);
  const {
    inviteEmail,
    setInviteEmail,
    policy,
    canManage,
    role,
    setRole,
    notifyPeople,
    setNotifyPeople,
    shareMessage,
    setShareMessage,
    messageOpen,
    setMessageOpen,
    shareError,
    setShareError,
    suggestionsOpen,
    setSuggestionsOpen,
    memberSearch,
    memberSuggestions,
    groupSuggestions: groups,
    agentSuggestions,
    selectGroup,
    selectedGroup,
    selectedAgent,
    selectAgent,
    handleAdd,
    data,
  } = controller;
  if (!canManage) return null;

  const canAddTyped =
    selectedGroup !== null ||
    selectedAgent !== null ||
    USER_SHARE_PRINCIPAL.test(inviteEmail.trim());
  const suggestions: ShareSuggestion[] = [
    ...memberSuggestions.map((member) => ({
      ...member,
      principalType: "user" as const,
    })),
    ...(policy.supportsGroupShares
      ? groups.map((group) => ({ ...group, principalType: "group" as const }))
      : []),
    ...agentSuggestions.map((agent) => ({
      ...agent,
      principalType: "agent" as const,
    })),
  ];
  const items = groupSuggestions(suggestions, data?.shares ?? []);
  const orgHasAgents = (data?.agents?.length ?? 0) > 0;
  const placeholder = orgHasAgents
    ? t("agentChat.share.addPeopleOrAgents")
    : policy.requireOrgMemberForUserShares
      ? t("agentChat.share.addPeopleOrganization")
      : t("agentChat.share.addPeopleEmail");
  const listOpen =
    suggestionsOpen &&
    (suggestions.length > 0 ||
      memberSearch.isLoading ||
      Boolean(memberSearch.error) ||
      inviteEmail.trim().length > 0);

  const select = (suggestion: ShareSuggestion) => {
    if (suggestion.principalType === "group") selectGroup(suggestion);
    else if (suggestion.principalType === "agent") selectAgent(suggestion);
    else setInviteEmail(suggestion.email);
    setSuggestionsOpen(false);
    if (shareError) setShareError(null);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Autocomplete
            aria-label={placeholder}
            items={items}
            filter={null}
            open={listOpen}
            onOpenChange={setSuggestionsOpen}
            value={inviteEmail}
            itemToStringValue={(suggestion: ShareSuggestion) =>
              suggestionLabel(suggestion)
            }
            onItemHighlighted={(suggestion) => {
              highlighted.current =
                (suggestion as ShareSuggestion | undefined) ?? null;
            }}
            onValueChange={(next, details) => {
              if (details.reason === "item-press") return;
              setInviteEmail(next);
              if (shareError) setShareError(null);
            }}
          >
            <AutocompleteInput
              size="lg"
              placeholder={placeholder}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  highlighted.current === null &&
                  canAddTyped
                ) {
                  event.preventDefault();
                  handleAdd();
                }
              }}
            >
              <InputSlot side="right">
                <RoleMenu
                  value={role}
                  roles={allowedRoles}
                  onChange={setRole}
                />
              </InputSlot>
            </AutocompleteInput>
            <AutocompletePopup>
              {memberSearch.isLoading ? (
                <AutocompleteStatus>
                  {t("agentChat.share.searching")}
                </AutocompleteStatus>
              ) : null}
              {memberSearch.error ? (
                <AutocompleteStatus role="alert">
                  {t("agentChat.share.loadPeopleFailed")}
                </AutocompleteStatus>
              ) : null}
              {data?.agentsUnavailable ? (
                <AutocompleteStatus role="alert">
                  {t("agentChat.share.loadAgentsFailed")}
                </AutocompleteStatus>
              ) : null}
              <AutocompleteEmpty>
                {t("agentChat.share.noMatches")}
              </AutocompleteEmpty>
              <AutocompleteList>
                {(group: {
                  value: "already" | "not";
                  items: ShareSuggestion[];
                }) => (
                  <AutocompleteGroup key={group.value} items={group.items}>
                    <AutocompleteGroupLabel>
                      {group.value === "already"
                        ? t("agentChat.share.alreadyInvited")
                        : t("agentChat.share.notInvitedToPage")}
                    </AutocompleteGroupLabel>
                    <AutocompleteCollection>
                      {(suggestion: ShareSuggestion) => (
                        <AutocompleteItem
                          key={suggestionKey(suggestion)}
                          value={suggestion}
                          onClick={() => select(suggestion)}
                        >
                          <span className="min-w-0 flex-1 truncate">
                            {suggestionLabel(suggestion)}
                          </span>
                          <span className="type-caption truncate text-fg-muted">
                            {suggestion.principalType === "group"
                              ? t("agentChat.share.userGroup")
                              : suggestion.principalType === "agent"
                                ? t("agentChat.share.agentBadge")
                                : suggestion.email}
                          </span>
                        </AutocompleteItem>
                      )}
                    </AutocompleteCollection>
                  </AutocompleteGroup>
                )}
              </AutocompleteList>
              {memberSearch.hasMore ? (
                <Button
                  variant="ghost"
                  color="gray"
                  loading={memberSearch.isLoadingMore}
                  onClick={memberSearch.loadMore}
                >
                  {t("agentChat.share.loadMore")}
                </Button>
              ) : null}
            </AutocompletePopup>
          </Autocomplete>
        </div>
        <Button size="lg" onClick={() => handleAdd()} disabled={!canAddTyped}>
          {t("agentChat.share.invite")}
        </Button>
      </div>
      {shareError ? (
        <p role="alert" className="type-caption text-fg-danger">
          {shareError}
        </p>
      ) : null}
      {canAddTyped && !selectedAgent ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Field>
            <FieldLabel className="type-caption flex items-center gap-2 text-fg-muted">
              <Checkbox
                checked={notifyPeople}
                onCheckedChange={(checked) => setNotifyPeople(checked === true)}
              />
              {t("agentChat.share.notifyPeople")}
            </FieldLabel>
          </Field>
          {notifyPeople ? (
            <Button
              variant="ghost"
              color="gray"
              aria-expanded={messageOpen}
              onClick={() => setMessageOpen(!messageOpen)}
            >
              {messageOpen
                ? t("agentChat.share.hideMessage")
                : t("agentChat.share.addMessage")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {canAddTyped && !selectedAgent && notifyPeople && messageOpen ? (
        <TextArea
          aria-label={t("agentChat.share.message")}
          placeholder={t("agentChat.share.messagePlaceholder")}
          value={shareMessage}
          onChange={(event) => setShareMessage(event.target.value)}
          maxLength={500}
          rows={3}
        />
      ) : null}
    </div>
  );
}
