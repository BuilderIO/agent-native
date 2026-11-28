import {
  FORM_QUESTION_BLOCK_TYPE,
  formQuestionBlockRaw,
  type FormQuestionData,
} from "./form-question-block";
import { nfmToDoc, type PMNode } from "./nfm";
import type { DocumentPropertyType } from "./properties";

export const FORM_QUESTION_KINDS = [
  "text",
  "select",
  "multi_select",
  "email",
  "number",
  "date",
  "checkbox",
  "url",
  "phone",
] as const satisfies readonly DocumentPropertyType[];
export type FormQuestionKind = (typeof FORM_QUESTION_KINDS)[number];

export const FORM_QUESTION_WORDING_MAX_LENGTH = 500;
export const FORM_QUESTION_CHOICES_MAX = 100;
export const NEW_FORM_QUESTION_COLUMN_ID = /^[A-Za-z0-9_-]{12,64}$/;

export function isFormQuestionKind(type: string): type is FormQuestionKind {
  return (FORM_QUESTION_KINDS as readonly string[]).includes(type);
}

export function isChoiceFormQuestionKind(type: string): boolean {
  return type === "select" || type === "multi_select" || type === "status";
}

const PROPERTY_ID = /\spropertyId=(?:"([^"\n]*)"|\{"([^"\n]*)"\})/;

export interface FormPageQuestionBlock {
  blockId: string;
  propertyId: string;
  raw: string;
}

export function formQuestionTagPropertyId(raw: string): string | null {
  const match = PROPERTY_ID.exec(raw);
  if (!match) return null;
  const [, quoted, braced] = match;
  return quoted || braced || null;
}

function collectQuestionBlocks(node: PMNode, found: FormPageQuestionBlock[]) {
  if (
    node.type === "registryBlock" &&
    node.attrs?.blockType === FORM_QUESTION_BLOCK_TYPE
  ) {
    const raw: unknown = node.attrs.__raw;
    const blockId: unknown = node.attrs.blockId;
    const propertyId =
      typeof raw === "string" ? formQuestionTagPropertyId(raw) : null;
    if (typeof raw === "string" && typeof blockId === "string" && propertyId) {
      found.push({ blockId, propertyId, raw });
    }
  }
  for (const child of node.content ?? []) collectQuestionBlocks(child, found);
}

export function formPageQuestionBlocks(
  content: string,
): FormPageQuestionBlock[] {
  const found: FormPageQuestionBlock[] = [];
  collectQuestionBlocks(nfmToDoc(content), found);
  return found;
}

export function formPageSeedContent(
  questions: ReadonlyArray<Pick<FormQuestionData, "propertyId" | "required">>,
  mintBlockId: (index: number) => string,
): string {
  return [
    "<empty-block/>",
    ...questions.map((question, index) =>
      formQuestionBlockRaw(mintBlockId(index), {
        propertyId: question.propertyId,
        required: question.required,
      }),
    ),
  ].join("\n");
}
