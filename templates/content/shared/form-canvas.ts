import {
  FORM_QUESTION_BLOCK_TYPE,
  FORM_QUESTION_TAG,
  formQuestionBlockRaw,
  type FormQuestionData,
} from "./form-question-block";
import { docToNfm, nfmToDoc, type PMNode } from "./nfm";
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

export interface FormPageFillBlock {
  blockId: string;
  given: boolean;
  propertyId: string | null;
}

function questionNodes(node: PMNode, found: PMNode[] = []): PMNode[] {
  if (
    node.type === "registryBlock" &&
    node.attrs?.blockType === FORM_QUESTION_BLOCK_TYPE
  ) {
    found.push(node);
  }
  for (const child of node.content ?? []) questionNodes(child, found);
  return found;
}

function nodeBlockId(node: PMNode): string {
  const blockId: unknown = node.attrs?.blockId;
  return typeof blockId === "string" ? blockId : "";
}

const QUESTION_TAG_OPEN = new RegExp(`^<${FORM_QUESTION_TAG}(?=[\\s/>]|$)`);

export function formPageFillBlocks(
  content: string,
): { content: string; blocks: FormPageFillBlock[] } | null {
  const doc = nfmToDoc(content);
  const nodes = questionNodes(doc);
  const taken = new Set(nodes.map(nodeBlockId).filter(Boolean));
  const blocks = nodes.map((node, index): FormPageFillBlock => {
    const raw = typeof node.attrs?.__raw === "string" ? node.attrs.__raw : "";
    const propertyId = formQuestionTagPropertyId(raw);
    const given = nodeBlockId(node);
    if (given) return { blockId: given, given: true, propertyId };
    let blockId = `${FORM_QUESTION_BLOCK_TYPE}-at-${index}`;
    for (let attempt = 1; taken.has(blockId); attempt++) {
      blockId = `${FORM_QUESTION_BLOCK_TYPE}-at-${index}-${attempt}`;
    }
    taken.add(blockId);
    node.attrs = {
      ...node.attrs,
      blockId,
      __raw: raw.replace(QUESTION_TAG_OPEN, `$& id="${blockId}"`),
    };
    return { blockId, given: false, propertyId };
  });
  if (blocks.every((block) => block.given)) return { content, blocks };
  const withIds = docToNfm(doc);
  const placed = questionNodes(nfmToDoc(withIds)).map(nodeBlockId);
  return placed.length === blocks.length &&
    placed.every((blockId, index) => blockId === blocks[index]?.blockId)
    ? { content: withIds, blocks }
    : null;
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
