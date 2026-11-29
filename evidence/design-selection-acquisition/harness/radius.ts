import {chromium} from '../templates/design/node_modules/@playwright/test/index.mjs';
import {editorChromeBridgeScript} from '../templates/design/.generated/bridge/editor-chrome.generated';
import {writeFileSync} from 'node:fs';
async function main(){
const browser=await chromium.launch(), page=await browser.newPage({viewport:{width:900,height:680}});
let report=[];
for(const zoom of [1,.32]) for(const tiny of [false,true]){
const html='<html style="--design-editor-accent-color:#3b72e8;--design-editor-accent-contrast-color:white"><body style="margin:0"><div id="obj" data-an-primitive="rectangle" data-agent-native-node-id="obj" style="position:absolute;left:'+200/zoom+'px;top:'+160/zoom+'px;width:'+(tiny?24:200)+'px;height:'+(tiny?24:120)+'px;background:tomato"></div></body>';
await page.setContent('<iframe id="f" style="position:absolute;left:0;top:0;border:0;transform-origin:0 0;transform:scale('+zoom+');width:'+900/zoom+'px;height:'+680/zoom+'px"></iframe>');
const f=page.frames()[1];await f.setContent(html);
const script=editorChromeBridgeScript.replace('__READ_ONLY__','false').replace('__TEXT_EDITING_ENABLED__','false').replace('__EDITOR_CHROME_SCALE_X__',String(zoom)).replace('__EDITOR_CHROME_SCALE_Y__',String(zoom)).replace('__DESIGN_CANVAS_SCREEN_ID__','"live-screen"').replace('__DESIGN_CANVAS_BOARD_SURFACE__','false').replace('__DESIGN_CANVAS_CONTENT_OFFSET_X__','0').replace('__DESIGN_CANVAS_CONTENT_OFFSET_Y__','0').replace('__RUNTIME_LAYER_SNAPSHOT_ENABLED__','false').replace(/__INITIAL_SOURCE_HEAD__/g,'""');
await f.addScriptTag({content:script});const obj=f.locator('#obj');const rect=await obj.boundingBox();const cx=rect.x+rect.width/2,cy=rect.y+rect.height/2;
const p=[[-20,-20],[-14,-14],[-11,-11],[-8,-8],[-6,-6],[-3,-3],[0,0],[3,3],[6,6],[8,8],[10,10],[30,0],[0,30],[rect.width/2,rect.height/2]];
for(const [dx,dy] of p){
await f.evaluate((s)=>{let n=document.querySelector('#obj') as HTMLElement;n.setAttribute('style',s)},html.match(/id="obj".*?style="([^"]+)/)[1]);await page.mouse.click(cx,cy);await page.waitForTimeout(70);
let x=rect.x+dx,y=rect.y+dy;await page.mouse.move(x,y);await page.waitForTimeout(36);
const state=await f.evaluate(([x,y])=>{let h=document.elementFromPoint(x,y);return {hit:Array.from(h.attributes).find(a=>a.name.includes('-handle')||a.name.includes('overlay'))?.name+'='+Array.from(h.attributes).find(a=>a.name.includes('-handle')||a.name.includes('overlay'))?.value,cursor:getComputedStyle(h).cursor.replace(/^url.*$/,'rotate'),radius:getComputedStyle(document.querySelector('[data-agent-native-radius-handle]')||document.body).visibility}},[x/zoom,y/zoom]);
await page.mouse.down();await page.mouse.move(x-6,y-6,{steps:2});await page.waitForTimeout(30);const end=await obj.boundingBox(),style=await obj.getAttribute('style');await page.mouse.up();report.push({zoom,tiny,dx,dy,...state,dw:+(end.width-rect.width).toFixed(1),dh:+(end.height-rect.height).toFixed(1),left:+(end.x-rect.x).toFixed(1),style}); 
}
}
await browser.close();writeFileSync('.tmp/'+process.argv[2]+'.json',JSON.stringify(report,null,2));console.table(report.filter(r=>r.zoom===1&&!r.tiny).map(({dx,hit,cursor,radius,dw,dh,left})=>({dx,hit,cursor,radius,dw,dh,left})));
}main();
