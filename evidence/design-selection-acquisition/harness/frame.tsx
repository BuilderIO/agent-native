import {QueryClient,QueryClientProvider} from "@tanstack/react-query";const client=new QueryClient();
import React from '../templates/design/node_modules/react';
import {createRoot} from '../templates/design/node_modules/react-dom/client';
import {MultiScreenCanvas} from '../templates/design/app/components/design/MultiScreenCanvas';
let root=createRoot(document.getElementById('root')),i=0;
window.Worker=undefined;window.mount=(zoom,tiny,near)=>{
const g={x:0,y:0,width:tiny?24:320,height:tiny?24:200};
if(near==='rotated')g.rotation=30;
const rx=160-160*Math.cos(Math.PI/6)+100*Math.sin(Math.PI/6),ry=100-160*Math.sin(Math.PI/6)-100*Math.cos(Math.PI/6);
const ng=near==='rotated'?{x:rx-15,y:ry,width:10,height:9}:{x:-130,y:-125,width:125,height:120};
const screens=[{id:"selected",filename:"selected.html",width:g.width,height:g.height,name:"Selected",content:"<body>Selected</body>"}];
if(near)screens.push({...screens[0],id:"neighbor",name:"Neighbor"});
window.commits=[];window.picks=[];
root.render(<QueryClientProvider client={client}><MultiScreenCanvas key={++i} zoom={zoom} screens={screens} activeId="selected" metadataById={{selected:{heightMode:"fixed",height:g.height,width:g.width},neighbor:{heightMode:"fixed",height:ng.height,width:ng.width}}} selection={{selectedScreenIds:["selected"]}} geometry={{geometryById:{selected:g,neighbor:ng},onGeometryCommit:(a,b)=>window.commits.push([a,b])}} onPick={id=>window.picks.push(id)}/></QueryClientProvider>);
};
