import { useEffect, type Dispatch, type SetStateAction } from "react";

const FRESH_MS = 2_000;

type CellEditIntent = {
  documentId: string;
  propertyId: string;
  text: string;
  startedAt: number;
  listener: ((text: string) => void) | null;
};

let current: CellEditIntent | null = null;

export function startCellEditIntent(
  documentId: string,
  propertyId: string,
  text: string,
) {
  current = {
    documentId,
    propertyId,
    text,
    startedAt: Date.now(),
    listener: null,
  };
}

export function addCellEditText(text: string) {
  if (!current || !text) return;
  if (current.listener) current.listener(text);
  else current.text += text;
}

export function endCellEditIntent() {
  current = null;
}

export function readCellEditText(
  documentId: string,
  propertyId: string,
  onMore?: (text: string) => void,
): string | null {
  if (
    !current ||
    current.documentId !== documentId ||
    current.propertyId !== propertyId ||
    Date.now() - current.startedAt > FRESH_MS
  ) {
    return null;
  }
  if (onMore) current.listener = onMore;
  return current.text;
}

export function useCellEditTextListener(
  documentId: string,
  propertyId: string,
  setText: Dispatch<SetStateAction<string>>,
) {
  useEffect(() => {
    const text = readCellEditText(documentId, propertyId, (more) =>
      setText((current) => current + more),
    );
    if (text !== null) setText(text);
  }, [documentId, propertyId, setText]);
}
