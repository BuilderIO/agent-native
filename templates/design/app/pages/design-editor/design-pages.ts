export interface DesignPageSummary {
  id: string;
  name: string;
  position: number;
}

interface WithPages {
  pages?: readonly DesignPageSummary[];
  files: readonly { id: string; pageId?: string | null }[];
}

export function pageIdOfFile(
  pageId: string | null | undefined,
  pages: readonly DesignPageSummary[],
): string | undefined {
  if (pageId && pages.some((page) => page.id === pageId)) return pageId;
  return pages[0]?.id;
}

export function resolveCurrentPageId(
  pages: readonly DesignPageSummary[],
  requested: string | null,
): string | undefined {
  return pages.find((page) => page.id === requested)?.id ?? pages[0]?.id;
}

export function scopeDesignToPage<T extends WithPages>(
  design: T,
  currentPageId: string | undefined,
): T {
  const pages = design.pages ?? [];
  if (!currentPageId || pages.length < 2) return design;
  return {
    ...design,
    files: design.files.filter(
      (file) => pageIdOfFile(file.pageId, pages) === currentPageId,
    ),
  };
}
