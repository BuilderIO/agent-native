const CONTENT_2_FIXTURE_TITLE =
  /^QA board demo content-2 [0-9a-f]{32} (?:web|mcp) content(?: revised)?$/;

// Content-2 hides fixture titles from Recents on purpose, so the home page
// can never show them; the search-documents exact-title lookup (which, unlike
// a query search, keeps hide-from-search pages) must still find them.
export async function expectQaText(
  app: string,
  pageUrl: string,
  text: string,
  waitForVisibleText: () => Promise<unknown>,
  search: (input: { exactTitle: string }) => Promise<unknown>,
): Promise<void> {
  if (
    app !== "content-2" ||
    !CONTENT_2_FIXTURE_TITLE.test(text) ||
    !/^\/content-2\/home\/?$/.test(new URL(pageUrl).pathname)
  ) {
    await waitForVisibleText();
    return;
  }
  const out = await search({ exactTitle: text });
  const documents = (out as { documents?: unknown } | null)?.documents;
  if (!Array.isArray(documents))
    throw new Error("search-documents returned unreadable documents");
  if (
    !documents.some(
      (item) => (item as { title?: unknown } | null)?.title === text,
    )
  )
    throw new Error(
      `search-documents has no exact title ${JSON.stringify(text)}`,
    );
}
