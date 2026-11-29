import {expandAllLayers} from "./helpers";
import {writeFile} from "node:fs/promises";
import {expect,test} from "./rails";

const html='<!doctype html><html><head></head><body style="margin:0"><div data-agent-native-node-id="history-box" data-agent-native-layer-name="History width" style="position:absolute;left:40px;top:70px;width:120px;height:120px;background:blue">History width</div><p data-agent-native-node-id="history-peer" data-agent-native-layer-name="Peer text" style="position:absolute;left:250px;top:90px">Peer text</p></body></html>';
test("real single-screen depth history",async({app,page})=>{
 test.setTimeout(540_000);
 const id=await app.seed(html); const file=app.screenIds.get("index.html");if(!file)throw Error("missing fixture screen");
 const snapshot=()=>page.evaluate(()=>(window as any).__liveHistoryProbe?.() ?? null);
 const samples:any[]=[];
 const mark=async(name:string)=>{const data=await snapshot();const item={scenario:"depth",name,url:new URL(page.url()).search,...data};samples.push(item);console.log("HISTORY",JSON.stringify(item));await writeFile(process.env.DENSE_OUT+"/history-depth.json",JSON.stringify(samples));return data};
 await page.goto(process.env.APP_URL+"/design/"+id+"?editorView=single&screen="+file,{waitUntil:"domcontentloaded"});
 await expect.poll(snapshot,{timeout:45_000}).toBeTruthy();
 page.on("console",msg=>{if(msg.type()==="error")console.log("BROWSERERROR",msg.text().slice(0,220));});
 console.log("ENTRY",await page.locator("[data-layer-row-button]").allTextContents(),await page.getByRole("tree",{name:"Layers"}).count());
 await mark("open");await expandAllLayers(page);
 await page.getByRole("tree",{name:"Layers"}).getByRole("button",{name:"History width",exact:true}).click();
 const input=page.locator('input[aria-label="W size in pixels"]');await expect(input).toHaveValue("120");await mark("selected");
 const row=page.getByRole("tree",{name:"Layers"}).getByRole("button",{name:"History width",exact:true});
 const width=async(n:number)=>{await input.fill(String(n));await input.press("Enter");await expect.poll(async()=>(await snapshot())?.sourceWidth).toBe(n+"px");};
 for(let i=1;i<=54;i++){await width(120+i);await page.waitForTimeout(850);}
 await app.settled();await mark("54-edits-before-rename");
 const big="Long label "+("large fixture text ".repeat(2048));
 await row.dblclick(); const field=page.getByRole("textbox",{name:"Rename layer"});await field.fill(big.trim());await field.press("Enter");await expect.poll(async()=>(await snapshot())?.labelChars,{timeout:15000}).toBe(big.trim().length);await app.settled();await mark("authored-large-label");
 await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur()});
 await page.keyboard.press("Control+z");await expect.poll(async()=>(await snapshot())?.labelChars).toBe("History width".length);await mark("undone-large-label");
 await width(250);await app.settled();await mark("abandoned-redo");
 await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur()});await page.keyboard.press("Control+Shift+z");
 await page.waitForTimeout(1000);const after=await mark("redo-after-new-edit");expect(after.labelChars).toBe("History width".length);
 await page.keyboard.press("Control+z");await expect.poll(async()=>(await snapshot())?.sourceWidth).toBe("174px");
 await app.settled();await mark("undo-new-branch"); const source=await app.savedHtml(id);expect(source).not.toContain("large fixture text");
});
