import {
  createSharedEditorExtensions,
  type SharedRichEditorProps,
} from "@agent-native/toolkit/editor";

type ExtraExtension = NonNullable<
  SharedRichEditorProps["extraExtensions"]
>[number];

/** Names are content, shown as shipped. */
export const TEXT_COLORS = [
  // guard:allow-raw-color — palette values are content data
  { name: "No color", value: "rgb(34, 34, 34)" },
  // guard:allow-raw-color — palette values are content data
  { name: "Lava Red", value: "rgb(222, 84, 84)" },
  // guard:allow-raw-color — palette values are content data
  { name: "Irascible Orange", value: "rgb(233, 150, 56)" },
  // guard:allow-raw-color — palette values are content data
  { name: "Seafoam Green", value: "rgb(92, 186, 135)" },
  // guard:allow-raw-color — palette values are content data
  { name: "Conscientious Blue", value: "rgb(74, 143, 225)" },
  // guard:allow-raw-color — palette values are content data
  { name: "Pretty In Pink", value: "rgb(201, 118, 209)" },
] as const;

/** The first swatch means "remove the color mark". */
export const NO_TEXT_COLOR = 0;

// Only plain rgb() reaches the mark, so pasted or restored markup cannot
// smuggle any other declaration into the style attribute.
const RGB_COLOR = /^rgb\(\s*\d{1,3},\s*\d{1,3},\s*\d{1,3}\s*\)$/;

/**
 * mail-2 has no direct tiptap dependency, so the mark class is taken from a
 * mark the shared editor already builds (every mark shares one constructor).
 */
export function createTextColorMark(): ExtraExtension {
  const sample = createSharedEditorExtensions({
    features: { link: true },
  }).find((extension) => extension.type === "mark");
  if (!sample) throw new Error("The shared editor exposes no mark to extend");
  const MarkClass = sample.constructor as unknown as {
    create(config: Record<string, unknown>): ExtraExtension;
  };
  return MarkClass.create({
    name: "textColor",
    addAttributes: () => ({
      color: {
        default: null,
        parseHTML: (element: HTMLElement) => {
          const color = element.style.color.trim();
          return RGB_COLOR.test(color) ? color : null;
        },
        renderHTML: (attributes: { color?: string | null }) =>
          attributes.color && RGB_COLOR.test(attributes.color)
            ? { style: `color: ${attributes.color}` }
            : {},
      },
    }),
    parseHTML: () => [
      {
        tag: "span[style*=color]",
        getAttrs: (element: HTMLElement) =>
          RGB_COLOR.test(element.style.color.trim()) ? {} : false,
      },
    ],
    renderHTML: ({ HTMLAttributes }: { HTMLAttributes: object }) => [
      "span",
      HTMLAttributes,
      0,
    ],
  });
}
