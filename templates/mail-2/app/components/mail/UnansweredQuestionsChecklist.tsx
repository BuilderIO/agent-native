import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowBackUp,
  IconCheck,
  IconCircleDashed,
  IconCornerDownLeft,
  IconMapPin,
} from "@tabler/icons-react";

import type { QuestionCheckItem } from "../../lib/unanswered-questions";
import { Button } from "../ui/button";

import "./unanswered-questions.css";

export interface UnansweredQuestionsChecklistProps {
  items: readonly QuestionCheckItem[];
  activeQuestionId: string | null;
  canUndoInsert: boolean;
  onSelectQuestion: (item: QuestionCheckItem) => void;
  onInsertAnswer: (item: QuestionCheckItem) => void;
  onUndoInsert: () => void;
}

export function UnansweredQuestionsChecklist({
  items,
  activeQuestionId,
  canUndoInsert,
  onSelectQuestion,
  onInsertAnswer,
  onUndoInsert,
}: UnansweredQuestionsChecklistProps) {
  const t = useT();
  if (items.length === 0) return null;

  const answeredCount = items.filter((item) => item.answered).length;
  const remainingCount = items.length - answeredCount;
  const allAnswered = remainingCount === 0;

  return (
    <section
      aria-label={t("mail.unansweredQuestions.title")}
      className="mail-unanswered-questions"
      data-all-answered={allAnswered ? "true" : "false"}
      data-testid="unanswered-questions-checklist"
    >
      <div className="mail-unanswered-questions__header">
        <div className="mail-unanswered-questions__heading">
          <span className="mail-unanswered-questions__title">
            {t("mail.unansweredQuestions.title")}
          </span>
          <span
            className="mail-unanswered-questions__summary"
            data-status={allAnswered ? "complete" : "pending"}
            data-testid="unanswered-questions-summary"
          >
            {allAnswered
              ? t("mail.unansweredQuestions.allAnswered", {
                  total: items.length,
                })
              : t("mail.unansweredQuestions.remainingSummary", {
                  remaining: remainingCount,
                  answered: answeredCount,
                  total: items.length,
                })}
          </span>
        </div>
        <div className="mail-unanswered-questions__header-actions">
          <span className="mail-unanswered-questions__badge">
            {t("mail.unansweredQuestions.localMatchBadge")}
          </span>
          {canUndoInsert ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mail-unanswered-questions__undo"
              data-testid="unanswered-questions-undo"
              onClick={onUndoInsert}
            >
              <IconArrowBackUp aria-hidden="true" className="size-3.5" />
              <span>{t("mail.unansweredQuestions.undoInsert")}</span>
            </Button>
          ) : null}
        </div>
      </div>
      <ol className="mail-unanswered-questions__list">
        {items.map((item, index) => {
          const isActive = activeQuestionId === item.id;
          return (
            <li
              key={item.id}
              className="mail-unanswered-questions__row"
              data-active={isActive ? "true" : "false"}
              data-answered={item.answered ? "true" : "false"}
              data-testid={`unanswered-question-row-${index + 1}`}
            >
              <button
                type="button"
                className="mail-unanswered-questions__cite"
                data-testid={`unanswered-question-item-${index + 1}`}
                aria-pressed={isActive}
                onClick={() => onSelectQuestion(item)}
              >
                <span
                  aria-hidden="true"
                  className="mail-unanswered-questions__status-icon"
                  data-answered={item.answered ? "true" : "false"}
                >
                  {item.answered ? (
                    <IconCheck className="size-3.5" strokeWidth={2.2} />
                  ) : (
                    <IconCircleDashed className="size-3.5" strokeWidth={2} />
                  )}
                </span>
                <span className="mail-unanswered-questions__text-group">
                  <span className="mail-unanswered-questions__question">
                    {item.questionText}
                  </span>
                  <span className="mail-unanswered-questions__meta">
                    <span className="mail-unanswered-questions__sender">
                      <IconMapPin
                        aria-hidden="true"
                        className="mail-unanswered-questions__pin"
                      />
                      {item.senderName}
                    </span>
                    <span aria-hidden="true">·</span>
                    {item.answered && item.matchedDraftExcerpt ? (
                      <span className="mail-unanswered-questions__match">
                        {t("mail.unansweredQuestions.answeredInDraft", {
                          excerpt: item.matchedDraftExcerpt,
                        })}
                      </span>
                    ) : (
                      <span className="mail-unanswered-questions__missing">
                        {t("mail.unansweredQuestions.notAnsweredYet")}
                      </span>
                    )}
                  </span>
                </span>
              </button>
              {!item.answered ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mail-unanswered-questions__insert"
                  data-testid={`unanswered-question-insert-${index + 1}`}
                  onClick={() => onInsertAnswer(item)}
                >
                  <IconCornerDownLeft aria-hidden="true" className="size-3.5" />
                  <span>{t("mail.unansweredQuestions.insertStub")}</span>
                </Button>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
