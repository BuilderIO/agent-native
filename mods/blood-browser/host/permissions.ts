export function dependencies(url: URL) {
  if (url.hostname === "en.wikipedia.org")
    return ["https://upload.wikimedia.org", "https://thumb.wikimedia.org"];
  if (
    ["builder.io", "www.builder.io"].includes(url.hostname) &&
    url.pathname === "/fiddle"
  )
    return [
      "https://preview.builder.codes",
      "https://cdn.builder.codes",
      "https://cdn.builder.io",
      "https://unpkg.com",
    ];
  return [];
}
