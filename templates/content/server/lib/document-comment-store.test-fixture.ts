import type {
  DocumentCommentRow,
  DocumentCommentSelection,
} from "./document-comment-store.js";

export type StoredComment = Partial<DocumentCommentRow> & {
  id: string;
  ownerEmail?: string;
};

export function commentStoreInMemory(memory: {
  rows: () => StoredComment[];
  remove?: (ids: readonly string[]) => void;
  added?: (comment: StoredComment) => void;
  saved?: (documentId: string, ids: string[]) => void;
  locked?: (ids: string[]) => void;
}) {
  const complete = (row: StoredComment) => ({
    parentId: null,
    fieldId: null,
    notionCommentId: null,
    notionDiscussionId: null,
    ...row,
  });
  const selected = ({
    documentId,
    ids,
    threadId,
    pageOwner,
  }: DocumentCommentSelection) =>
    memory
      .rows()
      .filter(
        (row) =>
          row.documentId === documentId &&
          (!ids || ids.includes(row.id)) &&
          (threadId === undefined || row.threadId === threadId) &&
          (pageOwner === undefined ||
            (row.ownerEmail ?? pageOwner) === pageOwner),
      );
  return {
    prepareDocumentComments: async () => {},
    readDocumentCommentRows: async (
      _db: unknown,
      selection: DocumentCommentSelection,
      lock?: string,
    ) => {
      if (lock) memory.locked?.(selected(selection).map(({ id }) => id));
      return selected(selection).map(complete);
    },
    findDocumentComment: async (_db: unknown, id: string) => {
      const found = memory.rows().find((row) => row.id === id);
      return found && complete(found);
    },
    addDocumentComment: async (_tx: unknown, comment: StoredComment) => {
      if (memory.rows().some(({ id }) => id === comment.id)) return false;
      memory.added?.(comment);
      memory.rows().push({ resolved: 0, ...comment });
      return true;
    },
    saveDocumentComments: async (
      _tx: unknown,
      documentId: string,
      comments: readonly StoredComment[],
    ) => {
      for (const comment of comments) {
        const row = memory.rows().find(({ id }) => id === comment.id);
        if (row) Object.assign(row, comment);
      }
      memory.saved?.(
        documentId,
        comments.map(({ id }) => id),
      );
    },
    deleteDocumentComments: async (
      _tx: unknown,
      _documentId: string,
      ids: readonly string[],
    ) => memory.remove?.(ids),
  };
}
