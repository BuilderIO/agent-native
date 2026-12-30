// @effect-diagnostics nodeBuiltinImport:off -- Match bundled guest assets to their launch revision.
import * as NodeCrypto from "node:crypto";

import type { LocalWebMod } from "./types.ts";

// A tag alone doesn't show whether the current revision ran. Stamp the script
// after it executes and check the stylesheet in the document's computed style.
export function modRevision({ script, style }: LocalWebMod) {
  return NodeCrypto.hash("sha256", JSON.stringify([script, style]));
}

export function trackedAssets(mods: readonly LocalWebMod[]) {
  return mods.map((mod) => {
    // Custom source must be served byte-for-byte. Its revision is on the
    // gateway response, never appended to the user's executable or stylesheet.
    if (mod.id === "custom") return mod;
    const stamp = modRevision(mod);
    return {
      ...mod,
      ...(mod.script && {
        script:
          mod.script +
          '\n;if (document.currentScript) document.currentScript.dataset.anLoaded = "' +
          stamp +
          '";',
      }),
      ...(mod.style && {
        style: mod.style + "\n:root { --an-loaded-" + stamp + ": yes; }",
      }),
    };
  });
}

export function loadedAssets(mods: readonly LocalWebMod[]) {
  const assets = mods.map((mod) => ({
    id: mod.id,
    js: !!mod.script,
    css: !!mod.style,
    stamp: modRevision(mod),
  }));
  return `${JSON.stringify(assets)}.filter(({ id, js, css, stamp }) => {
    const script = js && document.querySelector('script[src="/__local-web/' + id + '.js"]');
    if (id === "custom") {
      const loaded = (url, kind) => url && performance.getEntriesByName(url, "resource").some(entry =>
        entry.initiatorType === kind && entry.responseStatus === 200 &&
        entry.serverTiming.some(metric => metric.name === "mod" && metric.description === stamp));
      const link = css && document.querySelector('link[href="/__local-web/custom.css"]');
      return (!js || loaded(script?.src, "script")) && (!css || (link?.sheet && loaded(link.href, "link")));
    }
    return (!js || script?.dataset.anLoaded === stamp) &&
      (!css || getComputedStyle(document.documentElement).getPropertyValue('--an-loaded-' + stamp).trim() === "yes");
  }).map(mod => mod.id)`;
}
