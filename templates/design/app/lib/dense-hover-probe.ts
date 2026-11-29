interface HoverRow { totalMs?:number; at:number; clear:boolean; fields:number; tag?:string; steps: Array<[string,number]> }
declare global { interface Window { __denseHoverRows?: HoverRow[] } }
let current: HoverRow|undefined;
let last = 0;
export function startHover(entry:number, payload: {tagName?:string}|null) {
  if (!window.__denseHoverRows || window.__denseHoverRows.length >= 160) return;
  current={at:entry,clear:payload===null,fields:payload?Object.keys(payload).length:0,tag:payload?.tagName,steps:[]};
  last=entry;
  hoverStep("message→callback");
}
export function hoverStep(label:string) { if(!current)return;const t=performance.now();current.steps.push([label,Number((t-last).toFixed(3))]);last=t; }
export function finishHover(){if(!current)return;hoverStep("callback→return");current.totalMs=Number((last-current.at).toFixed(3));window.__denseHoverRows?.push(current);current=undefined;}
