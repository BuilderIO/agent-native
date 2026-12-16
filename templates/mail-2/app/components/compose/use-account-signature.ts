import { useMemo } from "react";

import { useMailIdentityAliases } from "../../hooks/use-mail-identity-aliases";
import { useMailNavigationPersisted } from "../../hooks/use-mail-navigation-persisted";
import { useDeferredReadOpen } from "../../lib/inbox-first-paint";
import { useActionQuery } from "../../lib/mail-action-hooks";

export const SAMPLE_SIGNATURE_ACCOUNT_ID = "sample-account";

export type AccountSignature =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; signature: string; signatureHtml?: string };

interface AccountSignatureResult {
  signature?: string;
}

const BLOCK_TAGS = "div, p, li, tr, h1, h2, h3, h4, h5, h6";
const DROPPED_SIGNATURE_ELEMENTS =
  "script, style, iframe, object, embed, link, meta, base, svg, math, template, noscript";
const REMOVED_SIGNATURE_ATTRIBUTES = new Set([
  "srcdoc",
  "formaction",
  "action",
  "xlink:href",
]);
const SAFE_DATA_IMAGE_SOURCE = /^data:image\/(?:png|gif|jpeg|webp);base64,/i;
const UNSAFE_STYLE_VALUE = /(?:javascript\s*:|expression\s*\(|url\s*\()/i;
const RICH_SIGNATURE_MARKUP =
  /<(img|a|strong|b|em|i|u|s|span|table|ul|ol|blockquote)\b/i;

function isAllowedSignatureImageSource(value: string): boolean {
  const trimmed = value.trim();
  if (SAFE_DATA_IMAGE_SOURCE.test(trimmed)) return true;
  if (!URL.canParse(trimmed)) return false;
  return new URL(trimmed).protocol === "https:";
}

export function parseGmailSignature(html: string): {
  sanitizedHtml: string;
  text: string;
  hasContent: boolean;
  richHtml: string;
} {
  if (!html || !html.trim() || typeof DOMParser === "undefined") {
    return { sanitizedHtml: "", text: "", hasContent: false, richHtml: "" };
  }
  const body = new DOMParser().parseFromString(html, "text/html").body;
  for (const element of Array.from(
    body.querySelectorAll(DROPPED_SIGNATURE_ELEMENTS),
  ))
    element.remove();
  for (const form of Array.from(body.querySelectorAll("form")))
    form.replaceWith(...Array.from(form.childNodes));
  for (const element of Array.from(body.querySelectorAll("*"))) {
    if (element.matches("input, button, select, textarea"))
      element.setAttribute("disabled", "");
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (
        name === "href" &&
        element.tagName === "A" &&
        URL.canParse(attribute.value)
      ) {
        const url = new URL(attribute.value);
        if (["http:", "https:", "mailto:"].includes(url.protocol)) {
          element.setAttribute("target", "_blank");
          element.setAttribute("rel", "noopener noreferrer");
          continue;
        }
      }
      if (name === "src" && element.tagName === "IMG") {
        if (isAllowedSignatureImageSource(attribute.value)) continue;
      }
      if (name === "style" && !UNSAFE_STYLE_VALUE.test(attribute.value))
        continue;
      if (
        name.startsWith("on") ||
        name === "href" ||
        name === "src" ||
        name === "style" ||
        REMOVED_SIGNATURE_ATTRIBUTES.has(name)
      )
        element.removeAttribute(attribute.name);
    }
  }
  const sanitizedHtml = body.innerHTML.trim();
  const hasContent = hasGmailSignatureContent(sanitizedHtml);
  const richHtml = hasRichGmailSignatureMarkup(sanitizedHtml)
    ? sanitizedHtml
    : "";
  for (const element of Array.from(body.querySelectorAll("br")))
    element.replaceWith("\n");
  for (const element of Array.from(body.querySelectorAll(BLOCK_TAGS)))
    element.append("\n");
  const text = body.textContent
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return {
    sanitizedHtml,
    text,
    hasContent: Boolean(text) || hasContent,
    richHtml,
  };
}

export function sanitizeGmailSignatureHtml(html: string): string {
  return parseGmailSignature(html).sanitizedHtml;
}

export function hasGmailSignatureContent(sanitizedHtml: string): boolean {
  if (!sanitizedHtml) return false;
  return (
    sanitizedHtml.replace(/<[^>]*>|&nbsp;|\s/g, "") !== "" ||
    /<img\b/i.test(sanitizedHtml)
  );
}

export function hasRichGmailSignatureMarkup(sanitizedHtml: string): boolean {
  return Boolean(sanitizedHtml && RICH_SIGNATURE_MARKUP.test(sanitizedHtml));
}

export function gmailSignatureToText(html: string): string {
  return parseGmailSignature(html).text;
}

export function useAccountSignature(
  accountEmail: string,
  sampleSignature: string,
  options?: { sampleMode?: boolean; immediate?: boolean },
): AccountSignature {
  const sampleMode = options?.sampleMode === true;
  const immediate = options?.immediate === true;
  const readOpen = useDeferredReadOpen(immediate);
  const accountId =
    accountEmail || (sampleMode ? SAMPLE_SIGNATURE_ACCOUNT_ID : "");
  const query = useActionQuery<AccountSignatureResult>(
    "get-mail-account-signatures",
    { accountId },
    {
      method: "POST",
      enabled: Boolean(accountId) && readOpen,
    },
  );
  const navigationPersistence = useMailNavigationPersisted(
    Boolean(accountEmail) && !sampleMode,
  );
  const aliasesEnabled =
    Boolean(accountEmail) && !sampleMode && navigationPersistence !== "pending";
  const aliasesQuery = useMailIdentityAliases({
    accountEmail,
    enabled: aliasesEnabled,
    immediate,
  });
  const defaultAliasSignatureHtml =
    aliasesQuery.data?.aliases?.find((alias) => alias.isDefault)?.signature ??
    "";
  const parsedGmailSignature = useMemo(
    () => parseGmailSignature(defaultAliasSignatureHtml),
    [defaultAliasSignatureHtml],
  );
  const savedSignature = query.data?.signature ?? "";
  const queryHasData = query.data !== undefined;
  const queryIsError = query.isError;
  const aliasesLoading =
    aliasesEnabled && (!readOpen || aliasesQuery.isLoading);
  return useMemo<AccountSignature>(() => {
    if (!accountId) return { status: "loading" };
    if (queryIsError) return { status: "error" };
    if (!queryHasData) return { status: "loading" };
    if (aliasesLoading) return { status: "loading" };
    if (parsedGmailSignature.hasContent)
      return {
        status: "ready",
        signature: parsedGmailSignature.text,
        ...(parsedGmailSignature.richHtml
          ? { signatureHtml: parsedGmailSignature.richHtml }
          : {}),
      };
    return {
      status: "ready",
      signature: savedSignature || sampleSignature,
    };
  }, [
    accountId,
    aliasesLoading,
    parsedGmailSignature,
    queryHasData,
    queryIsError,
    sampleSignature,
    savedSignature,
  ]);
}
