// The export is print-ready HTML. Its images can still be loading when the
// browser snapshots the frame, so wait for this frame's own load event.
export async function printExportHtml(content: string) {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.insetInlineEnd = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("sandbox", "allow-same-origin allow-modals");
  iframe.srcdoc = content;

  const failure = new Error("Could not open the print preview.");
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(failure), 60_000);
      iframe.addEventListener(
        "load",
        () => {
          window.clearTimeout(timeout);
          resolve();
        },
        { once: true },
      );
      document.body.appendChild(iframe);
    });
    const frameWindow = iframe.contentWindow;
    if (!frameWindow) throw failure;

    const cleanup = () => iframe.remove();
    const fallback = window.setTimeout(cleanup, 60_000);
    frameWindow.addEventListener(
      "afterprint",
      () => {
        window.clearTimeout(fallback);
        window.setTimeout(cleanup, 500);
      },
      { once: true },
    );
    frameWindow.focus();
    frameWindow.print();
  } catch (error) {
    iframe.remove();
    throw error;
  }
}
