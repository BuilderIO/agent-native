// This runs only in the profiling page. Write primitive labels onto the real
// owners; a diagnostic collection of iframe or React references would retain them.
export function observePreviewFrameOwners() {
  if (window !== window.top) return;
  const key = "__qaPreviewOwner";
  const label = (object: unknown, value: string) => {
    if (
      object &&
      (typeof object === "object" || typeof object === "function") &&
      Object.isExtensible(object)
    )
      Reflect.set(object, key, Object.keys({ [value]: true })[0]);
  };
  const read = (frame: HTMLIFrameElement, phase: string) => {
    const kind = frame.hasAttribute("data-screen-static-preview")
      ? "static"
      : frame.hasAttribute("data-screen-iframe-id")
        ? "screen"
        : frame.hasAttribute("data-screen-snapshot")
          ? "snapshot"
          : frame.hasAttribute("srcdoc")
            ? "other-srcdoc"
            : "other";
    const fields = Object.getOwnPropertyNames(frame);
    const propsKey = fields.find((field) => field.startsWith("__reactProps$"));
    const fiberKey = fields.find((field) => field.startsWith("__reactFiber$"));
    const props = propsKey ? Reflect.get(frame, propsKey) : null;
    const fiber = fiberKey ? Reflect.get(frame, fiberKey) : null;
    label(frame, phase + ":" + kind + ":frame");
    label(props, phase + ":" + kind + ":props");
    label(props?.onLoad, phase + ":" + kind + ":load");
    label(props?.ref, phase + ":" + kind + ":ref");
    label(fiber?.ref, phase + ":" + kind + ":ref");
    return {
      kind,
      hasProps: Boolean(props),
      srcDocChars: typeof props?.srcDoc === "string" ? props.srcDoc.length : 0,
    };
  };
  const scan = (node: Node) => {
    if (!(node instanceof Element)) return;
    if (node instanceof HTMLIFrameElement) read(node, "observed");
    for (const frame of node.querySelectorAll("iframe"))
      read(frame, "observed");
  };
  const observer = new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === "attributes") scan(change.target);
      else {
        for (const node of change.removedNodes) scan(node);
        for (const node of change.addedNodes) scan(node);
      }
    }
  });
  observer.observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["srcdoc", "src"],
  });
  Reflect.set(window, "__qaMarkConnectedPreviews", () => {
    observer.disconnect();
    return Array.from(document.querySelectorAll("iframe"), (frame) =>
      read(frame, "connected"),
    );
  });
}
