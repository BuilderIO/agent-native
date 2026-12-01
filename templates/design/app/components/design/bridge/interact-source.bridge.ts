(function () {
  interface SourceMapJson {
    sourceRoot?: unknown;
    sources?: unknown;
    sourcesContent?: unknown;
  }
  interface ModuleMap {
    mapUrl: string;
    sourceRoot: string;
    sources: unknown[];
    sourcesContent: unknown[];
  }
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

  function decodeInlineMap(ref: string): SourceMapJson {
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

  function readMap(moduleUrl: string): Promise<ModuleMap | null> {
    return fetch(moduleUrl, { credentials: "same-origin" })
      .then(function (response) {
        if (!response.ok) throw new Error("module " + response.status);
        return response.text();
      })
      .then(function (text) {
        var found = /\/\/[#@] sourceMappingURL=(\S+)\s*$/.exec(text);
        var ref = found ? found[1] : undefined;
        if (!ref) return null;
        if (ref.indexOf("data:") === 0) return decodeInlineMap(ref);
        return fetch(new URL(ref, moduleUrl).href, {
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
    maps: ModuleMap[];
    scanned: number;
    failed: number;
  }> {
    var urls = loadedModuleUrls();
    var maps: ModuleMap[] = [];
    var failed = 0;
    var next = 0;
    function worker(): Promise<void> {
      var url = urls[next];
      if (url === undefined) return Promise.resolve();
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
    void collect().then(function (result) {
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
