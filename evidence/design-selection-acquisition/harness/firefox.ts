import {firefox as chromium} from '../templates/design/node_modules/@playwright/test/index.mjs';
import {editorChromeBridgeScript as current} from '../templates/design/.generated/bridge/editor-chrome.generated';
import {editorChromeBridgeScript as baseline} from './base-bridge';
import {writeFileSync} from 'node:fs';
async function main(){
const version=process.argv[2],browser=await chromium.launchPersistentContext('.tmp/ff-profile-'+version,{viewport:{width:900,height:650}}),page=await browser.newPage();
try{
let maps=[],trials=[];
for(const kind of ['frame','plain','rectangle'])for(const zoom of [1,.32]){
const isFrame=kind==='frame';let ctx;
if(isFrame){await page.goto('http://127.0.0.1:19753');await page.addScriptTag({path:'templates/design/node_modules/@tailwindcss/browser/dist/index.global.js'});await page.addScriptTag({path:'.tmp/frame-'+version+'.js'});ctx=page.mainFrame();}
async function newIframe(){
await page.setContent('<iframe style="position:absolute;left:0;top:0;border:0;transform-origin:0 0;transform:scale('+zoom+');width:'+900/zoom+'px;height:'+650/zoom+'px"></iframe>');ctx=page.frames()[1];}
async function reset(){
if(isFrame){await page.evaluate(z=>window.mount(100*z,false,false),zoom);const sel=page.locator('[data-frame-selection-box]');await sel.waitFor();await page.waitForTimeout(120);return await sel.boundingBox();}
await newIframe();
const html='<html style="--design-editor-accent-color:#3b72e8;--design-editor-accent-contrast-color:white"><body style="margin:0"><div id="obj" data-agent-native-node-id="obj" '+(kind==='rectangle'?'data-an-primitive="rectangle"':'')+' style="position:absolute;left:'+200/zoom+'px;top:'+160/zoom+'px;width:320px;height:200px;background:tomato"></div></body>';
await ctx.setContent(html);
const script=(version==='before'?baseline:current).replace('__READ_ONLY__','false').replace('__TEXT_EDITING_ENABLED__','false').replace('__EDITOR_CHROME_SCALE_X__',String(zoom)).replace('__EDITOR_CHROME_SCALE_Y__',String(zoom)).replace('__DESIGN_CANVAS_SCREEN_ID__','"live-screen"').replace('__DESIGN_CANVAS_BOARD_SURFACE__','false').replace('__DESIGN_CANVAS_CONTENT_OFFSET_X__','0').replace('__DESIGN_CANVAS_CONTENT_OFFSET_Y__','0').replace('__RUNTIME_LAYER_SNAPSHOT_ENABLED__','false').replace(/__INITIAL_SOURCE_HEAD__/g,'""');await ctx.addScriptTag({content:script});const b=await ctx.locator('#obj').boundingBox();await page.mouse.click(b.x+b.width/2,b.y+b.height/2);await page.waitForTimeout(80);return b;
}
const b=await reset(),factor=isFrame?1:zoom;
await ctx.evaluate(()=>{window.classify=(h)=>{if(h?.matches('[data-agent-native-edit-handle],[data-resize-handle="nw"],[data-resize-handle="ne"],[data-resize-handle="se"],[data-resize-handle="sw"]'))return'C';if(h?.matches('[data-agent-native-edge-handle],[data-resize-handle]'))return'E';if(h?.matches('[data-agent-native-radius-handle]'))return'K';if(h?.matches('[data-rotate-handle],[data-agent-native-rotate-handle]'))return'R';if(h?.matches('[data-frame-drag-surface]'))return'M';return'.';}});
for(const mode of (kind==='rectangle'?['hidden','revealed']:['normal'])){
if(kind==='rectangle'){const knob=await ctx.locator('[data-agent-native-radius-handle="nw"]').boundingBox();await page.mouse.move(mode==='hidden'?b.x-50:knob.x+knob.width/2,mode==='hidden'?b.y-50:knob.y+knob.height/2);await page.waitForTimeout(60);}
const grid=await ctx.evaluate(([b,f])=>Array.from({length:65},(_,i)=>Array.from({length:65},(_,j)=>window.classify(document.elementFromPoint((b.x+j-36)/f,(b.y+i-36)/f))).join('')),[b,factor]);
maps.push({kind,zoom,mode,origin:-36,grid});if(zoom===1&&kind==='rectangle'&&mode==='revealed')await page.screenshot({path:'.tmp/firefox-'+version+'-selection.png',clip:{x:b.x-32,y:b.y-32,width:b.width+64,height:b.height+64}});
}
// Separate, matched target acquisition tasks. One attempt, no retry within a trial.
for(const attempt of [[0,0,'C'],[-3,-3,'C'],[3,3,'C'],[-8,-8,'C'],[8,8,'C'],[8,-3,'C'],[-3,8,'C'],[ -30,-30,'R'],[-20,-20,'R'],[-18,-18,'R'],[-18,-5,'R'],[-5,-18,'R'],[0,-15,'R']]){
const a=await reset();let [dx,dy,want]=attempt;const ex=a.x+dx,ey=a.y+dy;const vx=want==='C'?(dx<0?-1:1):-1,vy=want==='C'?(dy<0?-1:1):-1;
await page.mouse.move(ex+vx*45,ey+vy*45);const start=performance.now();await page.mouse.move(ex,ey,{steps:8});const launchToPress=performance.now()-start;
const state=await ctx.evaluate(([x,y])=>{let h=document.elementFromPoint(x,y);return {attrs:h.getAttributeNames().filter(k=>k.includes('handle')||k.includes('overlay')).map(k=>[k,h.getAttribute(k)]),cursor:getComputedStyle(h).cursor.replace(/^url.*$/,'rotate')}},[ex/factor,ey/factor]);
await page.mouse.down();await page.mouse.move(ex-6,ey-3,{steps:2});await page.waitForTimeout(20);
let actual;
if(isFrame){await page.mouse.up();const cs=await page.evaluate(()=>window.commits.at(-1));if(!cs)actual='none';else {const [a,b]=cs.map(v=>v.selected);actual=b.rotation!==a.rotation?'rotate':a.width!==b.width&&a.height!==b.height?'corner':a.width!==b.width||a.height!==b.height?'edge':a.x!==b.x||a.y!==b.y?'move':'none';}}
else{const end=await ctx.locator('#obj').evaluate(n=>({w:n.offsetWidth,h:n.offsetHeight,left:n.style.left,top:n.style.top,rotation:n.style.transform,radius:n.style.borderRadius}));actual=end.rotation&&end.rotation!=='none'?'rotate':end.w!==320&&end.h!==200?'corner':end.w!==320||end.h!==200?'edge':end.radius?'radius':Math.abs(parseFloat(end.left)*zoom-a.x)>1?'move':'none';await page.mouse.up();}
trials.push({kind,zoom,dx,dy,intended:want==='C'?'corner':'rotate',actual,launchToPress,...state});}
}
writeFileSync('.tmp/firefox-maps-'+version+'.json',JSON.stringify(maps));writeFileSync('.tmp/firefox-trials-'+version+'.json',JSON.stringify(trials,null,2));
}finally{await browser.close()}}
main();
