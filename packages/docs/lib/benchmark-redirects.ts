export const codingStudy = {
  path: "/apps/alternatives/conductor/",
  hash: "#opencode-vs-t3-code",
  title: "OpenCode vs. T3 Code",
};

// These are the historical URLs, independent of which apps qualify for the rankings today.
// Leave the Photoshop fragment free so shared #psd-… sample links still work.
const studies: [string, string, string?][] = [
  ["figcraft", "figma", "figcraft"],
  ["openpencil", "figma", "openpencil"],
  ["photoshop", "photoshop"],

  ["excalidraw", "miro", "excalidraw"],
  ["mermaid", "miro", "mermaid"],
  ["vs-code-oss", "vs-code", "code-server"],
  ["lapce", "vs-code", "lapce"],
  ["codeedit", "vs-code", "codeedit"],
  ["zed", "vs-code", "zed"],
  ["opencode", "claude-code"],
  ["wordcraft", "word"],
  ["gridcraft", "excel"],
  ["deckcraft", "powerpoint"],
  ["brave", "google-chrome"],
  ["dbeaver", "datagrip"],
];

export const benchmarkRedirects = new Map<string, string>();
function moved(segment: string, path: string, hash = "") {
  const from = "/oss-benchmarks/" + segment;
  benchmarkRedirects.set(from, path + hash);
  benchmarkRedirects.set(from + "/", path + hash);
  benchmarkRedirects.set(from + ".md", path.slice(0, -1) + ".md");
}

for (const [segment, slug, app] of studies) {
  moved(
    segment,
    "/apps/alternatives/" + slug + "/",
    app ? "#score-" + app : "",
  );
}
moved("compositor", "/apps/reviews/compositor/");
moved("photocraft", "/apps/reviews/photocraft/");
moved("opencode-vs-t3-code", codingStudy.path, codingStudy.hash);
