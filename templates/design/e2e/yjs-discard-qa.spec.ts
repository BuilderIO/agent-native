import {expandAllLayers} from "./helpers";
import {writeFile} from "node:fs/promises";
import {expect,test,styleOf} from "./rails";
import {randomUUID} from "node:crypto";

const html='<!doctype html><html><head></head><body style="margin:0"><div data-agent-native-node-id="history-box" data-agent-native-layer-name="History width" style="position:absolute;left:40px;top:70px;width:120px;height:120px;background:blue">History width</div><p data-agent-native-node-id="history-peer" data-agent-native-layer-name="Peer text" style="position:absolute;left:250px;top:90px;width:64px">Peer text</p></body></html>';
test("real single-screen discard history",async({app,page,browser})=>{
 test.setTimeout(540_000);
 const id=await app.seed(html); const file=app.screenIds.get("index.html");if(!file)throw Error("missing fixture screen");
 const scopedRow=(owner:typeof page,node:string)=>{
   let h=0x811c9dc5;for(const c of file+":data:"+node)h=Math.imul(h^c.charCodeAt(0),0x01000193);
   const rowId="html:"+(h>>>0).toString(36);
   return owner.locator('[data-layer-row-button][data-layer-node-id="'+rowId+'"]');
 };
 const snapshot=()=>page.evaluate(()=>(window as any).__liveHistoryProbe?.() ?? null);
 const samples:any[]=[];
 const mark=async(name:string)=>{const data=await snapshot();const item={scenario:"discard",name,url:new URL(page.url()).search,...data};samples.push(item);console.log("HISTORY",JSON.stringify(item));await writeFile(process.env.DENSE_OUT+"/history-discard.json",JSON.stringify(samples));return data};
 await page.goto(process.env.APP_URL+"/design/"+id+"?editorView=single&screen="+file,{waitUntil:"domcontentloaded"});
 await expect.poll(snapshot,{timeout:45_000}).toBeTruthy();
 page.on("console",msg=>{if(msg.type()==="error")console.log("BROWSERERROR",msg.text().slice(0,220));});
 console.log("ENTRY",await page.locator("[data-layer-row-button]").allTextContents(),await page.getByRole("tree",{name:"Layers"}).count());
 await mark("open");await expect(scopedRow(page,"history-box")).toHaveText("History width");
 await scopedRow(page,"history-box").click();
 const input=page.locator('input[aria-label="W size in pixels"]');await expect(input).toHaveValue("120");await mark("selected");
 for(let i=1;i<=56;i++){
   await input.fill(String(120+i));await input.press("Enter");
   await expect.poll(async()=>(await snapshot())?.sourceWidth,{timeout:10_000}).toBe((120+i)+"px");
   if([1,2,25,49,50,51,56].includes(i))await mark("edit-"+i);
   await page.waitForTimeout(850);
 }
 await app.settled();await mark("saved");
 await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur()});
 const key=async(cmd:string)=>{await page.keyboard.press("Control+"+cmd);};

 for(let cycle=0;cycle<3;cycle++) {
   for(let step=1;step<=15;step++) {
     const before=await snapshot();await key("z");
     await expect.poll(async()=>(await snapshot())?.sourceWidth).not.toBe(before.sourceWidth);
   }
   await mark("cycle-"+cycle+"-before-discard");
   await input.fill(String(200+cycle*20));await input.press("Enter");
   await expect.poll(async()=>(await snapshot())?.sourceWidth).toBe((200+cycle*20)+"px");
   await mark("cycle-"+cycle+"-redo-discarded");
   for(let step=1;step<=14;step++) {
     await page.waitForTimeout(850);
     await input.fill(String(200+cycle*20+step));await input.press("Enter");
     await expect.poll(async()=>(await snapshot())?.sourceWidth).toBe((200+cycle*20+step)+"px");
   }
   await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur()});
   await app.settled();await mark("cycle-"+cycle+"-end");
 }
 const saved=await app.savedNodes(id);expect(styleOf(saved.get("history-box")).width).toBe("254px");
});
