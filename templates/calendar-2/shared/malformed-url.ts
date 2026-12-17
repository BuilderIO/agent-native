export function isMalformedPercentPath(pathname: string): boolean {
  if (!pathname.includes("%")) return false;
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  for (let index = 0; index < pathname.length; index += 1) {
    const character = pathname[index] ?? "";
    if (character !== "%") {
      for (const byte of encoder.encode(character)) bytes.push(byte);
      continue;
    }
    const hex = pathname.slice(index + 1, index + 3);
    if (!/^[0-9a-fA-F]{2}$/.test(hex)) return true;
    bytes.push(Number.parseInt(hex, 16));
    index += 2;
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bytes));
    return false;
  } catch {
    return true;
  }
}
