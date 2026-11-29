import { appendFileSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { chromium, type Page } from "@playwright/test";
import assert from "node:assert/strict";

const [workload, destination] = process.argv.slice(2);
const base = process.env.APP_URL;
if (!base || !destination || !["empty","circles","path"].includes(workload)) throw Error("Expected a local Design URL, supported workload and results file");
const objectCount = 2048;
function geometry() {
  if (workload === "empty") return "";
  const shape = workload === "circles" ? Array.from({length:objectCount},(_,i) => '<circle cx="'+(4+i%64*8)+'" cy="'+(8+Math.floor(i/64)*16)+'" r="3"/>').join("") : '<path d="M256 256 '+Array.from({length:objectCount},(_,i) => {
    const a = 2*Math.PI*i/objectCount, b = 2*Math.PI*(i+.5)/objectCount;
    return "C"+[256+230*Math.cos(a),256+230*Math.sin(a),256+230*Math.cos(b),256+230*Math.sin(b),256,256].map(n=>n.toFixed(3)).join(" ");
  }).join(" ")+' Z"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">'+shape+'</svg>';
}
const content = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:512px;height:512px;background:white}</style></head><body data-benchmark-canvas="yes">'+geometry()+'</body></html>';
const ids: string[] = [];
const emit = (phase:string,data:object) => {const row = JSON.stringify({phase,workload,...data});appendFileSync(destination,row+"\n");console.log(row);};
async function action(name:string,input:unknown) {
 const res = await fetch(base+"/_agent-native/actions/"+name,{method:"POST",headers:{"Content-Type":"application/json","X-Agent-Native-CSRF":"1"},body:JSON.stringify(input)});
 if (!res.ok) throw Error(name+" "+res.status+" "+(await res.text()).slice(0,300));return await res.json();
}
async function create() {
 const {id} = await action("create-design",{title:"Workload footprint "+workload+" "+(ids.length+1),projectType:"prototype"}); assert.ok(id);ids.push(id);
 const file = await action("create-file",{designId:id,filename:"canvas.html",content,fileType:"html"});
 await action("update-design",{id,dataOperations:["width","height"].map(k=>({op:"set",path:["canvasFrames",file.id,k],value:512}))});
 return id;
}
function footprint(root:number) {
 const parent = new Map<number,number>();
 for (const ent of readdirSync("/proc")) if (/^\d+$/.test(ent)) {
   try {const st = readFileSync("/proc/"+ent+"/stat","utf8");parent.set(+ent,Number(st.slice(st.lastIndexOf(")")+2).split(" ")[1]));} catch(error) {if ((error as NodeJS.ErrnoException).code!=="ENOENT") throw error;}
 }
 function owned(pid:number){while(pid>1&&pid!==root) pid=parent.get(pid)??0;return pid===root;}
 const pids = Array.from(parent.keys()).filter(owned);
 let pssKiB=0,rssKiB=0,privateKiB=0,count=0;
 for (const pid of pids) {
   let text:string;
   try {text=readFileSync("/proc/"+pid+"/smaps_rollup","utf8");}
   catch(error) {
     if ((error as NodeJS.ErrnoException).code==="ENOENT") continue;
     text=execFileSync("sudo",["-n","cat","/proc/"+pid+"/smaps_rollup"],{encoding:"utf8"});
   }
   const number=(k:string)=>{const m=text.match(new RegExp("^"+k+":\\s+(\\d+) kB","m"));if(!m)throw Error("Missing "+k);return +m[1];};
   pssKiB+=number("Pss");rssKiB+=number("Rss");privateKiB+=number("Private_Clean")+number("Private_Dirty");count++;
 }
 if (!count) throw Error("Browser process tree unavailable");
 return {pssKiB,rssKiB,privateKiB,processes:count};
}
const server=await chromium.launchServer({channel:"chromium",headless:true});
const browser=await chromium.connect(server.wsEndpoint());
const ctx=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1});
const pages:Page[]=[];
async function measure(stage:string) {
 await new Promise(r=>setTimeout(r,2000));
 const samples=[];
 for(let i=0;i<3;i++){samples.push(footprint(server.process().pid!));await new Promise(r=>setTimeout(r,400));}
 const isolates=new Map<string,number>();
 for(const page of ctx.pages()){
   const session=await ctx.newCDPSession(page);
   const {id}=await session.send("Runtime.getIsolateId");
   const {usedSize}=await session.send("Runtime.getHeapUsage");isolates.set(id,usedSize);await session.detach();
 }
 emit("measurement",{stage,documents:pages.length,footprint:samples,pageIsolateCount:isolates.size,pageIsolateUsedBytes:[...isolates.values()].reduce((a,b)=>a+b,0)});
}
async function inspect(page:Page) {
 const end=Date.now()+45000;
 while(Date.now()<end) {
   for(const frame of page.frames().slice(1)) {
     try {
       const data=await frame.evaluate(()=>{
         const body=document.querySelector('body[data-benchmark-canvas]');
         if (!body)return null;
         const rect=body.getBoundingClientRect();
         return {width:rect.width,height:rect.height,circles:body.querySelectorAll("svg circle").length,paths:body.querySelectorAll("svg path").length,cubics:(body.querySelector("svg path")?.getAttribute("d")?.match(/C/g)??[]).length};
       });
       if(data){assert.equal(data.width,512);assert.equal(data.height,512);assert.equal(data.circles,workload==="circles"?2048:0);assert.equal(data.cubics,workload==="path"?2048:0);assert.equal(data.paths,workload==="path"?1:0);return data;}
     }catch(error){if(!/Execution context was destroyed|Frame was detached/.test(String(error)))throw error;}
   }
   await new Promise(r=>setTimeout(r,150));
 }
 throw Error("Rendered benchmark canvas missing; frames="+page.frames().length);
}
async function open(page:Page,id:string){
 const start=performance.now();await page.goto(base+"/design/"+id,{waitUntil:"domcontentloaded"});
 await page.getByRole("button",{name:"Move",exact:true}).waitFor({timeout:60000});const toolsMs=performance.now()-start;
 await page.locator("[data-screen-card]").first().waitFor();
 const data=await inspect(page);emit("ready",{ordinal:pages.length,toolsMs,readyMs:performance.now()-start,...data});
}
try {
 emit("environment",{browser:browser.version(),sourceBytes:Buffer.byteLength(content),accounting:"Linux Chromium process-tree PSS, RSS, private clean+dirty; natural settle. JS only page isolates."});
 const home=await ctx.newPage();await home.goto(base+"/home",{waitUntil:"networkidle"});await measure("zero");
 for(let i=0;i<15;i++){
   const id=await create(),page=i===0?home:await ctx.newPage();pages.push(page);await open(page,id);
   if([5,10,15].includes(pages.length)){
     await measure("open-"+pages.length);
     for(const [j,p] of pages.entries()){await p.bringToFront();assert.equal(new URL(p.url()).pathname,"/design/"+ids[j]);await inspect(p);}
     emit("reactivation",{verified:pages.length});
   }
 }
 for(const p of pages.slice(1))await p.close();pages.length=1;await home.goto(base+"/home",{waitUntil:"networkidle"});pages.length=0;await measure("closed");
 pages.push(home);await open(home,ids[0]);await measure("reopened");
} catch(error){emit("failed",{documents:pages.length,error:String(error)});throw error;}
finally{await browser.close();await server.close();for(const id of ids)await action("delete-design",{id});}
