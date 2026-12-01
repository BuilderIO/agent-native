/**
 * Interact source bridge — answers the Code panel's request for the source of
 * the files the running page has loaded. A dev server serves each module with
 * a source map that carries the original text (inline or as a `.map` file), so
 * the files come from the app itself and are never stale.
 *
 * Protocol (parent → iframe):
 *
 *   { type: 'agent-native:list-source-files', requestId: number }
 *
 * Protocol (iframe → parent):
 *
 *   { type: 'agent-native:source-files', requestId, scanned, failed,
 *     maps: [{ mapUrl, sourceRoot, sources, sourcesContent }] }
 *
 * Rules:
 *   • No import/require of any module (DOM globals only).
 *   • No references to outer/module scope (the code runs inside an iframe).
 *   • Wrap everything in a self-executing IIFE.
 */
(function () {
  var REQUEST = "agent-native:list-source-files";
  var REPLY = "agent-native:source-files";
  var MAX_SCRIPTS = 400;
  var CONCURRENCY = 8;
  var MODULE_PATH = /\.(m?[jt]sx?)$/;

  function loadedModuleUrls(): string[] {
    var urls: string[] = [];
    performance.getEntriesByType("resource").forEach(function (entry) {
      if (!URL.canParse(entry.name)) return;
      var url = new URL(entry.name);
      url.hash = "";
      if (url.origin !== window.location.origin) return;
      if (!MODULE_PATH.test(url.pathname)) return;
      if (urls.indexOf(url.href) < 0) urls.push(url.href);
    });
    return urls.slice(0, MAX_SCRIPTS);
  }

  function decodeInlineMap(ref: string): any {
    var comma = ref.indexOf(",");
    var payload = ref.slice(comma + 1);
    if (/;base64$/.test(ref.slice(0, comma))) {
      var bytes = Uint8Array.from(atob(payload), function (char) {
        return char.charCodeAt(0);
      });
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    return JSON.parse(decodeURIComponent(payload));
  }

  function readMap(moduleUrl: string): Promise<any> {
    return fetch(moduleUrl, { credentials: "same-origin" })
      .then(function (response) {
        if (!response.ok) throw new Error("module " + response.status);
        return response.text();
      })
      .then(function (text) {
        var found = /\/\/[#@] sourceMappingURL=(\S+)\s*$/.exec(text);
        if (!found) return null;
        if (found[1].indexOf("data:") === 0) return decodeInlineMap(found[1]);
        return fetch(new URL(found[1], moduleUrl).href, {
          credentials: "same-origin",
        }).then(function (response) {
          if (!response.ok) throw new Error("map " + response.status);
          return response.json();
        });
      })
      .then(function (map) {
        if (!map || !Array.isArray(map.sources)) return null;
        if (!Array.isArray(map.sourcesContent)) return null;
        return {
          mapUrl: moduleUrl,
          sourceRoot: typeof map.sourceRoot === "string" ? map.sourceRoot : "",
          sources: map.sources,
          sourcesContent: map.sourcesContent,
        };
      });
  }

  function collect(): Promise<{
    maps: any[];
    scanned: number;
    failed: number;
  }> {
    var urls = loadedModuleUrls();
    var maps: any[] = [];
    var failed = 0;
    var next = 0;
    function worker(): Promise<void> {
      if (next >= urls.length) return Promise.resolve();
      var url = urls[next];
      next += 1;
      return readMap(url)
        .then(function (map) {
          if (map) maps.push(map);
        })
        .catch(function () {
          failed += 1;
        })
        .then(worker);
    }
    var workers: Promise<void>[] = [];
    for (var index = 0; index < CONCURRENCY; index += 1) {
      workers.push(worker());
    }
    return Promise.all(workers).then(function () {
      return { maps: maps, scanned: urls.length, failed: failed };
    });
  }

  window.addEventListener("message", function (event: MessageEvent) {
    var data = event.data;
    if (event.source !== window.parent || !data || data.type !== REQUEST)
      return;
    if (event.origin.indexOf("http") !== 0) return;
    var origin = event.origin;
    collect().then(function (result) {
      window.parent.postMessage(
        {
          type: REPLY,
          requestId: data.requestId,
          maps: result.maps,
          scanned: result.scanned,
          failed: result.failed,
        },
        origin,
      );
    });
  });
})();
