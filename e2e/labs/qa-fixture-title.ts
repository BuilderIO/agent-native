const CONTENT_2_FIXTURE_TITLE =
  /^QA board demo content-2 [0-9a-f]{32} web content$/;

// Content-2 hides fixture titles from Recents on purpose, so the home page
// can never show them; search is the only surface that must still find them.
export function isContent2FixtureTitleOnHome(
  app: string,
  pageUrl: string,
  text: string,
): boolean {
  return (
    app === "content-2" &&
    CONTENT_2_FIXTURE_TITLE.test(text) &&
    /^\/content-2\/home\/?$/.test(new URL(pageUrl).pathname)
  );
}

export async function expectContent2FixtureTitleSearchable(
  search: (input: { query: string; titleOnly: true }) => Promise<unknown>,
  title: string,
): Promise<void> {
  const out = await search({ query: title, titleOnly: true });
  const results = (out as { results?: unknown } | null)?.results;
  if (!Array.isArray(results))
    throw new Error("search-content-pages returned unreadable results");
  if (!results.some((item) => (item as { title?: unknown })?.title === title))
    throw new Error(
      `search-content-pages has no exact title ${JSON.stringify(title)}`,
    );
}
