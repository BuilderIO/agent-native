import { randomUUID } from 'node:crypto';
import { expect,test,styleOf } from './rails';
import type {Page} from '@playwright/test';
const html='<html><body><div data-agent-native-node-id="history-box" data-agent-native-layer-name="History width" style="width:120px;height:120px;left:30px;top:30px;position:absolute">History width</div></body></html>';
const base=process.env.APP_URL;
function path(d:string,f:string){return base+'/design/'+d+'?editorView=single&screen='+f;}
async function select(page:Page,file:string){
 let h=0x811c9dc5;for(const c of file+':data:history-box')h=Math.imul(h^c.charCodeAt(0),0x01000193);
 const row=page.locator('[data-layer-row-button][data-layer-node-id="html:'+(h>>>0).toString(36)+'"]');
 await row.click();const target=page.locator('input[aria-label="W size in pixels"]');await expect(target).toBeVisible();return target;
}
const width=(page:Page)=>page.evaluate(()=>(window as any).__liveHistoryProbe?.()?.sourceWidth);
async function setWidth(page:Page,input:any,n:number){await input.fill(String(n));await input.press('Enter');await expect.poll(()=>width(page)).toBe(n+'px');}
test('persist bursts, flush unmount, switch file and send pagehide keepalive',async({page,app})=>{
 test.setTimeout(210_000); const key='save-lifecycle-'+randomUUID();
 await page.addInitScript(k=>{
  const inst=crypto.randomUUID();(window as any).__docInstance=inst;let eventName="";let explicitAttempt:{file:string,rev:number}|null=null;
  function mark(kind:string,file?:string,rev?:number,extra?:any){const a=JSON.parse(localStorage.getItem(k+"-all")??"[]");
   a.push({inst,kind,file,rev,clock:Date.now(),event:(window.event as Event|undefined)?.type,visibility:document.visibilityState,lastLifecycle:eventName,...extra});localStorage.setItem(k+"-all",JSON.stringify(a));};
  (window as any).__saveTrace=(kind:string,file:string,rev:number)=>{mark(kind,file,rev);if(kind==="explicit-keepalive")explicitAttempt={file,rev};};
  window.addEventListener("pagehide",()=>{eventName="pagehide";mark("pagehide");},{capture:true});
  window.addEventListener("beforeunload",()=>{eventName="beforeunload";mark("beforeunload");},{capture:true});
  document.addEventListener("visibilitychange",()=>{eventName="visibilitychange";mark("visibilitychange");},{capture:true});
  const fetch=window.fetch;
  window.fetch=function(input,opts){if(opts?.keepalive&&String(input).includes('/actions/update-file')&&typeof opts.body==='string'){
    const o=JSON.parse(opts.body),w=/width:\s*(\d+)px/.exec(o.content??'')?.[1],r=JSON.parse(localStorage.getItem(k)??'[]');
    const normalized=JSON.stringify(Object.entries(o).sort(([a],[b])=>a.localeCompare(b)));let hash=2166136261;for(const c of normalized)hash=Math.imul(hash^c.charCodeAt(0),16777619);
    mark("fetch",o.id,o.operationRevision,{width:w,shape:Object.keys(o).join(","),bodyHash:(hash>>>0).toString(16)});r.push({duringPagehide:eventName==="pagehide"||eventName==="visibilitychange",file:o.id,revision:o.operationRevision,expectedActor:typeof o.expectedActorEmail==='string',width:w});localStorage.setItem(k,JSON.stringify(r));
    if(w==="144"&&["pagehide","visibilitychange"].includes(eventName)){
       const isExplicit=explicitAttempt?.file===o.id&&explicitAttempt?.rev===o.operationRevision;
       explicitAttempt=null;mark(isExplicit?"FAULT-explicit-request-rejected":"FAULT-hidden-request-rejected",o.id,o.operationRevision,{width:w});return Promise.reject(new TypeError("Disposable exit-write transport interruption"));}explicitAttempt=null;
  }return fetch.call(this,input,opts);};},key);
 const a=await app.seed(html,{title:'History lifecycle A'}),fa=app.screenIds.get('index.html')!;const b=await app.seed(html,{title:'History lifecycle B'}),fb=app.screenIds.get('index.html')!;
 const saved=async d=>styleOf((await app.savedNodes(d)).get('history-box')).width;
 const writes:any[]=[];page.on('response',r=>{if(!r.url().includes('/actions/update-file')||r.request().method()!=='POST')return;const p=r.request().postDataJSON();writes.push({file:p.id,width:/width:\s*(\d+)px/.exec(p.content??'')?.[1],status:r.status(),expectedActor:typeof p.expectedActorEmail==='string'});});
 await page.goto(path(a,fa));let input=await select(page,fa);await expect(input).toHaveValue('120');await app.settled();
 for (let i=1;i<=6;i++){await setWidth(page,input,120+i);await page.waitForTimeout(850);}
 await app.settled();await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur()});
 for(const [shortcut,target] of [['Control+z','120px'],['Control+Shift+z','126px']]){
   const start=writes.length;for(let i=0;i<6;i++)await page.keyboard.press(shortcut);
   await expect.poll(()=>width(page)).toBe(target);await expect.poll(()=>saved(a)).toBe(target);await app.settled();
   const batch=writes.slice(start).filter(q=>q.file===fa);console.log('BURST',shortcut,JSON.stringify(batch));expect(batch.length).toBe(1);expect(batch[0]).toMatchObject({status:200,expectedActor:true});
 }
 const instance=await page.evaluate(()=>(window as any).__docInstance);await setWidth(page,input,137);const link=page.getByRole('link',{name:/what.s new/i});await link.click();await expect(page).toHaveURL(/settings\/whats-new/);const nextInstance=await page.evaluate(()=>(window as any).__docInstance);expect(nextInstance).toBe(instance);await expect.poll(()=>saved(a)).toBe('137px');console.log('UNMOUNT',await saved(a),'same document',instance===nextInstance);
 await page.goto(path(a,fa));input=await select(page,fa);await setWidth(page,input,144);await page.goto(path(b,fb));await expect.poll(()=>width(page)).toBe('120px');
 await page.waitForTimeout(1800);await expect.poll(()=>saved(b)).toBe('120px');const first=await saved(a);
 const journal=()=>page.evaluate(id=>new Promise<any[]>((resolve,reject)=>{const req=indexedDB.open("agent-native-design-save-outbox");req.onsuccess=()=>{const db=req.result;const read=db.transaction("entries").objectStore("entries").getAll();read.onsuccess=()=>{db.close();resolve(read.result.filter(x=>x.resourceId===id).map(x=>({width:/width:\s*(\d+)px/.exec(x.payload.content)?.[1],rev:x.operationRevision,bound:typeof x.payload.expectedActorEmail==="string"})));};read.onerror=()=>reject(read.error);};req.onerror=()=>reject(req.error);}),fa);
 const entries=await journal();const tr=await page.evaluate(k=>JSON.parse(localStorage.getItem(k+"-all")??"[]"),key);const sent=tr.filter(e=>e.file===fa&&e.lastLifecycle&&["explicit-keepalive","FAULT-explicit-request-rejected","normal-save-start","normal-send","fetch"].includes(e.kind));console.log('FALLBACK-CLOSED',JSON.stringify({first,entries,sent}));expect(sent.filter(e=>e.kind==="FAULT-explicit-request-rejected")).toHaveLength(1);
 expect(first).toBe("137px");expect(entries).toContainEqual(expect.objectContaining({width:"144",bound:true}));
 await page.goto(path(a,fa));await expect.poll(()=>saved(a),{timeout:60000}).toBe("144px");await expect.poll(journal,{timeout:30000}).toEqual([]);console.log('FALLBACK-REOPENED','144px; outbox empty');await page.goto(path(b,fb));await expect.poll(()=>width(page)).toBe("120px");
 input=await select(page,fb);await setWidth(page,input,155);await page.reload();await expect.poll(()=>width(page)).toBe('155px');await expect.poll(()=>saved(b)).toBe('155px');const hides=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)??'[]'),key);const trace=await page.evaluate(k=>JSON.parse(localStorage.getItem(k+"-all")??"[]"),key);const unloading=trace.filter(e=>e.lastLifecycle!=="");console.log("CALLTREE",JSON.stringify(unloading));console.log('PAGEHIDE',JSON.stringify(hides.filter(q=>q.duringPagehide)));expect(hides).toEqual(expect.arrayContaining([expect.objectContaining({file:fb,width:'155',expectedActor:true,duringPagehide:true})]));
});
