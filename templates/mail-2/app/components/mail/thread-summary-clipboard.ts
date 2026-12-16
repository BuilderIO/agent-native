/**
 * Clipboard writer for the conversation summary.
 *
 * A write carries two flavors in one call: the raw multi-line plain text and a sanitized rich-HTML
 * rendering. The HTML side is produced by the summary renderer, imported lazily only when a rich
 * write is actually attempted, so the initial bundle does not carry the markdown renderer.
 *
 * The write is best-effort and never retries or falls back after any failure: a missing API, a
 * throwing getter, a throwing constructor, a rejected write, or a rejected HTML promise all
 * collapse to a fixed `false`. No raw error, summary text, or state is logged or persisted.
 */

type ThreadSummaryHtmlFormatter = (summary: string) => string;

let htmlFormatterPromise: Promise<ThreadSummaryHtmlFormatter> | null = null;

/** Loads the HTML formatter once, on the first rich copy only. */
function loadHtmlFormatter(): Promise<ThreadSummaryHtmlFormatter> {
  if (!htmlFormatterPromise) {
    htmlFormatterPromise = import("./thread-summary-clipboard-html").then(
      (module) => module.renderThreadSummaryHtml,
    );
  }
  return htmlFormatterPromise;
}

/**
 * Writes `text` to the system clipboard.
 *
 * When `ClipboardItem` and `navigator.clipboard.write` are available, a single
 * item is written with both `text/plain` and `text/html`. The item and the
 * write call are created synchronously during the initiating gesture, before
 * the lazy HTML formatter resolves. When only `writeText` is available, the
 * plain-text path is used. Any failure resolves to `false` without a retry.
 */
export function writeThreadSummaryToClipboard(text: string): Promise<boolean> {
  let clipboard: Clipboard | undefined;
  let write: Clipboard["write"] | undefined;
  let writeText: Clipboard["writeText"] | undefined;
  let ClipboardItemConstructor: typeof ClipboardItem | undefined;

  try {
    clipboard =
      typeof navigator === "undefined" ? undefined : navigator.clipboard;
    write = clipboard?.write;
    writeText = clipboard?.writeText;
    ClipboardItemConstructor =
      typeof ClipboardItem === "undefined" ? undefined : ClipboardItem;
  } catch {
    return Promise.resolve(false);
  }

  if (
    clipboard &&
    typeof write === "function" &&
    typeof ClipboardItemConstructor === "function"
  ) {
    let htmlBlob: Promise<Blob>;
    try {
      htmlBlob = loadHtmlFormatter().then(
        (format) => new Blob([format(text)], { type: "text/html" }),
      );
    } catch {
      return Promise.resolve(false);
    }
    // Never surface a formatter rejection as an unhandled rejection, even when
    // the write itself rejects before the item's data is read.
    htmlBlob.catch(() => {});

    let item: ClipboardItem;
    try {
      item = new ClipboardItemConstructor({
        "text/plain": new Blob([text], { type: "text/plain" }),
        "text/html": htmlBlob,
      });
    } catch {
      return Promise.resolve(false);
    }

    let writePromise: Promise<void>;
    try {
      writePromise = write.call(clipboard, [item]);
    } catch {
      return Promise.resolve(false);
    }
    return Promise.all([writePromise, htmlBlob]).then(
      () => true,
      () => false,
    );
  }

  if (clipboard && typeof writeText === "function") {
    let textPromise: Promise<void>;
    try {
      textPromise = writeText.call(clipboard, text);
    } catch {
      return Promise.resolve(false);
    }
    return Promise.resolve(textPromise).then(
      () => true,
      () => false,
    );
  }

  return Promise.resolve(false);
}
