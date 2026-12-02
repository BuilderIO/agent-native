(function () {
  interface SourceMapJson {
    sourceRoot?: unknown;
    sources?: unknown;
    sourcesContent?: unknown;
  }
  interface ModuleMap {
    mapUrl: string;
    sourceRoot: string;
    sources: string[];
    sourcesContent: string[];
  }
  var REQUEST = "agent-native:list-source-files";
  var REPLY = "agent-native:source-files";
  var MAX_SCRIPTS = 400;
  var CONCURRENCY = 8;
  var MAX_FILE_BYTES = 200000;
  var MAX_TOTAL_BYTES = 4000000;
  var MODULE_PATH = /\.(m?[jt]sx?)$/;
  var script = document.currentScript;
  var HOST_ORIGIN = script ? script.getAttribute("data-host-origin") || "" : "";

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

  function ownSources(
    moduleUrl: string,
    map: SourceMapJson,
  ): { module: ModuleMap | null; dropped: boolean } {
    var sources = map.sources;
    var contents = map.sourcesContent;
    if (!Array.isArray(sources) || !Array.isArray(contents)) {
      return { module: null, dropped: false };
    }
    var kept: ModuleMap = {
      mapUrl: moduleUrl,
      sourceRoot: typeof map.sourceRoot === "string" ? map.sourceRoot : "",
      sources: [],
      sourcesContent: [],
    };
    var dropped = false;
    var contentList: unknown[] = contents;
    sources.forEach(function (source: unknown, index: number) {
      var content: unknown = contentList[index];
      if (typeof source !== "string" || typeof content !== "string") return;
      if (source.indexOf("node_modules/") >= 0) return;
      if (content.length > MAX_FILE_BYTES) {
        dropped = true;
        return;
      }
      kept.sources.push(source);
      kept.sourcesContent.push(content);
    });
    return { module: kept.sources.length > 0 ? kept : null, dropped: dropped };
  }

  function readMap(
    moduleUrl: string,
  ): Promise<{ module: ModuleMap | null; dropped: boolean }> {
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
        return map
          ? ownSources(moduleUrl, map)
          : { module: null, dropped: false };
      });
  }

  function collect(): Promise<{
    maps: ModuleMap[];
    scanned: number;
    failed: number;
    truncated: boolean;
  }> {
    var urls = loadedModuleUrls();
    var scanned = urls.length;
    var maps: ModuleMap[] = [];
    var failed = 0;
    var truncated = false;
    var totalBytes = 0;
    function worker(): Promise<void> {
      var url = urls.shift();
      if (url === undefined) return Promise.resolve();
      return readMap(url)
        .then(function (result) {
          if (result.dropped) truncated = true;
          var module = result.module;
          if (!module) return;
          var bytes = module.sourcesContent.reduce(function (sum, content) {
            return sum + content.length;
          }, 0);
          if (totalBytes + bytes > MAX_TOTAL_BYTES) {
            truncated = true;
            return;
          }
          totalBytes += bytes;
          maps.push(module);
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
      return {
        maps: maps,
        scanned: scanned,
        failed: failed,
        truncated: truncated || scanned >= MAX_SCRIPTS,
      };
    });
  }

  window.addEventListener("message", function (event: MessageEvent) {
    var data = event.data;
    if (event.source !== window.parent || !data || data.type !== REQUEST)
      return;
    if (!HOST_ORIGIN || event.origin !== HOST_ORIGIN) return;
    void collect().then(function (result) {
      window.parent.postMessage(
        {
          type: REPLY,
          requestId: data.requestId,
          maps: result.maps,
          scanned: result.scanned,
          failed: result.failed,
          truncated: result.truncated,
        },
        HOST_ORIGIN,
      );
    });
  });
})();
