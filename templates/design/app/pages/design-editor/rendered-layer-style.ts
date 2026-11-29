import { defineClientAction } from "@agent-native/core/client/host";
import { z } from "zod";

import { getBreakpointIframeId } from "../../components/design/multi-screen/iframe-targeting.js";

const identifier = z.string().min(1).max(256);
const styleRequest = z.strictObject({
  designId: identifier,
  fileId: identifier,
  nodeId: identifier,
  breakpointWidth: z.number().int().positive().max(3840).optional(),
  properties: z.array(z.string().min(1).max(128)).min(1).max(16),
});

function readRenderedStyle(
  input: z.infer<typeof styleRequest>,
  isCurrentScreen: (designId: string, fileId: string) => boolean,
) {
  const { designId, fileId, nodeId, breakpointWidth, properties } =
    styleRequest.parse(input);
  if (!isCurrentScreen(designId, fileId))
    throw new Error("The requested screen is outside the current design.");
  const frameId =
    breakpointWidth === undefined
      ? fileId
      : getBreakpointIframeId(fileId, breakpointWidth);
  const frames = document.querySelectorAll<HTMLIFrameElement>(
    `iframe[data-design-preview-iframe][data-design-source-type="inline"][data-screen-iframe-id="${CSS.escape(frameId)}"]`,
  );
  if (frames.length !== 1)
    throw new Error(
      "Expected one mounted inline screen at the requested breakpoint.",
    );
  const doc = frames.item(0).contentDocument;
  if (
    !doc?.defaultView ||
    doc.URL !== "about:srcdoc" ||
    doc.readyState === "loading"
  )
    throw new Error("The inline screen is unavailable or still loading.");
  const view = doc.defaultView;
  if (breakpointWidth !== undefined && view.innerWidth !== breakpointWidth)
    throw new Error(
      "The mounted inline screen has not reached the requested breakpoint width.",
    );
  const matches = doc.querySelectorAll(
    `[data-agent-native-node-id="${CSS.escape(nodeId)}"]`,
  );
  if (matches.length !== 1)
    throw new Error(
      "Expected a unique rendered layer with that persistent ID.",
    );
  const layer = matches.item(0);
  const computed = view.getComputedStyle(layer);
  const values = Object.fromEntries(
    properties.map((property) => {
      if (
        !/^(?:--[\w-]+|-?[a-z][a-z0-9-]*)$/.test(property) ||
        !CSS.supports(property, "initial")
      )
        throw new Error("Unsupported CSS property: " + property);
      const value = computed.getPropertyValue(property);
      if (value.length > 4096)
        throw new Error("Computed value exceeds the supported read size.");
      return [property, value];
    }),
  );
  return {
    designId,
    fileId,
    nodeId,
    viewport: { width: view.innerWidth, height: view.innerHeight },
    focused: layer.matches(":focus"),
    hovered: layer.matches(":hover"),
    values,
  };
}

export function renderedLayerStyleAction(
  isCurrentScreen: (designId: string, fileId: string) => boolean,
) {
  return defineClientAction<
    z.infer<typeof styleRequest>,
    ReturnType<typeof readRenderedStyle>
  >({
    name: "read-rendered-layer-style",
    title: "Read computed layer styles", // i18n-ignore stable WebMCP tool title
    description: // i18n-ignore stable WebMCP tool description
      "Read CSSOM values for a persistent layer ID in a mounted inline Design screen. Specify breakpointWidth for a responsive preview, or omit it for the primary frame. Returns the measured viewport and current focus and hover state.",
    schema: z.toJSONSchema(styleRequest),
    annotations: { readOnlyHint: true },
    run: (args) => readRenderedStyle(args, isCurrentScreen),
  });
}
