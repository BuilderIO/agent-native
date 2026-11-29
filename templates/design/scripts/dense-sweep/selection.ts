import { chromium, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { credentials } from "./credentials.ts";

const origin = "http://127.0.0.1:9444";
const id = process.env.DENSE_ID!;
const out = process.env.DENSE_OUT!;
const browser = await chromium.launch({ channel: "chromium", headless: false });
const context = await browser.newContext({
  viewport: { width:1280, height:720 }, deviceScaleFactor:2, storageState:process.env.DENSE_STATE,
});
const page = await context.newPage();
page.setDefaultTimeout(30_000);
const proof: Record<string, unknown> = { base: "9c5a6730a18fb05847a032fd13aa79b0092a5379", chromium:browser.version() };
const trials: Record<string, unknown>[] = [];
proof.trials=trials;
const snap = async () => writeFile(join(out, "selection.json"), JSON.stringify(proof,null,2));
const save = async (name: string) => page.screenshot({path:join(out,name + ".png"),timeout:15000}).catch(e=>console.error(name,String(e).slice(0,180)));
try {
  const stored=await fetch(origin+"/_agent-native/actions/get-design?id="+id,{headers:credentials()});
  if (!stored.ok) throw new Error("get-design "+stored.status);
  const design=await stored.json();
  const files=design.files.filter((f: {filename: string})=>/^screen-\d{4}\.html$/.test(f.filename));
  const counts=files.map((f: {filename:string, content:string})=>({name:f.filename,items: (f.content.match(/<p\b/g)||[]).length,sections:(f.content.match(/<section\b/g)||[]).length,bytes:Buffer.byteLength(f.content)}));
  proof.source=counts;
  if(files.length!==10 || counts.some((f:{items:number,sections:number})=>f.items!==4900||f.sections!==100)) throw new Error("wrong source geometry");
  await snap();
  await page.addInitScript(() => {
    if(window.top!==window) return;
    const w=window as typeof window & { __denseEvents:unknown[] };
    w.__denseEvents=[];
    window.addEventListener("message",event=>{
      if(event.data?.type!=="element-select" && event.data?.type!=="element-hover") return;
      const frame=[...document.querySelectorAll<HTMLIFrameElement>("iframe[data-design-preview-iframe]")].find(f=>f.contentWindow===event.source);
      const payload=event.data.payload;
      if(frame) w.__denseEvents.push({type:event.data.type,clear:payload===null,sourceId:payload?.sourceId,tag:payload?.tagName,text:payload?.textContent,filename:frame.closest("[data-screen-shell]")?.querySelector("[data-frame-title]")?.getAttribute("title"),at:performance.now()});
    });
  });
  const started=performance.now();
  await page.goto(origin+"/design/"+id,{waitUntil:"domcontentloaded",timeout:180000});
  const tree=page.getByRole("tree",{name:"Layers"});
  for(const index of [1,5,10]) {
    const run:Record<string,unknown>={screen:index};
    trials.push(run);
    try {
      const suffix=String(index).padStart(4,"0");
      const filename="screen-"+suffix+".html";
      const file=files.find((f:{filename:string})=>f.filename===filename);
      const actualFrame=page.locator('iframe[data-design-preview-iframe][data-screen-iframe-id="'+file.id+'"]');
      await page.keyboard.press("Escape");
      const collapse=page.locator('[data-layers-panel-action="collapse"]:not(:disabled)');
      if(await collapse.count()) await collapse.click();
      const row=tree.getByRole("button",{name:"Screen "+suffix,exact:true});
      await row.click({timeout:120000});
      await page.evaluate(()=>(document.activeElement as HTMLElement|null)?.blur());
      await page.keyboard.press("Shift+2");
      const frame=actualFrame.contentFrame();
      await frame.locator('[data-agent-native-edit-overlay="shield"]').first().waitFor({state:"attached",timeout:90000});
      const target=frame.locator("section.s").first().locator("p.c").nth(24);
      const targetText="Item "+index+".0.24 lorem ipsum dolor";
      await expect(target).toHaveText(targetText);
      await page.keyboard.press("Escape");
      const data=await target.evaluate(el=>({id:el.getAttribute("data-agent-native-node-id"), count:document.querySelectorAll("section.s, section.s > p.c").length}));
      if(data.count!==5000) throw new Error("wrong mounted screen contents");
      const outlines = async (candidate:typeof target, kind:string) => candidate.evaluate((element,which)=>{
        const overlay=element.ownerDocument.querySelector<HTMLElement>(`[data-agent-native-edit-overlay="${which}"]`);
        if(!overlay || getComputedStyle(overlay).display==="none") return false;
        const a=element.getBoundingClientRect(), b=overlay.getBoundingClientRect();
        return [a.x-b.x,a.y-b.y,a.width-b.width,a.height-b.height].every(delta=>Math.abs(delta)<1.1);
      },kind);
      const startedHover=await page.evaluate(()=>performance.now());
      await page.keyboard.down("Control");
      await target.hover({force:true});
      await expect.poll(()=>outlines(target,"highlight"),{timeout:20000}).toBe(true);
      const hover=await page.waitForFunction(({file,id,at})=>(window as any).__denseEvents.find((e:any)=>e.type==="element-hover"&&e.at>=at&&e.filename===file&&e.sourceId===id),{file:filename,id:data.id,at:startedHover},{timeout:20000});
      run.hover=await hover.jsonValue();
      await page.keyboard.up("Control");
      const input=await page.evaluate(()=>performance.now());
      run.inputAtMs=input;
      await target.click({modifiers:["Control"],force:true,timeout:45000});
      const confirmation=await page.waitForFunction(({file,id,text,input})=>(window as typeof window & {__denseEvents:{sourceId?:string,type:string,tag:string,filename:string,text?:string,at:number}[]}).__denseEvents.find(e=>e.type==="element-select"&&e.at>=input&&e.filename===file&&e.tag==="p"&&(id?e.sourceId===id:e.text===text)),{file:filename,id:data.id,text:targetText,input},{timeout:30000});
      run.event=await confirmation.jsonValue();
      await expect(page.getByRole("button",{name:"Typography details"})).toBeVisible({timeout:30000});
      run.confirmedMs=await page.evaluate(()=>performance.now());
      run.confirmedAfterNavigationMs=Math.round(performance.now()-started);
      run.mountedCount=data.count;
      run.expectedText=targetText;
      run.mountedSourceId=data.id;
      const next=frame.locator("section.s").first().locator("p.c").nth(25);
      await expect(next).toHaveText("Item "+index+".0.25 lorem ipsum dolor");
      const initialRow = tree.getByRole("treeitem",{selected:true}).locator("[data-layer-row-button]").first();
      const layerText = async ()=>(await initialRow.textContent())?.trim();
      const originalLabel = await layerText();
      if(!originalLabel?.includes("Item "+index+".0.24")) throw Error("Wrong layer after pointer: "+originalLabel);
      const beforeFocus=await page.evaluate(()=>document.activeElement?.outerHTML.slice(0,140));
      await page.keyboard.press("Tab");

      run.pointerTab={beforeFocus,selected:await layerText(),afterFocus:await page.evaluate(()=>document.activeElement?.outerHTML.slice(0,140))};
      await expect.poll(layerText,{timeout:10000}).toContain("Item "+index+".0.25");
      run.pointerTabLabel=await layerText();
      await page.keyboard.press("Shift+Tab");
      await expect.poll(layerText,{timeout:10000}).toBe(originalLabel);
      run.pointerShiftTabLabel=await layerText();
      const originButton=tree.getByRole("button",{name:/./}).filter({hasText:"Item "+index+".0.24"}).first();
      await originButton.click();
      await expect.poll(layerText).toBe(originalLabel);
      await page.keyboard.press("Tab");
      await expect.poll(layerText,{timeout:20000}).toContain("Item "+index+".0.25");
      run.tabLabel=await layerText();
      run.tab=await next.getAttribute("data-agent-native-node-id");
      // Use the selected Layers row to get the source identity the host resolved.
      // CSS pseudo-hover is scoped out by testing a complete class token.
      const selectedRow = tree.getByRole("treeitem",{selected:true}).locator("[data-layer-row-button]").first();
      const nextHostId = await selectedRow.getAttribute("data-layer-node-id");
      if(!nextHostId) throw Error("Missing selected Layers row after Tab");
      await page.keyboard.down("Control");
      await target.hover({force:true});
      await expect.poll(()=>outlines(target,"highlight"),{timeout:20000}).toBe(true);
      const highlighted=tree.locator('[data-layer-row-content]').filter({has: page.locator('[data-layer-row-button]')});
      const highlightedIds = async () => highlighted.evaluateAll(rows => rows.filter(row=>row.classList.contains("bg-[var(--design-editor-layer-hover-color)]")).map(row=>row.querySelector("[data-layer-row-button]")?.getAttribute("data-layer-node-id")));
      await expect.poll(highlightedIds,{timeout:20000}).toHaveLength(1);
      run.hostHover=(await highlightedIds())[0];
      const preHoverId=await originButton.getAttribute("data-layer-node-id");
      if(run.hostHover!==preHoverId) throw Error("Host hovered wrong layer");
      if(run.hostHover===nextHostId) throw Error("Layers highlighted the selected sibling");
      await page.keyboard.up("Control");
      const beforeLeave=await page.evaluate(()=>performance.now());
      await page.getByRole("button",{name:"Typography details"}).hover();
      await page.waitForFunction(({file,at})=>(window as any).__denseEvents.some((e:any)=>e.type==="element-hover" && e.filename===file && e.clear && e.at>=at),{file:filename,at:beforeLeave},{timeout:20000});
      await expect.poll(highlightedIds,{timeout:20000}).toEqual([]);
      run.clearConfirmed=true;
      await page.keyboard.press("Shift+Tab");
      await expect.poll(layerText,{timeout:20000}).toBe(originalLabel);
      run.shiftTab=data.id;
      await expect.poll(()=>selectedRow.getAttribute("data-layer-node-id"),{timeout:20000}).toBe(run.hostHover);
      if(run.tab===run.shiftTab) throw Error("Sibling selection did not change");
      const search=page.locator('[data-layers-panel-action="search"]');
      const collapseButton=page.locator('[data-layers-panel-action="collapse"]');
      await search.focus();
      await page.keyboard.press("Tab");
      await expect(collapseButton).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(search).toBeFocused();
      await expect.poll(layerText).toBe(originalLabel);
      run.controls="Search → collapse → search";
      run.ok=true;
      if(index===1) await save("first-source-selection");
    } catch(error) {
      run.error=String(error).slice(0,1500);
      run.diagnostics=await page.evaluate(()=> ({
        title:document.title, selected:document.querySelector('[role="treeitem"][aria-selected="true"] [data-layer-row-button]')?.textContent,focused:document.activeElement?.outerHTML.slice(0,160), rows:[...document.querySelectorAll("[data-layer-row-button]")].slice(0,18).map(n=>n.textContent?.slice(0,80)),frames:[...document.querySelectorAll("[data-screen-shell] iframe")].map(n=>({live:n.hasAttribute("data-design-preview-iframe"),id:n.getAttribute("data-screen-iframe-id")})), events:(window as typeof window & {__denseEvents:unknown[]}).__denseEvents.slice(-6)
      })).catch(e=>({error:String(e)}));
      await save("selection-failed-"+index);
    } finally { await snap(); console.log(JSON.stringify(run)); }
  }
  if(trials.some(r=>!r.ok)) process.exitCode=1;
} catch(error){proof.error=String(error);console.error(proof.error);process.exitCode=1;}
finally {await snap();await browser.close();}
