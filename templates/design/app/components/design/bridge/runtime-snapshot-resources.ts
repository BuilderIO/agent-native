import { restoreCanvasImageUrls } from "../../../../shared/canvas-image-url";
import {
  canvasImageOrigin,
  resolveExportImageSource,
} from "../../../../shared/export-image-source";
import { itemAt } from "../../../../shared/item-at";
import { parseSrcset } from "../../../../shared/srcset";

export type InlinedRuntimeSnapshot = {
  html: string;
  complete: boolean;
  errorCode?: "export_too_large" | "export_resources_unavailable";
};

export async function inlineRuntimeSnapshotResources(
  html: string,
  maxSerializedRequestBytes?: number,
): Promise<InlinedRuntimeSnapshot> {
  var resourceAbortController = new AbortController();
  var resourceSignal = resourceAbortController.signal;
  var resourceState = { timedOut: false, budgetExceeded: false };
  var resourceTimeoutSignal = AbortSignal.timeout(15_000);
  resourceTimeoutSignal.addEventListener(
    "abort",
    function () {
      resourceState.timedOut = true;
      resourceAbortController.abort();
    },
    { once: true },
  );
  var parsed = new DOMParser().parseFromString(
    restoreCanvasImageUrls(html, canvasImageOrigin(document)),
    "text/html",
  );
  var resourceData = new Map<string, string>();
  var resourceRequests = new Map<string, Promise<string | null>>();
  var totalBytes = 0;
  var maxResourceBytes = 4_000_000;
  var maxTotalBytes = 8_000_000;
  var failures = (
    parsed.documentElement.getAttribute(
      "data-agent-native-export-resource-failures",
    ) || ""
  )
    .split(",")
    .filter(Boolean);
  var complete = failures.length === 0;

  function markFailure(reason: string): void {
    complete = false;
    if (!failures.includes(reason)) failures.push(reason);
  }

  async function readBoundedBody(response: Response): Promise<Blob | null> {
    if (!response.body) return new Blob([]);
    var reader = response.body.getReader();
    var chunks: BlobPart[] = [];
    var resourceBytes = 0;
    try {
      for (;;) {
        var result = await reader.read();
        if (result.done) break;
        var chunk = result.value;
        if (
          resourceBytes + chunk.byteLength > maxResourceBytes ||
          totalBytes + chunk.byteLength > maxTotalBytes
        ) {
          resourceState.budgetExceeded = true;
          markFailure("export-resource-size-limit");
          try {
            await reader.cancel();
          } catch {
            markFailure("resource-cancel");
          }
          resourceAbortController.abort();
          return null;
        }
        resourceBytes += chunk.byteLength;
        totalBytes += chunk.byteLength;
        chunks.push(
          chunk.buffer.slice(
            chunk.byteOffset,
            chunk.byteOffset + chunk.byteLength,
          ) as ArrayBuffer,
        );
      }
    } finally {
      reader.releaseLock();
    }
    return new Blob(chunks, {
      type: response.headers.get("content-type") || "",
    });
  }

  function cssCodeMask(css: string): Uint8Array {
    var mask = new Uint8Array(css.length);
    for (var index = 0; index < css.length; index += 1) {
      var character = css[index];
      if (character === "/" && css[index + 1] === "*") {
        var commentEnd = css.indexOf("*/", index + 2);
        index = commentEnd < 0 ? css.length : commentEnd + 1;
      } else if (character === "'" || character === '"') {
        var quote = character;
        for (index += 1; index < css.length; index += 1) {
          if (css[index] === "\\") index += 1;
          else if (css[index] === quote) break;
        }
      } else if (character === "\\") {
        index += 1;
      } else {
        mask[index] = 1;
      }
    }
    return mask;
  }

  function cssNameCharacter(character: string | undefined): boolean {
    return !!character && /[\w-\\]/.test(character);
  }

  function findCssUrlTokens(
    css: string,
  ): Array<{ start: number; end: number; value: string }> {
    var codeMask = cssCodeMask(css);
    var tokens: Array<{ start: number; end: number; value: string }> = [];
    for (var index = 0; index < css.length; index += 1) {
      if (
        !codeMask[index] ||
        css.slice(index, index + 3).toLowerCase() !== "url" ||
        cssNameCharacter(css[index - 1]) ||
        css[index + 3] !== "("
      ) {
        continue;
      }
      var quote = "";
      var end = -1;
      for (var cursor = index + 4; cursor < css.length; cursor += 1) {
        var character = css[cursor];
        if (character === "/" && css[cursor + 1] === "*") {
          var commentEnd = css.indexOf("*/", cursor + 2);
          if (commentEnd < 0) break;
          cursor = commentEnd + 1;
        } else if (quote) {
          if (character === "\\") cursor += 1;
          else if (character === quote) quote = "";
        } else if (character === "'" || character === '"') {
          quote = character;
        } else if (character === "\\") {
          cursor += 1;
        } else if (character === ")") {
          end = cursor + 1;
          break;
        }
      }
      if (end < 0) continue;
      var value = css.slice(index + 4, end - 1).trim();
      if (value.startsWith("'") || value.startsWith('"')) {
        var valueQuote = value[0];
        var valueEnd = -1;
        for (var valueIndex = 1; valueIndex < value.length; valueIndex += 1) {
          if (value[valueIndex] === "\\") valueIndex += 1;
          else if (value[valueIndex] === valueQuote) {
            valueEnd = valueIndex;
            break;
          }
        }
        if (valueEnd < 0 || value.slice(valueEnd + 1).trim()) continue;
        value = value.slice(1, valueEnd);
      } else {
        value = value.replace(/\/\*[\s\S]*?\*\//g, "").trim();
      }
      if (value) tokens.push({ start: index, end: end, value: value });
      index = end - 1;
    }
    return tokens;
  }

  async function resourceDataUrl(
    rawUrl: string,
    baseUrl: string,
  ): Promise<string | null> {
    var url: URL;
    try {
      url = new URL(rawUrl, baseUrl);
    } catch {
      markFailure("resource-url-invalid");
      return null;
    }
    if (url.protocol === "data:" || rawUrl.startsWith("#")) return rawUrl;
    if (
      url.protocol !== "http:" &&
      url.protocol !== "https:" &&
      url.protocol !== "blob:"
    ) {
      markFailure("resource-protocol-unsupported");
      return null;
    }
    var resourceKind = /\.(?:woff2?|ttf|otf)(?:$|\?)/i.test(url.pathname)
      ? "font"
      : /\.(?:png|jpe?g|gif|webp|avif|svg)(?:$|\?)/i.test(url.pathname)
        ? "image"
        : /\.css(?:$|\?)/i.test(url.pathname)
          ? "stylesheet"
          : "other";
    var fragment = url.hash;
    url.hash = "";
    var key = url.href;
    var cached = resourceData.get(key);
    if (cached) return cached + fragment;
    var pendingRequest = resourceRequests.get(key);
    if (!pendingRequest) {
      pendingRequest = (async function () {
        try {
          var response = await fetch(key, {
            credentials: "same-origin",
            signal: resourceSignal,
          });
          if (!response.ok) throw new Error("resource unavailable");
          var body = await readBoundedBody(response);
          if (!body) return null;
          var blob: Blob = body;
          var dataUrl: string = await new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onload = function () {
              resolve(typeof reader.result === "string" ? reader.result : "");
            };
            reader.onerror = function () {
              reject(reader.error || new Error("resource encoding failed"));
            };
            reader.readAsDataURL(blob);
          });
          if (!dataUrl) throw new Error("resource encoding failed");
          return dataUrl;
        } catch {
          markFailure(
            resourceState.timedOut
              ? "resource-timeout"
              : resourceState.budgetExceeded
                ? "export-resource-size-limit"
                : "resource-fetch-" + resourceKind,
          );
          return null;
        }
      })();
      resourceRequests.set(key, pendingRequest);
    }
    try {
      var dataUrl = await pendingRequest;
      if (!dataUrl) return null;
      resourceData.set(key, dataUrl);
      return dataUrl + fragment;
    } finally {
      if (resourceRequests.get(key) === pendingRequest)
        resourceRequests.delete(key);
    }
  }

  async function inlineCssUrls(css: string, baseUrl: string): Promise<string> {
    var matches = findCssUrlTokens(css);
    var resourceGroups = new Map<string, string>();
    var resourceKeys: Array<string | null> = [];
    var resourceFragments: string[] = [];
    for (var urlToken of matches) {
      var rawUrl = urlToken.value;
      if (
        !rawUrl ||
        rawUrl.startsWith("#") ||
        /^(?:data|about):/i.test(rawUrl)
      ) {
        resourceKeys.push(null);
        resourceFragments.push("");
        continue;
      }
      try {
        var resourceUrl = new URL(rawUrl, baseUrl);
        var fragment = resourceUrl.hash;
        resourceUrl.hash = "";
        var key = resourceUrl.href;
        resourceGroups.set(key, key);
        resourceKeys.push(key);
        resourceFragments.push(fragment);
      } catch {
        var invalidKey = "invalid:" + rawUrl;
        resourceGroups.set(invalidKey, rawUrl);
        resourceKeys.push(invalidKey);
        resourceFragments.push("");
      }
    }
    var resourceEntries = Array.from(resourceGroups.entries());
    var resourceResults = new Map<string, string | null>();
    var nextResourceIndex = 0;
    var resourceWorkers = Array.from(
      { length: Math.min(4, resourceEntries.length) },
      async function () {
        while (nextResourceIndex < resourceEntries.length) {
          var entry = itemAt(resourceEntries, nextResourceIndex++);
          if (!entry) break;
          resourceResults.set(
            entry[0],
            await resourceDataUrl(entry[1], baseUrl),
          );
        }
      },
    );
    await Promise.all(resourceWorkers);
    var replacements = matches.map(function (_match, index) {
      var key = resourceKeys[index];
      if (!key) return null;
      var dataUrl = resourceResults.get(key);
      return dataUrl ? { dataUrl: dataUrl + resourceFragments[index] } : null;
    });
    var result = "";
    var cursor = 0;
    for (var index = 0; index < matches.length; index += 1) {
      var match = itemAt(matches, index);
      if (!match) break;
      var replacement = replacements[index];
      result += css.slice(cursor, match.start);
      result += replacement
        ? 'url("' + replacement.dataUrl + '")'
        : css.slice(match.start, match.end);
      cursor = match.end;
    }
    return result + css.slice(cursor);
  }

  async function inlineStylesheet(
    css: string,
    baseUrl: string,
    importedFrom: string[],
    depth: number,
  ): Promise<string> {
    if (depth > 8) {
      markFailure("stylesheet-import-depth");
      return css;
    }
    var codeMask = cssCodeMask(css);
    var importExpression =
      /@import\s+(?:url\(\s*)?(['"]?)([^'")\s]+)\1\s*\)?\s*([^;]*);/gi;
    var imports = Array.from(css.matchAll(importExpression)).filter(
      function (match) {
        var start = match.index;
        return codeMask[start] === 1 && !cssNameCharacter(css[start - 1]);
      },
    );
    if (imports.length === 0) return inlineCssUrls(css, baseUrl);

    var result = "";
    var cursor = 0;
    for (var importMatch of imports) {
      var start = importMatch.index;
      result += css.slice(cursor, start);
      var rawUrl = String(importMatch[2] || "").trim();
      if (!rawUrl || /^(?:data|about):/i.test(rawUrl)) {
        result += importMatch[0];
        cursor = start + importMatch[0].length;
        continue;
      }
      try {
        var importedUrl = new URL(rawUrl, baseUrl);
        importedUrl.hash = "";
        if (importedFrom.indexOf(importedUrl.href) !== -1) {
          throw new Error("cyclic stylesheet import");
        }
        var importedResponse = await fetch(importedUrl.href, {
          credentials: "same-origin",
          signal: resourceSignal,
        });
        if (!importedResponse.ok) throw new Error("stylesheet unavailable");
        var importedBlob = await readBoundedBody(importedResponse);
        if (!importedBlob) {
          result += importMatch[0];
          cursor = start + importMatch[0].length;
          continue;
        }
        var importedCss = await inlineStylesheet(
          await importedBlob.text(),
          importedUrl.href,
          importedFrom.concat(importedUrl.href),
          depth + 1,
        );
        var importedDataUrl: string = await new Promise(
          function (resolve, reject) {
            var reader = new FileReader();
            reader.onload = function () {
              resolve(typeof reader.result === "string" ? reader.result : "");
            };
            reader.onerror = function () {
              reject(reader.error || new Error("stylesheet encoding failed"));
            };
            reader.readAsDataURL(
              new Blob([importedCss], { type: "text/css;charset=utf-8" }),
            );
          },
        );
        if (!importedDataUrl) throw new Error("stylesheet encoding failed");
        var importQualifier = String(importMatch[3] || "").trim();
        result +=
          '@import url("' +
          importedDataUrl +
          '")' +
          (importQualifier ? " " + importQualifier : "") +
          ";";
      } catch {
        markFailure(
          resourceState.timedOut
            ? "resource-timeout"
            : resourceState.budgetExceeded
              ? "export-resource-size-limit"
              : "stylesheet-import",
        );
        result += importMatch[0];
      }
      cursor = start + importMatch[0].length;
    }
    result += css.slice(cursor);
    return inlineCssUrls(result, baseUrl);
  }

  var externalStylesheets = Array.from(
    parsed.querySelectorAll<HTMLLinkElement>("link[rel~='stylesheet']"),
  );
  for (var link of externalStylesheets) {
    var replacementStyle = parsed.createElement("style");
    if (link.media) replacementStyle.media = link.media;
    if (link.title) replacementStyle.title = link.title;
    try {
      var sheetUrl = new URL(link.getAttribute("href") || "", document.baseURI);
      var sheetResponse = await fetch(sheetUrl.href, {
        credentials: "same-origin",
        signal: resourceSignal,
      });
      if (!sheetResponse.ok) throw new Error("stylesheet unavailable");
      var sheetBlob = await readBoundedBody(sheetResponse);
      if (!sheetBlob) {
        link.replaceWith(replacementStyle);
        continue;
      }
      replacementStyle.textContent = await inlineStylesheet(
        await sheetBlob.text(),
        sheetUrl.href,
        [sheetUrl.href],
        0,
      );
    } catch {
      markFailure(
        resourceState.timedOut
          ? "resource-timeout"
          : resourceState.budgetExceeded
            ? "export-resource-size-limit"
            : "stylesheet-link",
      );
    }
    link.replaceWith(replacementStyle);
  }

  var styledNodes = Array.from(
    parsed.querySelectorAll<HTMLElement>("[style], style"),
  );
  for (var styledNode of styledNodes) {
    if (styledNode.localName === "style") {
      var stylesheetBaseUrl =
        styledNode.getAttribute("data-agent-native-stylesheet-base") ||
        document.baseURI;
      styledNode.removeAttribute("data-agent-native-stylesheet-base");
      styledNode.textContent = await inlineStylesheet(
        styledNode.textContent || "",
        stylesheetBaseUrl,
        [],
        0,
      );
    } else {
      styledNode.setAttribute(
        "style",
        await inlineCssUrls(
          styledNode.getAttribute("style") || "",
          document.baseURI,
        ),
      );
    }
  }

  var imageNodes = Array.from(
    parsed.querySelectorAll<HTMLElement>(
      "img[src], img[data-agent-native-export-image-natural-width], image[href], image[xlink\\:href]",
    ),
  );
  for (var image of imageNodes) {
    var markedResponsiveImage =
      image.localName === "img" &&
      image.hasAttribute("data-agent-native-export-image-natural-width");
    var responsiveSrcset =
      markedResponsiveImage && !image.hasAttribute("src")
        ? parseSrcset(image.getAttribute("srcset") || "")[0]
        : null;
    var attribute = responsiveSrcset
      ? "srcset"
      : image.hasAttribute("src")
        ? "src"
        : image.hasAttribute("href")
          ? "href"
          : "xlink:href";
    var source = responsiveSrcset
      ? responsiveSrcset.url
      : image.getAttribute(attribute);
    if (!source) {
      if (markedResponsiveImage) markFailure("image-unavailable");
      continue;
    }
    var dataSource = /^(?:data|about):/i.test(source)
      ? source
      : await resourceDataUrl(source, document.baseURI);
    if (dataSource) {
      image.setAttribute(
        attribute,
        responsiveSrcset
          ? `${dataSource} ${responsiveSrcset.descriptor}`
          : dataSource,
      );
    } else markFailure("image-fetch");
    if (image.localName === "img") {
      try {
        if (dataSource) {
          await resolveExportImageSource(image, dataSource, resourceSignal);
        }
      } catch {
        markFailure(
          resourceState.timedOut ? "resource-timeout" : "image-unavailable",
        );
      }
    }
  }

  var tooLarge = failures.includes("export-resource-size-limit");
  var outputHtml = "<!doctype html>" + parsed.documentElement.outerHTML;
  if (maxSerializedRequestBytes !== undefined) {
    var requestBody = JSON.stringify({
      html: outputHtml,
      width: Number.MAX_SAFE_INTEGER,
      height: Number.MAX_SAFE_INTEGER,
      scale: 4,
    });
    tooLarge =
      tooLarge ||
      new TextEncoder().encode(requestBody).byteLength >
        maxSerializedRequestBytes;
    if (tooLarge && !failures.includes("export-request-size-limit")) {
      failures.push("export-request-size-limit");
      complete = false;
    }
  }

  if (!complete) {
    parsed.documentElement.setAttribute(
      "data-agent-native-export-resource-failures",
      failures.join(","),
    );
    outputHtml = "<!doctype html>" + parsed.documentElement.outerHTML;
  }
  return {
    html: outputHtml,
    complete: complete,
    ...(!complete
      ? {
          errorCode: tooLarge
            ? ("export_too_large" as const)
            : ("export_resources_unavailable" as const),
        }
      : {}),
  };
}
