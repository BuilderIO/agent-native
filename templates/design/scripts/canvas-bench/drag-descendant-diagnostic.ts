import type { Page } from "@playwright/test";
import { appendFileSync } from "node:fs";

const traceDir = process.env.RUNNER_TEMP + "/runtime-budget";
const save = (name: string, row: unknown) =>
  appendFileSync(traceDir + "/" + name + ".ndjson", JSON.stringify(row) + "\n");
const safeURL = (url: string) =>
  /^https?:\/\/127\.0\.0\.1:9444\/assets\/[\w.-]+\.js$/.test(url)
    ? url.split("/").pop()
    : url?.startsWith("about:") ? url : "inline-or-design";

export async function installGeometryProbe(page: Page, run: number) {
  await page.exposeBinding("recordGeometry", (_source, value) =>
    save("geometry", { run, ...value }),
  );
  await page.addInitScript(() => {
    if (window === window.top) return;
    const safeStack = () =>
      (new Error().stack ?? "").split("\n").slice(2, 12).map((line) => {
        const fn = line.match(/^\s*at\s+([\w.$<>]+)\s*\(/)?.[1] ?? "anonymous";
        const pos = line.match(/:(\d+):(\d+)\)?$/);
        const asset = line.match(/\/assets\/([\w.-]+\.js)/)?.[1];
        return {fn, file: asset ?? "document", line: pos?.[1], col: pos?.[2]};
      });
    const wrap = (prototype: object, key: string) => {
      const desc = Object.getOwnPropertyDescriptor(prototype, key);
      if (!desc?.configurable) return;
      const type = desc.value ? "value" : "get";
      const original = desc[type];
      if (typeof original !== "function") return;
      Object.defineProperty(prototype, key, { ...desc, [type]: function(this: Element, ...args: unknown[]) {
        const start = performance.now();
        const value = Reflect.apply(original, this, args);
        const duration = performance.now() - start;
        if (duration >= 3) {
          const current = document.currentScript;
          const owner = current ? [...current.attributes].map(a=>a.name).filter(n=>/^data-(agent|design|screen|bridge|native)[a-z-]{1,60}$/.test(n)) : [];
          const stack = safeStack();
          const scope = document.defaultView?.frameElement;
          const kind = scope?.hasAttribute("data-design-preview-iframe") ? "editor" : scope?.hasAttribute("data-screen-static-preview") ? "static" : "other";
          void (window as unknown as {recordGeometry(v:unknown):Promise<void>}).recordGeometry({
            start: performance.timeOrigin + start, duration, method:key, stack, kind, owner,
            stage:document.readyState, tag: /^[A-Z0-9-]{1,16}$/.test(this?.tagName) ? this.tagName : undefined,
            scripts:document.scripts.length,
          });
        }
        return value;
      }});
    };
    for (const method of ["getBoundingClientRect","getClientRects","clientWidth","clientHeight","scrollHeight","scrollWidth","getAnimations"]) wrap(Element.prototype,method);
    for (const method of ["offsetWidth","offsetHeight","offsetLeft","offsetTop","offsetParent","innerText"]) wrap(HTMLElement.prototype,method);
    for (const method of ["getBoundingClientRect","getClientRects"]) wrap(Range.prototype,method);
    for (const method of ["open","write","close","elementFromPoint","elementsFromPoint"]) wrap(Document.prototype,method);
    wrap(SVGGraphicsElement.prototype,"getBBox");
    wrap(window,"getComputedStyle");
  });
}

export async function startDragTrace(page:Page, leg:string) {
  const s = await page.context().newCDPSession(page);
  const rows: any[]=[];
  const frame = (f:any) => ({fn: f.functionName, line:f.lineNumber, col:f.columnNumber, file:safeURL(f.url??"")});
  s.on("Tracing.dataCollected",({value})=>{
    for(const e of value){
      if(e.name === "ProfileChunk"){
        const data=e.args?.data??{};
        const profile=data.cpuProfile??{};
        rows.push({name:e.name,id:e.id,pid:e.pid,tid:e.tid,ts:e.ts, nodes:profile.nodes?.map((n:any)=>({id:n.id,parent:n.parent,frame:frame(n.callFrame)})),samples:profile.samples,us:data.timeDeltas});
        continue;
      }
      if(e.name==="Profile") {rows.push({name:e.name,ts:e.ts,pid:e.pid,tid:e.tid,id:e.id,start:e.args?.data?.startTime});continue;}
      if(!["RunTask","EvaluateScript","FunctionCall","Layout","UpdateLayoutTree","RecalculateStyles","ParseHTML","EventDispatch","FireAnimationFrame","TimerFire","RunMicrotasks","v8.compile","ResourceFinish"].includes(e.name))continue;
      if(e.dur<2000)continue;
      const b=e.args?.beginData??e.args?.data??{};
      rows.push({name:e.name,ts:e.ts,dur:e.dur,pid:e.pid,tid:e.tid,frame:b.frame,lines:Array.isArray(b.stackTrace) ? b.stackTrace.slice(0,12).map(frame) : undefined, line:b.lineNumber,col:b.columnNumber,fn:b.functionName,file:safeURL(b.url??b.scriptName??""),nodes:b.dirtyObjects,total:b.totalObjects,elementCount:b.elementCount,event:b.type});
    }
  });
  await s.send("Tracing.start",{categories:"devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.stack,v8,disabled-by-default-v8.cpu_profiler",options:"sampling-frequency=1000"});
  return async ()=>{
    const done=new Promise<void>(resolve=>s.once("Tracing.tracingComplete",()=>resolve()));
    await s.send("Tracing.end"); await done;
    save("timeline",{leg, rows});
    await s.detach();
  };
}
