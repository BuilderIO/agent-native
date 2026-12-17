const GraphemeSegmenter = (
  Intl as unknown as {
    Segmenter: new (
      locales?: string,
      options?: { granularity: "grapheme" },
    ) => { segment(input: string): Iterable<{ segment: string }> };
  }
).Segmenter;
const graphemes = new GraphemeSegmenter(undefined, { granularity: "grapheme" });

export function firstGrapheme(text: string): string {
  for (const { segment } of graphemes.segment(text)) return segment;
  return "";
}

export function initialOf(text: string): string {
  return firstGrapheme(text.trim()).toLocaleUpperCase();
}
