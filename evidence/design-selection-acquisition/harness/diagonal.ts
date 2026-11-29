import {chromium,firefox} from '../templates/design/node_modules/@playwright/test/index.mjs';
import {editorChromeBridgeScript as current} from '../templates/design/.generated/bridge/editor-chrome.generated';
import {editorChromeBridgeScript as baseline} from './prior-bridge';
import {writeFileSync} from 'node:fs';
async function main(){
const engine=process.argv[2] || 'chromium',version=process.argv[3]||'after';
const browser=engine==='chromium'?await chromium.launch():await firefox.launchPersistentContext('.tmp/ff-diagonal-'+version,{viewport:{width:1000,height:720}});
const page=await browser.newPage();await page.setViewportSize({width:1000,height:720});
const output=[];
try {
for (const zoom of [1,.32]) for (const transform of ['none','rotate(30deg)','rotate(-25deg) scale(1.3,.85)','skewX(20deg)']) for(const corner of ['nw','ne','se','sw']){
await page.setContent('<iframe style="position:absolute;left:0;top:0;border:0;transform-origin:0 0;transform:scale('+zoom+');width:'+1000/zoom+'px;height:'+720/zoom+'px"></iframe>');
const ctx=page.frames()[1];const cornerHTML=['nw','ne','se','sw'].map(c=>'<i id="p'+c+'" style="position:absolute;width:0;height:0;pointer-events:none;'+(c.includes('n')?'top':'bottom')+':0;'+(c.includes('w')?'left':'right')+':0"></i>').join('');
await ctx.setContent('<html style="--design-editor-accent-color:#3b72e8;--design-editor-accent-contrast-color:white"><body style="margin:0"><div id="obj" data-agent-native-node-id="obj" data-an-primitive="rectangle" style="position:absolute;left:'+320/zoom+'px;top:'+230/zoom+'px;width:320px;height:200px;background:tomato;transform:'+transform+'">'+cornerHTML+'</div></body>');
const script=(version==='before'?baseline:current).replace('__READ_ONLY__','false').replace('__TEXT_EDITING_ENABLED__','false').replace('__EDITOR_CHROME_SCALE_X__',String(zoom)).replace('__EDITOR_CHROME_SCALE_Y__',String(zoom)).replace('__DESIGN_CANVAS_SCREEN_ID__','"live-screen"').replace('__DESIGN_CANVAS_BOARD_SURFACE__','false').replace('__DESIGN_CANVAS_CONTENT_OFFSET_X__','0').replace('__DESIGN_CANVAS_CONTENT_OFFSET_Y__','0').replace('__RUNTIME_LAYER_SNAPSHOT_ENABLED__','false').replace(/__INITIAL_SOURCE_HEAD__/g,'""');await ctx.addScriptTag({content:script});const shape=ctx.locator('#obj'),b=await shape.boundingBox();await page.mouse.click(b.x+b.width/2,b.y+b.height/2);await page.waitForTimeout(80);
await ctx.addScriptTag({content:"window.__name=(fn)=>fn"});const state=await ctx.evaluate(({corner,zoom})=>{
const point=(c)=>{let r=document.querySelector('#p'+c).getBoundingClientRect();return{x:r.x,y:r.y}};
const c=point(corner),otherX=point(corner[0]+(corner[1]==='w'?'e':'w')),otherY=point((corner[0]==='n'?'s':'n')+corner[1]);const unit=(p)=>{const l=Math.hypot(p.x-c.x,p.y-c.y);return{x:(p.x-c.x)/l,y:(p.y-c.y)/l}};const ux=unit(otherX),uy=unit(otherY);
const knob=document.querySelector('[data-agent-native-radius-handle="'+corner+'"]'),k=knob.getBoundingClientRect(),x=k.x+k.width/2,y=k.y+k.height/2,dist=(u)=>Math.abs((x-c.x)*u.y-(y-c.y)*u.x)*zoom;
const R=parseFloat(getComputedStyle(knob).width)*zoom/2,overlaps=new Set();for(let rad of [0,.5,.98,1])for(let deg=0;deg<360;deg+=5){const a=deg*Math.PI/180;for(const el of document.elementsFromPoint(x+Math.cos(a)*R*rad/zoom,y+Math.sin(a)*R*rad/zoom)){for(const attr of ['data-agent-native-edge-handle','data-agent-native-edit-handle','data-agent-native-rotate-handle'])if(el.hasAttribute(attr))overlaps.add(attr+':'+el.getAttribute(attr));}}
return{x:x*zoom,y:y*zoom,edgeA:dist(ux),edgeB:dist(uy),discRadius:R,overlaps:[...overlaps],vx:ux.x+uy.x,vy:ux.y+uy.y,display:getComputedStyle(knob).display};
},{corner,zoom});
await page.mouse.move(state.x,state.y);await page.waitForTimeout(30);const hit=await ctx.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return {key:e.getAttribute('data-agent-native-radius-handle'),cursor:getComputedStyle(e).cursor}},[state.x/zoom,state.y/zoom]);const sideCheck=await ctx.evaluate(({zoom})=>{
 const overlay=document.querySelector('[data-agent-native-edit-overlay="selection"]'),style=getComputedStyle(overlay),
 m=new DOMMatrixReadOnly(style.transform==='none'?undefined:style.transform),b=overlay.getBoundingClientRect(),w=overlay.offsetWidth,h=overlay.offsetHeight;
 const cx=b.x+b.width/2,cy=b.y+b.height/2;let wrong=0,total=0;
 for(const edge of ['n','e','s','w']){
 const vertical=edge==='e'||edge==='w',len=(vertical?h:w)*zoom;
 for(let s=14;s<len-14;s++){const x=vertical?(edge==='e'?w:0):s/zoom,y=vertical?s/zoom:(edge==='s'?h:0);
 const px=cx+(x-w/2)*m.a+(y-h/2)*m.c,py=cy+(x-w/2)*m.b+(y-h/2)*m.d;
 total++;if(document.elementFromPoint(px,py)?.getAttribute('data-agent-native-edge-handle')!==edge)wrong++;
 }}
 return {total,wrong};
},{zoom});await page.mouse.down();await page.mouse.move(state.x+state.vx*5,state.y+state.vy*5,{steps:2});await page.mouse.up();const result=await shape.evaluate(e=>({radius:getComputedStyle(e).borderRadius,width:e.offsetWidth,height:e.offsetHeight}));output.push({zoom,transform,corner,...state,...hit,...result,sideCheck});
}
writeFileSync('.tmp/diagonal-'+engine+'-'+version+'.json',JSON.stringify(output,null,2));
console.log('presses',output.filter(x=>x.key===x.corner&&x.radius!=='0px').length,'/',output.length,'overlapping discs',output.filter(x=>x.overlaps.length).length,'max inset difference',Math.max(...output.map(x=>Math.abs(x.edgeA-x.edgeB))));
}finally{await browser.close()}
}main();