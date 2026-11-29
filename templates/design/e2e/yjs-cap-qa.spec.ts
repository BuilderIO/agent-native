import {writeFile} from "node:fs/promises";
import {expect,test} from "./rails";

const html='<!doctype html><html><head></head><body style="margin:0"><div data-agent-native-node-id="history-box" data-agent-native-layer-name="History width" style="position:absolute;left:40px;top:70px;width:120px;height:120px;background:blue">History width</div><p data-agent-native-node-id="history-peer" style="position:absolute;left:250px;top:90px">Peer text</p></body></html>';
test("real single-screen source history",async({app,page})=>{
 test.setTimeout(540_000);
 const id=await app.seed(html); const file=app.screenIds.get("index.html");if(!file)throw Error("missing fixture screen");
 const snapshot=()=>page.evaluate(()=>(window as any).__liveHistoryProbe?.() ?? null);
 const samples:any[]=[];
 const mark=async(name:string)=>{const data=await snapshot();const item={name,url:new URL(page.url()).search,...data};samples.push(item);console.log("HISTORY",JSON.stringify(item));await writeFile(process.env.DENSE_OUT+"/history.json",JSON.stringify(samples));return data};
 await page.goto(process.env.APP_URL+"/design/"+id+"?editorView=single&screen="+file,{waitUntil:"domcontentloaded"});
 await expect.poll(snapshot,{timeout:45_000}).toBeTruthy();
 await mark("open");const preview=page.locator('iframe[data-design-preview-iframe]').last().contentFrame();
 await preview.locator('[data-agent-native-edit-overlay="shield"]').waitFor({state:"attached",timeout:45000});
 await preview.locator('[data-agent-native-node-id="history-box"]').click({force:true,modifiers:["Control"]});const input=page.locator('input[aria-label="W size in pixels"]');await expect(input).toHaveValue("120");await mark("selected");
 for(let i=1;i<=56;i++){
   await input.fill(String(120+i));await input.press("Enter");
   await expect.poll(async()=>(await snapshot())?.sourceWidth,{timeout:10_000}).toBe((120+i)+"px");
   if([1,2,25,49,50,51,56].includes(i))await mark("edit-"+i);
   await page.waitForTimeout(850);
 }
 await app.settled();await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur()});await mark("saved");
 const key=async(cmd:string)=>{await page.keyboard.press("Control+"+cmd);};
 for (let i=1;i<=58;i++){
   const before=await snapshot();await key("z");
   if(before.undo>0)await expect.poll(async()=>(await snapshot())?.sourceWidth,{timeout:8000}).not.toBe(before.sourceWidth);
   if([1,49,50,51,55,56,57,58].includes(i)) await mark("undo-"+i);
 }
 for (let i=1;i<=58;i++){
   const before=await snapshot();await key("Shift+z");
   if(before.redo>0)await expect.poll(async()=>(await snapshot())?.sourceWidth,{timeout:8000}).not.toBe(before.sourceWidth);
   if([1,49,50,51,55,56,57,58].includes(i))await mark("redo-"+i);
 }
 await app.settled();await mark("final");
});
