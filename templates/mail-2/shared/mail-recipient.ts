export function isValidRecipientAddress(value: string): boolean {
  if (value.length > 320 || value.trim() !== value) return false;
  const pieces = value.split("@");
  if (pieces.length !== 2) return false;
  const [local, domain] = pieces;
  if (!local || !domain || local.length > 64) return false;
  const atoms = local.split(".");
  if (
    atoms.some((atom) => !atom || !/^[a-z0-9!#$%&'*+/=?^_`{|}~-]+$/i.test(atom))
  )
    return false;
  const labels = domain.split(".");
  const tld = labels.at(-1);
  if (!tld || labels.length < 2 || tld.length < 2 || /^\d+$/.test(tld))
    return false;
  return labels.every(
    (label) =>
      label.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label),
  );
}

// Thread participants display as `Name <address>`; agents copy that form into a
// recipient field. Reduce it to the bare address so the strict check above sees
// the address itself. Anything that is not clearly one of those forms is
// returned untouched and still fails validation.
export function normalizeRecipientAddress(value: string): string {
  const trimmed = value.trim();
  const angle = /^[^<>]*<([^<>\s]+)>$/.exec(trimmed);
  const candidate = angle?.[1] ?? trimmed;
  return candidate.replace(/^mailto:/i, "");
}

export function splitRecipientList(value: string): string[] {
  const trimmed = value.trim();
  if (!trimmed) return [];
  const parts: string[] = [];
  let start = 0;
  let quoted = false;
  for (let index = 0; index < trimmed.length; index++) {
    const char = trimmed[index];
    if (char === '"') quoted = !quoted;
    if (!quoted && (char === "," || char === ";" || char === "\n")) {
      const part = trimmed.slice(start, index).trim();
      if (part) parts.push(part);
      start = index + 1;
    }
  }
  const tail = trimmed.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}
