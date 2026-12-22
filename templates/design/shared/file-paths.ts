export function normalizePath(file: string): string {
  return file
    .replace(/^[a-z][a-z0-9+.-]*:\/\/\/?/i, "")
    .replace(/[?#].*$/, "")
    .replace(/^(?:\.\.?\/)+/, "")
    .replace(/^\/+/, "");
}

export function samePath(a: string, b: string): boolean {
  return a === b || a.endsWith(`/${b}`) || b.endsWith(`/${a}`);
}
