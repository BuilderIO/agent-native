import routes from "../../design-system-react/dist/routes.json" with { type: "json" };

export function guideUrl(id: string) {
  const title = routes.find((route) => route.id === id)?.title;
  if (!title) throw new Error("Unknown component guide " + id);
  return (
    "./?path=/docs/" +
    title.toLowerCase().replace(/[^a-z0-9]+/g, "-") +
    "--docs"
  );
}

export function referenceMarkdown(guide: string) {
  return guide
    .replace(
      /\]\(\.\/([\w-]+)\.md\)/g,
      (_, id: string) => "](" + guideUrl(id) + ")",
    )
    .replaceAll("](../", "](./");
}
