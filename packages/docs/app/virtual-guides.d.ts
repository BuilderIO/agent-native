declare module "virtual:guide-summary" {
  const summary: unknown;
  export default summary;
}

declare module "virtual:guide-cards" {
  const cards: { id: string }[];
  export default cards;
}

interface ImportMetaEnv {
  /** Set by the guide split plugin, so tests skip loading what they hold. */
  readonly GUIDES_SPLIT?: boolean;
}

declare module "virtual:task-code" {
  const html: Record<
    keyof typeof import("./components/store-site/task-snippets").snippets,
    string
  >;
  export default html;
}
