import {
  FORM_QUESTION_KINDS,
  formQuestionTagPropertyId,
  type FormQuestionKind,
} from "@shared/form-canvas";
import {
  FORM_QUESTION_BLOCK_TYPE,
  formQuestionBlockRaw,
} from "@shared/form-question-block";

import { createContentBlockId } from "../extensions/registryBlocks";
import type {
  FormCanvasColumn,
  PreparedFormQuestion,
} from "./form-canvas-context";
import { formQuestionFocusRequests } from "./form-canvas-context";

export interface FormSlashEditor {
  chain: () => {
    focus: () => {
      insertContent: (content: {
        type: string;
        attrs: Record<string, unknown>;
      }) => { run: () => boolean };
    };
  };
}

export interface FormSlashItem {
  title: string;
  description: string;
  searchText: string;
  group: "questions" | "columns";
  action: (editor: FormSlashEditor) => void;
}

interface DocLike {
  descendants: (
    visit: (node: {
      type: { name: string };
      attrs: Record<string, unknown>;
    }) => boolean | void,
  ) => void;
}

export function formPageAskedPropertyIds(
  doc: DocLike,
  exceptBlockId?: string,
): Set<string> {
  const asked = new Set<string>();
  doc.descendants((node) => {
    if (
      node.type.name === "registryBlock" &&
      node.attrs.blockType === FORM_QUESTION_BLOCK_TYPE &&
      (exceptBlockId === undefined || node.attrs.blockId !== exceptBlockId) &&
      typeof node.attrs.__raw === "string"
    ) {
      const propertyId = formQuestionTagPropertyId(node.attrs.__raw);
      if (propertyId) asked.add(propertyId);
    }
    return true;
  });
  return asked;
}

/** The first question block asking for each column, which is the one a form asks. */
export function formPageFirstQuestionBlocks(doc: DocLike): Map<string, string> {
  const first = new Map<string, string>();
  doc.descendants((node) => {
    if (
      node.type.name === "registryBlock" &&
      node.attrs.blockType === FORM_QUESTION_BLOCK_TYPE &&
      typeof node.attrs.__raw === "string" &&
      typeof node.attrs.blockId === "string"
    ) {
      const propertyId = formQuestionTagPropertyId(node.attrs.__raw);
      if (propertyId && !first.has(propertyId)) {
        first.set(propertyId, node.attrs.blockId);
      }
    }
    return true;
  });
  return first;
}

export function insertFormQuestion(
  editor: FormSlashEditor,
  propertyId: string,
) {
  const blockId = createContentBlockId(FORM_QUESTION_BLOCK_TYPE);
  formQuestionFocusRequests.add(propertyId);
  const inserted = editor
    .chain()
    .focus()
    .insertContent({
      type: "registryBlock",
      attrs: {
        blockType: FORM_QUESTION_BLOCK_TYPE,
        blockId,
        title: null,
        summary: null,
        __raw: formQuestionBlockRaw(blockId, { propertyId, required: false }),
      },
    })
    .run();
  if (!inserted) formQuestionFocusRequests.delete(propertyId);
  return inserted;
}

export function buildFormSlashItems(input: {
  columns: ReadonlyMap<string, FormCanvasColumn>;
  asked: ReadonlySet<string>;
  kindLabel: (kind: string) => string;
  questionLabel: string;
  searchWords: string;
  prepareQuestion: (kind: FormQuestionKind) => PreparedFormQuestion;
}): FormSlashItem[] {
  const questions = FORM_QUESTION_KINDS.map(
    (kind): FormSlashItem => ({
      title: input.kindLabel(kind),
      description: input.questionLabel,
      searchText: `${input.searchWords} ${kind.replace("_", " ")}`,
      group: "questions",
      action: (editor) => {
        const question = input.prepareQuestion(kind);
        if (insertFormQuestion(editor, question.propertyId)) question.commit();
        else question.cancel();
      },
    }),
  );
  const columns = [...input.columns.values()]
    .filter(
      (column) =>
        column.status === "ready" &&
        column.answerType !== null &&
        !column.primaryBody &&
        !input.asked.has(column.id),
    )
    .map(
      (column): FormSlashItem => ({
        title: column.name,
        description: input.kindLabel(column.type),
        searchText: `${input.searchWords} ${column.name}`,
        group: "columns",
        action: (editor) => {
          insertFormQuestion(editor, column.id);
        },
      }),
    );
  return [...questions, ...columns];
}
