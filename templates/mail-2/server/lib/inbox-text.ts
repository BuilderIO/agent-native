const APOSTROPHE_ENTITIES = /&apos;|&#0*39;|&#x0*27;/gi;

export function decodeHtmlApostrophes(value: string): string {
  return value.replace(APOSTROPHE_ENTITIES, "'");
}

const SNIPPET_ENTITIES = /&(?:#(\d+)|#x([0-9a-f]+)|(amp|lt|gt|quot|apos));/gi;
const NAMED_SNIPPET_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

// Gmail returns `snippet` HTML-escaped. One pass only: a literal "&amp;" the
// sender typed arrives as "&amp;amp;" and must come out as "&amp;".
export function decodeGmailSnippet(value: string): string {
  return value.replace(
    SNIPPET_ENTITIES,
    (match, dec?: string, hex?: string, name?: string) => {
      if (name) return NAMED_SNIPPET_ENTITIES[name.toLowerCase()]!;
      const code = dec ? Number.parseInt(dec, 10) : Number.parseInt(hex!, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    },
  );
}
