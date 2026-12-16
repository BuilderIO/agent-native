import { useT } from "@agent-native/core/client/i18n";
import {
  registerActionChatRenderer,
  type ToolRendererProps,
} from "@agent-native/toolkit/app/chat/chat/tool-render-registry";
import { createContext, useContext, type ReactNode } from "react";

import {
  MAIL_DRAFT_SUGGESTION_RENDERER,
  isMailDraftSuggestionInsertable,
  normalizeMailDraftSuggestion,
  type MailDraftSuggestion,
} from "../../../shared/mail-draft-suggestion.js";
import { Button } from "../ui/button";

interface MailDraftSuggestionContextValue {
  selectedThreadId: string | null;
  onInsertDraft: (draft: MailDraftSuggestion) => void;
}

const MailDraftSuggestionContext =
  createContext<MailDraftSuggestionContextValue | null>(null);

export function MailDraftSuggestionProvider({
  selectedThreadId,
  onInsertDraft,
  children,
}: MailDraftSuggestionContextValue & { children: ReactNode }) {
  return (
    <MailDraftSuggestionContext.Provider
      value={{ selectedThreadId, onInsertDraft }}
    >
      {children}
    </MailDraftSuggestionContext.Provider>
  );
}

function MailDraftSuggestionCard({ context }: ToolRendererProps) {
  const t = useT();
  const scope = useContext(MailDraftSuggestionContext);
  const suggestion = normalizeMailDraftSuggestion(context.resultJson);
  if (!suggestion) return null;

  const canInsert = isMailDraftSuggestionInsertable(
    suggestion,
    scope?.selectedThreadId,
  );

  return (
    <div className="space-y-3" data-mail-draft-suggestion>
      {suggestion.subject ? (
        <p className="text-xs text-muted-foreground">
          {t("mail.compose.subject")}: {suggestion.subject}
        </p>
      ) : null}
      <p
        className="whitespace-pre-wrap text-sm text-foreground"
        data-mail-draft-suggestion-body
      >
        {suggestion.bodyText}
      </p>
      {scope ? (
        <Button
          variant="outline"
          size="sm"
          type="button"
          disabled={!canInsert}
          onClick={() => scope.onInsertDraft(suggestion)}
        >
          {t("mail.compose.insertDraft")}
        </Button>
      ) : null}
    </div>
  );
}

registerActionChatRenderer({
  id: MAIL_DRAFT_SUGGESTION_RENDERER,
  renderer: MAIL_DRAFT_SUGGESTION_RENDERER,
  Component: MailDraftSuggestionCard,
});

export type { MailDraftSuggestion };
