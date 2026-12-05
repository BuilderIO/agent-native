export type SpacingPreviewKind = "margin" | "padding";

export function postSpacingPreview(kind: SpacingPreviewKind | ""): void {
  if (typeof document === "undefined") return;
  document
    .querySelectorAll<HTMLIFrameElement>("iframe[data-design-preview-iframe]")
    .forEach((frame) =>
      frame.contentWindow?.postMessage(
        { type: "set-spacing-preview", kind },
        "*",
      ),
    );
}
