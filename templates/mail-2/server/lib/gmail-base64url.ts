export function isBase64Url(value: string): boolean {
  if (!/^[A-Za-z0-9_-]*={0,2}$/.test(value)) return false;
  const unpaddedLength = value.replace(/=+$/, "").length;
  const paddingLength = value.length - unpaddedLength;
  if (unpaddedLength % 4 === 1) return false;
  if (
    paddingLength > 0 &&
    !(
      value.length % 4 === 0 &&
      ((paddingLength === 1 && unpaddedLength % 4 === 3) ||
        (paddingLength === 2 && unpaddedLength % 4 === 2))
    )
  )
    return false;
  const last = unpaddedLength
    ? "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_".indexOf(
        value[unpaddedLength - 1]!,
      )
    : 0;
  if (unpaddedLength % 4 === 2 && (last & 15) !== 0) return false;
  if (unpaddedLength % 4 === 3 && (last & 3) !== 0) return false;
  return true;
}
