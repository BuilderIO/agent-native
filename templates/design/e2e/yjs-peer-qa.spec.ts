import {expandAllLayers} from "./helpers";
import {writeFile} from "node:fs/promises";
import {expect,test,styleOf} from "./rails";
import {randomUUID} from "node:crypto";

const html='<!doctype html><html><head></head><body style="margin:0"><div data-agent-native-node-id="history-box" data-agent-native-layer-name="History width" style="position:absolute;left:40px;top:70px;width:120px;height:120px;background:blue">History width</div><p data-agent-native-node-id="history-peer" data-agent-native-layer-name="Peer text" style="position:absolute;left:250px;top:90px;width:64px">Peer text</p></body></html>';
test("real single-screen peer history",async({app,page,browser})=>{
 test.setTimeout(540_000);
 const id=await app.seed(html); const file=app.screenIds.get("index.html");if(!file)throw Error("missing fixture screen");
 const scopedRow=(owner:typeof page,node:string)=>{
   let h=0x811c9dc5;for(const c of file+":data:"+node)h=Math.imul(h^c.charCodeAt(0),0x01000193);
   const rowId="html:"+(h>>>0).toString(36);
   return owner.locator('[data-layer-row-button][data-layer-node-id="'+rowId+'"]');
 };
 const snapshot=()=>page.evaluate(()=>(window as any).__liveHistoryProbe?.() ?? null);
 const samples:any[]=[];
 const mark=async(name:string)=>{const data=await snapshot();const item={scenario:"peer",name,url:new URL(page.url()).search,...data};samples.push(item);console.log("HISTORY",JSON.stringify(item));await writeFile(process.env.DENSE_OUT+"/history-peer.json",JSON.stringify(samples));return data};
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
 const ctx=await browser.newContext({baseURL:process.env.APP_URL,storageState:await page.context().storageState(), viewport:{width:1280,height:720}});
 try {
   const other=await ctx.newPage();await other.goto(page.url());const peerSnap=()=>other.evaluate(()=>(window as any).__liveHistoryProbe?.() ?? null);
   await expect.poll(async()=>(await peerSnap())?.sourceWidth,{timeout:45000}).toBe("176px");
   expect((await peerSnap()).clientId).not.toBe((await snapshot()).clientId);
   
   await scopedRow(other,"history-peer").click();
   const peerInput=other.locator('input[aria-label="W size in pixels"]');await expect(peerInput).toHaveValue("64");
   await peerInput.fill("211");await peerInput.press("Enter");await expect.poll(async()=>(await peerSnap())?.peerWidth).toBe("211px");
   await expect.poll(async()=>(await snapshot())?.peerWidth,{timeout:30000}).toBe("211px");
   await expect.poll(async()=>styleOf((await app.savedNodes(id)).get("history-peer")).width,{timeout:30000}).toBe("211px");
   console.log("PEER_CLIENT", (await peerSnap()).clientId,"OWNER_CLIENT",(await snapshot()).clientId);
   await mark("independent-editor-committed");
 } finally {await ctx.close();}
 await page.bringToFront();await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur()});
 const key=async(cmd:string)=>{await page.keyboard.press("Control+"+cmd);};
 const savedWidth=async()=>styleOf((await app.savedNodes(id)).get("history-box")).width;
 const big="Long label "+("large fixture text ".repeat(2048)).trim();
 await scopedRow(page,"history-box").dblclick();const field=page.getByRole("textbox",{name:"Rename layer"});await field.fill(big);await field.press("Enter");await expect.poll(async()=>(await snapshot()).labelChars).toBe(big.length);await app.settled();await mark("large-name");
 await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur()});await key("z");await expect.poll(async()=>(await snapshot()).labelChars).toBe(13);await app.settled();await mark("undone-name");
 await input.fill("177");await input.press("Enter");await expect.poll(savedWidth).toBe("177px");await app.settled();
 const branch=await mark("abandoned-with-peer");expect(branch.deletedUnkeptChars).toBe(0);expect(branch.redo).toBe(0);expect(branch.peerWidth).toBe("211px");
 await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur()});
 for(const [dir,keyName] of [["undo","z"],["redo","Shift+z"]]){
   for(let n=1;n<=58;n++){
     const step=Math.min(57,n),expected=(dir==="undo"?177-step:120+step)+"px";await key(keyName);
     await expect.poll(async()=>(await snapshot()).sourceWidth,{timeout:10000}).toBe(expected);
     await expect.poll(savedWidth,{timeout:15000}).toBe(expected);
     await app.settled();
     if([1,49,50,51,55,56,57,58].includes(n)){const data=await mark(dir+"-"+n);expect(data.peerWidth).toBe("211px");}
   }
 }
 await app.settled();await mark("final");
 const saved=await app.savedNodes(id);expect(styleOf(saved.get("history-box")).width).toBe("177px");expect(styleOf(saved.get("history-peer")).width).toBe("211px");
 await page.reload();await expect.poll(async()=>(await snapshot())?.peerWidth,{timeout:40000}).toBe("211px");
 const reload=await mark("reload");expect(reload.sourceWidth).toBe("177px");
});
