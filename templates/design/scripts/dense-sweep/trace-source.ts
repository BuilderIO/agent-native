import { readdirSync, readFileSync } from "node:fs";
const root=".output/public/assets/";
for(const file of readdirSync(root).filter(n=>n.endsWith(".js"))){
  const lines=readFileSync(root+file,"utf8").split("\n");
  const line=lines[27743];
  if(line?.length>=29673 && line.slice(29620,29920).includes("embedded-canvas-wheel")) {
    console.log(file+":27744:29673",line.slice(29620,30120));
  }
  if(file==="m-DWgAL3bx.js"){
    for(const [line,column] of [[1,1404],[8,122866]]) console.log(file+":"+line+":"+column,lines[line-1].slice(Math.max(0,column-100),column+350));
  }
}
