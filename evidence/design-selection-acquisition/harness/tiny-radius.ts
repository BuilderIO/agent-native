import {chromium} from '../templates/design/node_modules/@playwright/test/index.mjs';
import {editorChromeBridgeScript as current} from '../templates/design/.generated/bridge/editor-chrome.generated';
import {editorChromeBridgeScript as baseline} from './base-bridge';
import {writeFileSync} from 'node:fs';
async function main(){
const version=process.argv[2],browser=await chromium.launch(), page=await browser.newPage({viewport:{width:900,height:650}});
try{
let maps=[],trials=[];
for(const kind of ['rectangle'])for(const zoom of [1,.32]){
const isFrame=kind==='frame';let ctx;
if(isFrame){await page.goto('http://127.0.0.1:19753');await page.addScriptTag({path:'templates/design/node_modules/@tailwindcss/browser/dist/index.global.js'});await page.addScriptTag({path:'.tmp/frame-'+version+'.js'});ctx=page.mainFrame();}
async function newIframe(){
await page.setContent('<iframe style="position:absolute;left:0;top:0;border:0;transform-origin:0 0;transform:scale('+zoom+');width:'+900/zoom+'px;height:'+650/zoom+'px"></iframe>');ctx=page.frames()[1];}
async function reset(){
if(isFrame){await page.evaluate(z=>window.mount(100*z,true,false),zoom);const sel=page.locator('[data-frame-selection-box]');await sel.waitFor();await page.waitForTimeout(120);return await sel.boundingBox();}
await newIframe();
const html='<html style="--design-editor-accent-color:#3b72e8;--design-editor-accent-contrast-color:white"><body style="margin:0"><div id="obj" data-agent-native-node-id="obj" '+(kind==='rectangle'?'data-an-primitive="rectangle"':'')+' style="position:absolute;left:'+200/zoom+'px;top:'+160/zoom+'px;width:24px;height:24px;background:tomato"></div></body>';
await ctx.setContent(html);
const script=(version==='before'?baseline:current).replace('__READ_ONLY__','false').replace('__TEXT_EDITING_ENABLED__','false').replace('__EDITOR_CHROME_SCALE_X__',String(zoom)).replace('__EDITOR_CHROME_SCALE_Y__',String(zoom)).replace('__DESIGN_CANVAS_SCREEN_ID__','"live-screen"').replace('__DESIGN_CANVAS_BOARD_SURFACE__','false').replace('__DESIGN_CANVAS_CONTENT_OFFSET_X__','0').replace('__DESIGN_CANVAS_CONTENT_OFFSET_Y__','0').replace('__RUNTIME_LAYER_SNAPSHOT_ENABLED__','false').replace(/__INITIAL_SOURCE_HEAD__/g,'""');await ctx.addScriptTag({content:script});const b=await ctx.locator('#obj').boundingBox();await page.mouse.click(b.x+b.width/2,b.y+b.height/2);await page.waitForTimeout(80);return b;
}
const b=await reset(),factor=isFrame?1:zoom;
await ctx.evaluate(()=>{window.classify=(h)=>{if(h?.matches('[data-agent-native-edit-handle],[data-resize-handle="nw"],[data-resize-handle="ne"],[data-resize-handle="se"],[data-resize-handle="sw"]'))return'C';if(h?.matches('[data-agent-native-edge-handle],[data-resize-handle]'))return'E';if(h?.matches('[data-agent-native-radius-handle]'))return'K';if(h?.matches('[data-rotate-handle],[data-agent-native-rotate-handle]'))return'R';if(h?.matches('[data-frame-drag-surface]'))return'M';return'.';}});
for(const mode of ['normal']){
if(false){const knob=await ctx.locator('[data-agent-native-radius-handle="nw"]').boundingBox();await page.mouse.move(mode==='hidden'?b.x-50:knob.x+knob.width/2,mode==='hidden'?b.y-50:knob.y+knob.height/2);await page.waitForTimeout(60);}
const grid=await ctx.evaluate(([b,f])=>Array.from({length:65},(_,i)=>Array.from({length:65},(_,j)=>window.classify(document.elementFromPoint((b.x+j-36)/f,(b.y+i-36)/f))).join('')),[b,factor]);
maps.push({kind,zoom,mode,origin:-36,grid});if(zoom===1&&kind==='rectangle'&&mode==='revealed')await page.screenshot({path:'.tmp/'+version+'-selection.png',clip:{x:b.x-32,y:b.y-32,width:b.width+64,height:b.height+64}});
}
await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2+6,b.y+b.height/2+4);await page.mouse.up();await page.waitForTimeout(70);
const end=isFrame?await page.evaluate(()=>window.commits.at(-1)):await ctx.locator('#obj').boundingBox();
const knobs=await ctx.locator('[data-agent-native-radius-handle]').evaluateAll(es=>es.map(e=>({corner:e.getAttribute('data-agent-native-radius-handle'),display:getComputedStyle(e).display})));trials.push({kind,zoom,start:b,end,knobs});
}
writeFileSync('.tmp/tiny-radius-maps-'+version+'.json',JSON.stringify(maps));writeFileSync('.tmp/tiny-radius-center-'+version+'.json',JSON.stringify(trials,null,2));
}finally{await browser.close()}}
main();
