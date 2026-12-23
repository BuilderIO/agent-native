import type { DocumentPropertyType, DocumentPropertyValue } from "@shared/api";
import type {
  ContentFormAnswerEntry,
  ContentFormAnswerType,
  ContentFormProblem,
  ContentFormQuestion,
} from "@shared/content-forms";
import type { FormPageFillBlock } from "@shared/form-canvas";
import { formQuestionBlockRaw } from "@shared/form-question-block";

import type {
  FormCanvasColumn,
  FormCanvasFillQuestion,
} from "@/components/editor/form-canvas/form-canvas-context";

export type FormLinkAnswers = Record<string, DocumentPropertyValue>;

const PROPERTY_TYPES: Record<ContentFormAnswerType, DocumentPropertyType> = {
  text: "text",
  long_text: "blocks",
  number: "number",
  one_choice: "select",
  several_choices: "multi_select",
  date: "date",
  checkbox: "checkbox",
  email: "email",
  url: "url",
  phone: "phone",
  people: "person",
  place: "place",
};

export function formLinkColumns(
  questions: readonly ContentFormQuestion[],
): Map<string, FormCanvasColumn> {
  return new Map(
    questions.map((question) => [
      question.key,
      {
        id: question.key,
        name: question.wording,
        type: PROPERTY_TYPES[question.answerType],
        answerType: question.answerType,
        choices: (question.choices ?? []).map((choice) => ({
          id: choice.id,
          label: choice.label,
          color: "gray",
        })),
        primaryBody: false,
        status: "ready",
      },
    ]),
  );
}

export function formLinkQuestionsPage(
  questions: readonly ContentFormQuestion[],
): string {
  return questions
    .map((question, index) =>
      formQuestionBlockRaw(`form-link-question-${index}`, {
        propertyId: question.key,
        required: question.required,
        ...(question.help ? { help: question.help } : {}),
        ...(question.placeholder ? { placeholder: question.placeholder } : {}),
      }),
    )
    .join("\n\n");
}

export function formLinkQuestionsByBlock(
  questions: readonly ContentFormQuestion[],
  blocks: readonly FormPageFillBlock[],
): Map<string, FormCanvasFillQuestion> | null {
  const byBlock = new Map<string, FormCanvasFillQuestion>();
  for (const question of questions) {
    const block = blocks.find(
      (candidate) => candidate.propertyId === question.key,
    );
    if (!block) return null;
    byBlock.set(block.blockId, {
      key: question.key,
      required: question.required,
    });
  }
  return byBlock;
}

function isUnanswered(value: DocumentPropertyValue | undefined) {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export function formLinkAnswerEntries(
  questions: readonly ContentFormQuestion[],
  answers: Readonly<FormLinkAnswers>,
): ContentFormAnswerEntry[] {
  return questions.flatMap((question) => {
    const value = answers[question.key];
    return isUnanswered(value) ? [] : [{ question: question.key, value }];
  });
}

export function formLinkAnswersFromEntries(
  questions: readonly ContentFormQuestion[],
  entries: readonly ContentFormAnswerEntry[],
): FormLinkAnswers {
  const asked = new Set(questions.map((question) => question.key));
  const answers: FormLinkAnswers = {};
  for (const entry of entries) {
    if (asked.has(entry.question)) {
      answers[entry.question] = entry.value as DocumentPropertyValue;
    }
  }
  return answers;
}

export function formLinkProblemsByQuestion(
  problems: readonly ContentFormProblem[],
): Record<string, string> {
  const found: Record<string, string> = {};
  for (const problem of problems) found[problem.question] ??= problem.message;
  return found;
}
