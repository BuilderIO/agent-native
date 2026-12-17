import { useEffect, useMemo, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const answerLimit = 1000;

export type PublicBookingQuestion = {
  id: string;
  title: string;
  placeholder?: string | null;
  type: "text" | "textarea";
  required: boolean;
  enabled: boolean;
};

export type PublicBookingQuestionAnswer = {
  questionId: string;
  questionTitle: string;
  answer: string;
};

export type PublicBookingQuestionState = {
  answers: PublicBookingQuestionAnswer[];
  requiredAnswersValid: boolean;
};

type PublicBookingCustomQuestionsProps = {
  questions: readonly PublicBookingQuestion[];
  isRescheduling?: boolean;
  disabled?: boolean;
  onStateChange?: (state: PublicBookingQuestionState) => void;
};

export function getPublicBookingQuestionState(
  questions: readonly PublicBookingQuestion[],
  values: Record<string, string>,
  isRescheduling = false,
): PublicBookingQuestionState {
  const enabledQuestions = isRescheduling
    ? []
    : questions.filter((question) => question.enabled);

  return {
    answers: enabledQuestions.flatMap((question) => {
      const answer = values[question.id]?.slice(0, answerLimit).trim();
      return answer
        ? [
            {
              questionId: question.id,
              questionTitle: question.title,
              answer,
            },
          ]
        : [];
    }),
    requiredAnswersValid: enabledQuestions.every(
      (question) => !question.required || Boolean(values[question.id]?.trim()),
    ),
  };
}

function publicBookingQuestionStatesEqual(
  a: PublicBookingQuestionState,
  b: PublicBookingQuestionState,
): boolean {
  if (a.requiredAnswersValid !== b.requiredAnswersValid) return false;
  if (a.answers.length !== b.answers.length) return false;
  return a.answers.every((answer, index) => {
    const other = b.answers[index];
    return (
      other !== undefined &&
      answer.questionId === other.questionId &&
      answer.questionTitle === other.questionTitle &&
      answer.answer === other.answer
    );
  });
}

export function PublicBookingCustomQuestions({
  questions,
  isRescheduling = false,
  disabled = false,
  onStateChange,
}: PublicBookingCustomQuestionsProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const enabledQuestions = isRescheduling
    ? []
    : questions.filter((question) => question.enabled);
  const state = useMemo(
    () => getPublicBookingQuestionState(questions, values, isRescheduling),
    [isRescheduling, questions, values],
  );
  const emittedState = useRef<PublicBookingQuestionState | null>(null);

  useEffect(() => {
    if (
      emittedState.current &&
      publicBookingQuestionStatesEqual(emittedState.current, state)
    ) {
      return;
    }
    emittedState.current = state;
    onStateChange?.(state);
  }, [onStateChange, state]);

  useEffect(() => {
    if (isRescheduling) setValues({});
  }, [isRescheduling]);

  if (enabledQuestions.length === 0) return null;

  const updateValue = (questionId: string, value: string) => {
    setValues((current) => ({
      ...current,
      [questionId]: value.slice(0, answerLimit),
    }));
  };

  return (
    <div className="grid gap-4">
      {enabledQuestions.map((question) => (
        <label className="grid gap-2 text-sm" key={question.id}>
          <span>{question.title}</span>
          {question.type === "textarea" ? (
            <Textarea
              disabled={disabled}
              maxLength={answerLimit}
              onChange={(event) =>
                updateValue(question.id, event.currentTarget.value)
              }
              placeholder={question.placeholder ?? undefined}
              required={question.required}
              value={values[question.id] ?? ""}
            />
          ) : (
            <Input
              autoCapitalize="off"
              disabled={disabled}
              maxLength={answerLimit}
              onChange={(event) =>
                updateValue(question.id, event.currentTarget.value)
              }
              placeholder={question.placeholder ?? undefined}
              required={question.required}
              spellCheck={false}
              type="text"
              value={values[question.id] ?? ""}
            />
          )}
        </label>
      ))}
    </div>
  );
}
