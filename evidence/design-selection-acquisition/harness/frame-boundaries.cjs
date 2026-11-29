const {chromium}=require('../templates/design/node_modules/@playwright/test');const fs=require('fs');(async()=>{
const browser=await chromium.launch();try{
const page=await browser.newPage({viewport:{width:900,height:650}});page.on('pageerror',e=>console.log('ERR',e.message,e.stack?.split('\n')[1]));
await page.goto('http://127.0.0.1:19753');await page.addScriptTag({path:'templates/design/node_modules/@tailwindcss/browser/dist/index.global.js'});await page.addScriptTag({path:'.tmp/frame-'+process.argv[2]+'.js'});const report=[];
const results=[];for(const zoom of [100,32])for(const name of ['nw','ne','se','sw','n','e','s','w','tiny','neighbor']){
await page.evaluate(([z,name])=>window.mount(z,name==='tiny',name==='neighbor'),[zoom,name]);let sel=page.locator('[data-frame-selection-box]');await sel.waitFor();await page.waitForTimeout(100);let b=await sel.boundingBox();
let x=name.includes('w')?b.x+6:name.includes('e')?b.x+b.width-6:b.x+b.width/2,y=name.includes('n')?b.y+6:name.includes('s')?b.y+b.height-6:b.y+b.height/2;if(name.length===1){if(name==='s')y=b.y+b.height-2;if(name==='n')y=b.y+2;if(name==='e')x=b.x+b.width-2;if(name==='w')x=b.x+2;}
if(name==='tiny'){x=b.x+b.width/2;y=b.y+b.height/2;}if(name==='neighbor'){x=b.x-8;y=b.y-8;}await page.mouse.move(x,y);await page.waitForTimeout(30);let hit=await page.evaluate(([x,y])=>{let h=document.elementFromPoint(x,y);return {cursor:getComputedStyle(h).cursor,handle:h.getAttribute('data-resize-handle'),yielding:!!document.querySelector('[data-yield-outer-handles]')}},[x,y]);await page.mouse.down();if(name!=='neighbor')await page.mouse.move(x+(name.includes('w')?-5:5),y+(name.includes('n')?-5:5));await page.mouse.up();results.push({zoom,name,...hit,...await page.evaluate(()=>({commit:window.commits.at(-1),picks:window.picks}))});}
fs.writeFileSync('.tmp/frame-boundaries-'+process.argv[2]+'.json',JSON.stringify(results,null,2));
}finally{await browser.close()}})();
