import {
  createSharedEditorExtensions,
  type SharedRichEditorProps,
} from "@agent-native/toolkit/editor";

type ExtraExtension = NonNullable<
  SharedRichEditorProps["extraExtensions"]
>[number];

export function createHyphenListGuard(
  isHyphenListEnabled: () => boolean,
): ExtraExtension {
  const sample = createSharedEditorExtensions({
    features: { placeholder: true },
  }).find((extension) => extension.type === "extension");
  if (!sample) {
    throw new Error("The shared editor exposes no extension to extend");
  }
  const ExtensionClass = sample.constructor as unknown as {
    create(config: Record<string, unknown>): ExtraExtension;
  };
  return ExtensionClass.create({
    name: "hyphenListGuard",
    priority: 1000,
    addInputRules: () => [
      {
        find: /^\s*[-+]\s$/,
        handler: ({
          state,
          range,
          match,
        }: {
          state: {
            tr: { insertText(text: string, from: number, to: number): unknown };
          };
          range: { from: number; to: number };
          match: RegExpMatchArray;
        }) => {
          if (isHyphenListEnabled() && !match[0].includes("+")) return null;
          state.tr.insertText(" ", range.to - 1, range.to);
        },
      },
    ],
  });
}
