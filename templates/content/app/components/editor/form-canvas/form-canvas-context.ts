import type { DocumentPropertyValue } from "@shared/api";
import type { FormQuestionKind } from "@shared/form-canvas";
import type {
  ContentFormPage,
  ContentFormPageColumn,
} from "@shared/form-page-schemas";
import { createContext, useContext } from "react";

export type FormCanvasColumnStatus = "ready" | "creating" | "failed";

export interface FormCanvasColumn extends ContentFormPageColumn {
  status: FormCanvasColumnStatus;
}

export interface FormCanvasEditValue {
  mode: "edit";
  form: ContentFormPage | null;
  loading: boolean;
  canEdit: boolean;
  columns: ReadonlyMap<string, FormCanvasColumn>;
  addQuestion: (kind: FormQuestionKind) => string;
  retryColumn: (propertyId: string) => void;
  renameQuestion: (propertyId: string, wording: string) => void;
  changeKind: (propertyId: string, kind: FormQuestionKind) => Promise<boolean>;
  editChoices: (
    propertyId: string,
    change: { add?: string[]; remove?: string[] },
  ) => Promise<boolean>;
}

export interface FormCanvasFillValue {
  mode: "fill";
  columns: ReadonlyMap<string, FormCanvasColumn>;
  answers: Readonly<Record<string, DocumentPropertyValue>>;
  errors: Readonly<Record<string, string>>;
  setAnswer: (propertyId: string, value: DocumentPropertyValue) => void;
  registerQuestion: (
    blockId: string,
    question: { propertyId: string; required: boolean },
  ) => () => void;
}

export type FormCanvasValue = FormCanvasEditValue | FormCanvasFillValue;

export const FormCanvasContext = createContext<FormCanvasValue | null>(null);

export function useFormCanvas(): FormCanvasValue | null {
  return useContext(FormCanvasContext);
}

export const formQuestionFocusRequests = new Set<string>();
