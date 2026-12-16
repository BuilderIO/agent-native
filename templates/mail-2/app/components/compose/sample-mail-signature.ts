export const SAMPLE_MAIL_SIGNATURE = "Thanks,\nCasey Sample";

export function addSampleMailSignature(
  body: string,
  enabled: boolean,
  position: "before" | "after" = "after",
  signature = SAMPLE_MAIL_SIGNATURE,
): string {
  const signatureText = signature.trim();
  if (!enabled || !signatureText) return body;

  const trimmedBody = position === "before" ? body.trimStart() : body.trimEnd();
  const hasSignatureAtInsertionPoint =
    position === "before"
      ? trimmedBody === signatureText ||
        trimmedBody.startsWith(`${signatureText}\n\n`)
      : trimmedBody === signatureText ||
        trimmedBody.endsWith(`\n\n${signatureText}`);
  if (hasSignatureAtInsertionPoint) return body;

  return position === "before"
    ? `\n\n${signatureText}${body}`
    : `${body}\n\n${signatureText}`;
}

export function addComposeSignature(
  body: string,
  composeKind: "new" | "reply" | "forward",
  signature: string,
): string {
  if (composeKind === "new")
    return addSampleMailSignature(body, true, "after", signature);
  const signatureText = signature.trim();
  if (
    composeKind !== "reply" ||
    !signatureText ||
    !body.trim() ||
    body.startsWith("\n")
  )
    return addSampleMailSignature(body, true, "before", signature);
  if (body.includes(signatureText)) return body;
  const quoteAt = body.search(
    /\n\n(?:On [^\n]*wrote:|>|-{5,} Forwarded message)/,
  );
  const typed = quoteAt === -1 ? body : body.slice(0, quoteAt);
  const rest = quoteAt === -1 ? "" : body.slice(quoteAt);
  return `${typed.trimEnd()}\n\n${signatureText}${rest}`;
}

export function swapComposeSignature(
  body: string,
  composeKind: "new" | "reply" | "forward",
  previous: string,
  next: string,
): string {
  const previousText = previous.trim();
  const nextText = next.trim();
  if (previousText === nextText) return body;
  const at = previousText ? body.indexOf(previousText) : -1;
  if (at === -1)
    return nextText ? addComposeSignature(body, composeKind, nextText) : body;
  const before = body.slice(0, at);
  const after = body.slice(at + previousText.length);
  if (nextText) return `${before}${nextText}${after}`;
  return `${before.replace(/\n+$/, "")}${after}`;
}

function escapeSignatureBodyHtml(text: string): string {
  return text
    .split(/\r\n|\r|\n/)
    .map(
      (line) =>
        `<p>${line
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;")}</p>`,
    )
    .join("");
}

export function appendRichComposeSignature<
  T extends { body: string; bodyHtml?: string },
>(
  draft: T,
  composeKind: "new" | "reply" | "forward",
  signatureText: string,
  signatureHtml: string,
): T & { bodyHtml?: string } {
  const html = signatureHtml.trim();
  if (!html) return draft;
  if (draft.bodyHtml?.includes("gmail_signature")) return draft;
  const wrapped = `<div class="gmail_signature">${html}</div>`;
  const baseBody = draft.body;
  const nextBody = signatureText.trim()
    ? addComposeSignature(baseBody, composeKind, signatureText)
    : baseBody;
  if (draft.bodyHtml) {
    return {
      ...draft,
      body: nextBody,
      bodyHtml: `${draft.bodyHtml}<br>${wrapped}`,
    };
  }
  const quoteAt =
    composeKind === "new"
      ? -1
      : baseBody.search(/\n\n(?:On [^\n]*wrote:|>|-{5,} Forwarded message)/);
  if (quoteAt !== -1) {
    const typed = baseBody.slice(0, quoteAt).trimEnd();
    const quoted = baseBody.slice(quoteAt + 2);
    return {
      ...draft,
      body: nextBody,
      bodyHtml: `${escapeSignatureBodyHtml(typed)}<br>${wrapped}<br>${escapeSignatureBodyHtml(quoted)}`,
    };
  }
  return {
    ...draft,
    body: nextBody,
    bodyHtml: `${escapeSignatureBodyHtml(baseBody)}<br>${wrapped}`,
  };
}
