import {chromium} from '../templates/design/node_modules/@playwright/test/index.mjs';
import {editorChromeBridgeScript} from '../templates/design/.generated/bridge/editor-chrome.generated';
import {writeFileSync} from 'node:fs';
(async()=>{const browser=await chromium.launch();try{
const p=await browser.newPage({viewport:{width:1000,height:700}}), results=[];
for(const zoom of [1,.32]){
for(const name of ['nw','ne','se','sw','n','e','s','w','neighbor','knob']){
await p.setContent('<iframe style="position:absolute;left:0;top:0;border:0;transform-origin:0 0;transform:scale('+zoom+');width:'+1000/zoom+'px;height:'+700/zoom+'px"></iframe>');
const f=p.frames()[1];const l=200/zoom,t=160/zoom,w=320,h=200;
await f.setContent('<html style="--design-editor-accent-color:#3b72e8;--design-editor-accent-contrast-color:white"><body style="margin:0"><div id="o" data-an-primitive="rectangle" data-agent-native-node-id="o" style="position:absolute;left:'+l+'px;top:'+t+'px;width:320px;height:200px;background:tomato"></div>'+(name==='neighbor'?'<div id="neighbor" data-agent-native-node-id="neighbor" style="position:absolute;left:'+(l-30/zoom)+'px;top:'+(t-30/zoom)+'px;width:'+25/zoom+'px;height:'+25/zoom+'px;background:navy"></div>':'')+'</body>');
await f.addScriptTag({content:editorChromeBridgeScript.replace('__READ_ONLY__','false').replace('__TEXT_EDITING_ENABLED__','false').replace('__EDITOR_CHROME_SCALE_X__',String(zoom)).replace('__EDITOR_CHROME_SCALE_Y__',String(zoom)).replace('__DESIGN_CANVAS_SCREEN_ID__','"live-screen"').replace('__DESIGN_CANVAS_BOARD_SURFACE__','false').replace('__DESIGN_CANVAS_CONTENT_OFFSET_X__','0').replace('__DESIGN_CANVAS_CONTENT_OFFSET_Y__','0').replace('__RUNTIME_LAYER_SNAPSHOT_ENABLED__','false').replace(/__INITIAL_SOURCE_HEAD__/g,'""')});
const obj=f.locator('#o');let b=await obj.boundingBox();await p.mouse.click(b.x+b.width/2,b.y+b.height/2);await p.waitForTimeout(50);
let x=name.includes('w')?b.x+6:name.includes('e')?b.x+b.width-6:b.x+b.width/2,y=name.includes('n')?b.y+6:name.includes('s')?b.y+b.height-6:b.y+b.height/2;
if(name.length===1){if(name==='s')y=b.y+b.height-2;if(name==='n')y=b.y+2;if(name==='e')x=b.x+b.width-2;if(name==='w')x=b.x+2;}
if(name==='neighbor'){x=b.x-8;y=b.y-8;}
if(name==='knob'){let k=await f.locator('[data-agent-native-radius-handle="nw"]').evaluate(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});x=k[0]*zoom;y=k[1]*zoom;}
await p.mouse.move(x,y);await p.waitForTimeout(50);const hover=await f.evaluate(([x,y])=>{const h=document.elementFromPoint(x,y);return {cursor:getComputedStyle(h).cursor,attrs:h.getAttributeNames().filter(x=>x.includes('handle')||x.includes('overlay')).map(k=>[k,h.getAttribute(k)]),yielding:!!document.querySelector('[data-yield-outer-handles]')}},[x/zoom,y/zoom]);
await p.mouse.down();if(name!=='neighbor')await p.mouse.move(x+(name.includes('w')?-5:5),y+(name.includes('n')&&name!=='knob'?-5:5));await p.mouse.up();await p.waitForTimeout(50);
const end=await obj.boundingBox(),overlay=await f.locator('[data-agent-native-edit-overlay="selection"]').boundingBox();results.push({zoom,name,hover,dw:+(end.width-b.width).toFixed(1),dh:+(end.height-b.height).toFixed(1),radius:await obj.evaluate(e=>getComputedStyle(e).borderTopLeftRadius),overlay});}}
writeFileSync('.tmp/boundaries.json',JSON.stringify(results,null,2));console.table(results.map(({name,zoom,hover,dw,dh,radius,overlay})=>({name,zoom,cursor:hover.cursor,dw,dh,radius,selectedX:overlay?.x})));
}finally{await browser.close()}})()
