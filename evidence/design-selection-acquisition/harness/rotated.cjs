const {chromium}=require('../templates/design/node_modules/@playwright/test');const fs=require('fs');(async()=>{
const browser=await chromium.launch();try{
const page=await browser.newPage({viewport:{width:900,height:650}});page.on('pageerror',e=>console.log('ERR',e.message,e.stack?.split('\n')[1]));
await page.goto('http://127.0.0.1:19753');await page.addScriptTag({path:'templates/design/node_modules/@tailwindcss/browser/dist/index.global.js'});await page.addScriptTag({path:'.tmp/frame-'+process.argv[2]+'.js'});const report=[];
for(const zoom of [100]){
await page.evaluate(z=>window.mount(z,false,"rotated"),zoom);let sel=page.locator('[data-frame-selection-box]');await sel.waitFor();await page.waitForTimeout(300);let b=await sel.boundingBox();const n=await page.locator('[data-frame-id="neighbor"] [data-screen-card]').first().boundingBox();const x=n.x+n.width/2,y=n.y+n.height/2;console.log({selectedBounds:b,neighborBounds:n,x,y});
await page.mouse.move(x,y);await page.waitForTimeout(30);console.log(zoom,await page.evaluate(([x,y])=>({hit:document.elementFromPoint(x,y).outerHTML.slice(0,240),stack:document.elementsFromPoint(x,y).map(e=>e.getAttribute('data-frame-id')).filter(Boolean),yielding:!!document.querySelector('[data-yield-outer-handles]')}),[x,y]));
await page.mouse.click(x,y);console.log('picked',await page.evaluate(()=>window.picks));}}finally{await browser.close()}})();
