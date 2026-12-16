const blockedExtensions = new Set(
  "ade adp apk bat cab chm cmd com cpl dll dmg exe hta ins isp jar js jse lib lnk mde msc msi msp mst nsh pif scr sct shb sys vb vbe vbs vxd wsc wsf wsh".split(
    " ",
  ),
);

export function classifyAttachments<T extends { name: string; size: number }>(
  files: readonly T[],
) {
  const accepted: T[] = [];
  const blocked: T[] = [];
  const empty: T[] = [];
  for (const file of files) {
    const name = file.name.replace(/[\s.]+$/u, "");
    const dot = name.lastIndexOf(".");
    const extension = dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
    if (blockedExtensions.has(extension)) blocked.push(file);
    else if (file.size === 0) empty.push(file);
    else accepted.push(file);
  }
  return { accepted, blocked, empty };
}

export function attachmentsExceedLimit(
  files: readonly { size: number }[],
  limitInMiB: number,
) {
  return (
    files.reduce((total, file) => total + file.size, 0) >
    limitInMiB * 1024 * 1024
  );
}
