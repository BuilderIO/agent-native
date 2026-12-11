const CONTENT_2_FIXTURE_TITLE =
  /^QA board demo content-2 [0-9a-f]{32} (?:web|mcp) content(?: revised)?$/;

// Content-2 hides fixture titles from Recents on purpose, so the home page
// can never show them; search is the only surface that must still find them.
export async function expectQaText(
  app: string,
  pageUrl: string,
  text: string,
  waitForVisibleText: () => Promise<unknown>,
  search: (input: { query: string; titleOnly: true }) => Promise<unknown>,
): Promise<void> {
  if (
    app !== "content-2" ||
    !CONTENT_2_FIXTURE_TITLE.test(text) ||
    !/^\/content-2\/home\/?$/.test(new URL(pageUrl).pathname)
  ) {
    await waitForVisibleText();
    return;
  }
  const out = await search({ query: text, titleOnly: true });
  const results = (out as { results?: unknown } | null)?.results;
  if (!Array.isArray(results))
    throw new Error("search-content-pages returned unreadable results");
  if (!results.some((item) => (item as { title?: unknown })?.title === text))
    throw new Error(
      `search-content-pages has no exact title ${JSON.stringify(text)}`,
    );
}
