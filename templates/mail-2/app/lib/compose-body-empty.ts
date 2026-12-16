const INVISIBLE = /[\u200B\uFEFF]/g;
const STRUCTURAL = /<\s*(img|ul|ol|li|a|table|tr|td|blockquote)[\s>/]/i;

function decodeBlankEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (match, code: string) => {
      const point =
        code[0] === "x" || code[0] === "X"
          ? Number.parseInt(code.slice(1), 16)
          : Number.parseInt(code, 10);
      return Number.isInteger(point) && point >= 0 && point <= 0x10ffff
        ? String.fromCodePoint(point)
        : match;
    });
}

function stripped(value: string): string {
  return value.replace(INVISIBLE, "").trim();
}

const AUTHORED_STRUCTURAL = /<\s*(img|ul|ol|li|table|tr|td|blockquote)[\s>/]/i;

export function isComposeBodyEmpty(
  body: string,
  bodyHtml?: string,
  signature = "",
): boolean {
  const sig = stripped(signature);
  if (sig && stripped(body) === sig)
    return !bodyHtml || !AUTHORED_STRUCTURAL.test(bodyHtml);
  if (stripped(body)) return false;
  if (!bodyHtml) return true;
  if (STRUCTURAL.test(bodyHtml)) return false;
  return !stripped(decodeBlankEntities(bodyHtml.replace(/<[^>]*>/g, "")));
}
