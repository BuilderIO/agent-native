// Mirrors Syncthing v2.2.0 lib/ignore/ignore.go. Keep a set of reachable path offsets
// instead of backtracking through user-supplied sequences of wildcards.
export const ignoreMatcher = String.raw`(text, platform) => {
  const mac = platform.startsWith("Mac");
  const normalize = text => text.normalize(mac ? "NFD" : "NFC");

  function compile(line) {
    const seen = new Set();
    let pattern = normalize(line);
    for (;;) {
      const prefix = ["!", "(?i)", "(?d)"].find(p => pattern.startsWith(p));
      if (!prefix || seen.has(prefix)) break;
      seen.add(prefix);
      pattern = pattern.slice(prefix.length);
    }
    if (!pattern || line.startsWith("#include") || line.startsWith("#escape")) {
      return { line, status: "Unknown" };
    }
    const fold = mac || seen.has("(?i)");
    if (fold) pattern = pattern.toLowerCase();
    if (pattern.endsWith("/")) pattern += "**";
    const rooted = pattern.startsWith("/");
    if (rooted) pattern = pattern.slice(1);
    else if (pattern.startsWith("**/")) pattern = pattern.slice(3);
    // The pinned calmh/glob PrefixSuffix matcher permits overlapping literals
    // at the root, e.g. c/**/x.log matches c/x.log but not z/c/x.log.
    const pair = /^([^*?\\]+)\*\*([^*?\\]+)$/.exec(pattern);
    const tokens = pattern.match(/\\.|\*\*|./gu) || [];
    if (tokens.some(t => t === "[" || t === "{" || t === "\\")) {
      return { line, status: "Unknown" };
    }
    return {
      line, status: seen.has("!") ? "Included" : "Ignored",
      matches(path) {
        const name = fold ? path.toLowerCase() : path;
        if (pair && name.startsWith(pair[1]) && name.endsWith(pair[2])) return true;
        const chars = Array.from(name);
        let offsets = new Set([0]);
        if (!rooted) chars.forEach((c, i) => { if (c === "/") offsets.add(i + 1); });
        for (const token of tokens) {
          if (!offsets.size) return false;
          if (token === "*" || token === "**") {
            // Set iteration visits newly added offsets too.
            for (const i of offsets) {
              if (i < chars.length && (token === "**" || chars[i] !== "/")) offsets.add(i + 1);
            }
          } else {
            const next = new Set();
            for (const i of offsets) {
              if (i >= chars.length) continue;
              if (token === "?" ? chars[i] !== "/" : chars[i] === token.replace(/^\\/, "")) next.add(i + 1);
            }
            offsets = next;
          }
        }
        for (const i of offsets) if (i === chars.length || chars[i] === "/") return true;
        return false;
      }
    };
  }

  const rules = text.split("\n").map(line => line.trim())
    .filter(line => line && !line.startsWith("//")).map(compile);
  return path => {
    const name = normalize(path);
    const rule = rules.find(r => !r.matches || r.matches(name));
    return { status: rule?.status || "Included", line: rule?.line || "No match" };
  };
}`;

export const ignoreScript = String.raw`(() => {
  const matcher = ${ignoreMatcher};
  const $ = window.jQuery;
  $(document).on("shown.bs.tab", '#editFolder a[href="#folder-ignores"]', () => {
    const editor = $('#folder-ignores textarea[name="ignoresText"]');
    if (!editor.length || $("#sync-test-paths").length) return;
    const tester = $('<div><hr><label for="sync-test-paths">Test ignores</label>' +
      '<textarea id="sync-test-paths" rows="3" class="form-control" spellcheck="false" ' +
      'placeholder="Paste relative paths, one per line"></textarea>' +
      '<div role="status" class="help-block"></div></div>');
    editor.parent().after(tester);
    const paths = tester.find("textarea");
    const results = tester.find('[role="status"]');
    function render() {
      results.empty();
      if (!paths.val()) return;
      const match = matcher(editor.val(), navigator.platform);
      const table = $('<table class="table table-condensed" style="overflow-wrap:anywhere"><thead><tr>' +
        '<th>Path</th><th>Result</th><th>First matching rule</th></tr></thead><tbody></tbody></table>');
      const body = table.find("tbody");
      for (const path of paths.val().split("\n").filter(Boolean)) {
        const { status, line } = match(path);
        const color = status === "Unknown" ? "warning" : status === "Ignored" ? "default" : "success";
        const row = $("<tr>").appendTo(body);
        $("<td>").text(path).appendTo(row);
        $("<td>").append($("<span>").addClass("label label-" + color).text(status)).appendTo(row);
        $("<td>").text(line).appendTo(row);
      }
      results.append(table);
    }
    paths.on("input", render);
    editor.on("input.syncTest", render);
    $("#editFolder").one("hidden.bs.modal", () => {
      editor.off("input.syncTest", render);
      tester.remove();
    });
  });
})();`;
