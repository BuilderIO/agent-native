export const STALE_CHUNK_RELOAD_AT_KEY = "__agentNativeStaleChunkReloadAt";
export const STALE_CHUNK_RELOAD_COOLDOWN_MS = 10_000;
export const STALE_CHUNK_NAVIGATING_AT_KEY =
  "__agentNativeStaleChunkNavigatingAt";
export const CHUNK_RECOVERY_QUERY_PARAM = "__agentNativeChunkRecovery";
export const CHUNK_RECOVERY_QUERY_VALUE = "1";
export const CHUNK_RECOVERY_CACHE_BUSTER_PARAM =
  "__agentNativeChunkRecoveryRequest";
export const CHUNK_RECOVERY_PATH_SUFFIX = "/__agent-native-chunk-recovery";
export const CHUNK_RECOVERY_ORIGINAL_HASH_PARAM =
  "__agentNativeRecoveryOriginalHash";
// The address a click or router navigation is loading, kept on the window so the
// inline bootstrap can recover to it rather than to the page still showing.
export const INTENDED_NAVIGATION_KEY = "__agentNativeIntendedNavigation";
export const INTENDED_NAVIGATION_MAX_AGE_MS = 15_000;
export const OFFLINE_RETRY_KEY = "__agentNativeChunkOfflineRetry";
export const OFFLINE_RETRY_LISTENING_KEY =
  "__agentNativeChunkOfflineRetryListening";
export const ROUTE_WARMUP_PRELOAD_ATTRIBUTE = "data-agent-native-route-warmup";
// Set by embedApp's transplant path, which runs the app document inside the MCP
// host's sandbox frame. There, every recovery URL is on the host's origin, so
// recovery can only navigate the frame to a page the host blocks.
export const EXTERNAL_EMBED_WINDOW_KEY = "__AGENT_NATIVE_EXTERNAL_EMBED";
// Where recovery records that it gave up. The inline bootstrap writes it too, so
// a failure before the client bundle loads is still reported once it does.
export const STALE_CHUNK_EXHAUSTED_KEY =
  "__agentNativeStaleChunkRecoveryExhausted";
/**
 * Fired on `window` the first time a stale chunk could not be recovered by a
 * reload. The shared noise rules drop the raw dynamic-import failure because
 * recovery handles it; this is the one signal that it did not, so a deploy whose
 * chunks are gone for everyone stays visible.
 */
export const STALE_CHUNK_RECOVERY_EXHAUSTED_EVENT =
  "agent-native:stale-chunk-recovery-exhausted";

export function isLegacyChunkRecoveryRequest(url: URL): boolean {
  const values = url.searchParams.getAll(CHUNK_RECOVERY_QUERY_PARAM);
  return values.length === 1 && values[0] === CHUNK_RECOVERY_QUERY_VALUE;
}

// Only the app's own module files count as stale chunks. A content blocker
// stopping a cross-origin module script, such as an analytics beacon a CDN
// injects, would otherwise send every page load through recovery, or report a
// false exhaustion inside an MCP App embed. The app's files are on the page's
// origin, or in an embed on the app origin embedApp records, because the embed
// document runs on the host's. Inline module scripts have no src and are the
// app's own.
//
// A stylesheet counts only while the document loads, and only from the build's
// assets directory: another same-origin stylesheet that is always missing would
// send every page load through recovery. The page is still readable without it,
// so recovery first checks that the fresh page loads, and a page that is itself
// the result of recovery never tries again.
export const ROUTE_CHUNK_RECOVERY_BOOTSTRAP_SCRIPT = `(()=>{
const queryParam=${JSON.stringify(CHUNK_RECOVERY_QUERY_PARAM)};
const queryValue=${JSON.stringify(CHUNK_RECOVERY_QUERY_VALUE)};
const cacheBusterParam=${JSON.stringify(CHUNK_RECOVERY_CACHE_BUSTER_PARAM)};
const pathSuffix=${JSON.stringify(CHUNK_RECOVERY_PATH_SUFFIX)};
const originalHashParam=${JSON.stringify(CHUNK_RECOVERY_ORIGINAL_HASH_PARAM)};
const reloadKey=${JSON.stringify(STALE_CHUNK_RELOAD_AT_KEY)};
const navigatingKey=${JSON.stringify(STALE_CHUNK_NAVIGATING_AT_KEY)};
const warmupAttr=${JSON.stringify(ROUTE_WARMUP_PRELOAD_ATTRIBUTE)};
const externalEmbedKey=${JSON.stringify(EXTERNAL_EMBED_WINDOW_KEY)};
const offlineKey=${JSON.stringify(OFFLINE_RETRY_KEY)};
const offlineListeningKey=${JSON.stringify(OFFLINE_RETRY_LISTENING_KEY)};
const exhaustedKey=${JSON.stringify(STALE_CHUNK_EXHAUSTED_KEY)};
const exhaustedEvent=${JSON.stringify(STALE_CHUNK_RECOVERY_EXHAUSTED_EVENT)};
const intendedKey=${JSON.stringify(INTENDED_NAVIGATION_KEY)};
const startedAt=new URL(location.href);
const startedOnRecovery=startedAt.pathname.endsWith(pathSuffix)||startedAt.pathname.endsWith(pathSuffix+"/")||startedAt.searchParams.get(queryParam)===queryValue;
document.addEventListener("error",event=>{
const target=event.target;
const tag=target?.tagName?.toUpperCase();
const failedModuleScript=tag==="SCRIPT"&&target.type?.toLowerCase()==="module";
const failedModulePreload=tag==="LINK"&&/(?:^|\\s)modulepreload(?:\\s|$)/i.test(target.getAttribute?.("rel")||target.rel||"")&&!target.hasAttribute?.(warmupAttr);
const failedStylesheet=!startedOnRecovery&&tag==="LINK"&&/(?:^|\\s)stylesheet(?:\\s|$)/i.test(target.getAttribute?.("rel")||target.rel||"")&&/\\/assets\\/[^?#]+\\.css(?:[?#]|$)/.test(target.href||"")&&document.readyState!=="complete";
if(!failedModuleScript&&!failedModulePreload&&!failedStylesheet||/AgentNativeDesktop/i.test(navigator.userAgent))return;
let url=new URL(location.href);
const embed=window[externalEmbedKey];
const failedUrl=String((failedModuleScript?target.src:target.href)||"");
const isOwn=origin=>typeof origin==="string"&&origin!==""&&failedUrl.startsWith(origin+"/");
if(failedUrl&&!isOwn(url.origin)&&!isOwn(embed&&embed.origin))return;
if(embed){
if(!window[exhaustedKey]){
const detail={reason:"external-embed"};
window[exhaustedKey]=detail;
if(typeof window.dispatchEvent==="function"&&typeof CustomEvent==="function")window.dispatchEvent(new CustomEvent(exhaustedEvent,{detail}));
}
return;
}
if(/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$/.test(location.hostname))return;
if(url.pathname.endsWith(pathSuffix)||url.pathname.endsWith(pathSuffix+"/")||url.searchParams.get(queryParam)===queryValue)return;
if(navigator.onLine===false){
if(!window[offlineKey])window[offlineKey]={href:url.href,from:location.href,at:Date.now()};
if(!window[offlineListeningKey]){
window[offlineListeningKey]=true;
window.addEventListener("online",()=>{
const pending=window[offlineKey];
delete window[offlineKey];
if(!pending||location.href!==pending.from)return;
if(pending.href.split("#")[0]===location.href.split("#")[0])location.reload();
else location.assign(pending.href);
});
}
return;
}
const now=Date.now();
const intended=window[intendedKey];
const pendingNav=!failedStylesheet&&intended&&now-intended.at<=${INTENDED_NAVIGATION_MAX_AGE_MS}&&intended.href!==location.href?intended:null;
if(pendingNav)url=new URL(pendingNav.href);
// A click made since the last reload is a new attempt, not a reload loop.
const cooling=last=>last>0&&now-last<=${STALE_CHUNK_RELOAD_COOLDOWN_MS}&&!(pendingNav&&pendingNav.clickedAt>last);
let last=Number(window[reloadKey])||0;
try{
last=Math.max(last,Number(sessionStorage.getItem(reloadKey))||0);
if(cooling(last))return;
sessionStorage.setItem(reloadKey,String(now));
}catch{
last=Number(window[reloadKey])||0;
if(cooling(last))return;
}
window[reloadKey]=now;
window[navigatingKey]=now;
const originalHash=url.hash;
const trailingSlash=url.pathname.endsWith("/")?"/":"";
const routePath=trailingSlash?url.pathname.slice(0,-1):url.pathname;
url.pathname=(routePath==="/"?"":routePath)+pathSuffix+trailingSlash;
url.searchParams.delete(queryParam);
url.searchParams.delete(cacheBusterParam);
const recoveryHash=new URLSearchParams();
recoveryHash.set(cacheBusterParam,now.toString(36));
recoveryHash.set(originalHashParam,originalHash);
url.hash=recoveryHash.toString();
if(failedStylesheet){
const from=location.href;
event.stopImmediatePropagation();
fetch(url.href,{cache:"no-store"}).then(response=>{
if(response.ok&&location.href===from)location.replace(url.href);
else delete window[navigatingKey];
}).catch(()=>{delete window[navigatingKey];});
return;
}
try{location.assign(url.href);}catch(error){delete window[navigatingKey];throw error;}
event.stopImmediatePropagation();
},true);
})();`;
