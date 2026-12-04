(() => {
"use strict";
const $=id=>document.getElementById(id), el=(tag,attrs={},content="")=>"<"+tag+" "+Object.entries(attrs).map(([k,v])=>k+'="'+String(v).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;")+'"').join(" ")+">"+content+"</"+tag+">";
const data=JSON.parse($("examples").textContent).examples;
$("build").textContent=JSON.parse($("identity").textContent).id;
const colors={A:"#ffc779",B:"#7dc6d3",C:"#d7a7ed",D:"#a9d68a",E:"#f7dc73",F:"#f6a2b4"};
const tabs=["Whole Cube","Layers","Pieces","Review & Download"];
const viewNames=["Start","Quarter Turn","Half Turn","Three-Quarter Turn"], layerNames=["Top Layer","Middle Layer","Bottom Layer"];
const intros=["Keep the same top face up. Turn the physical cube one quarter turn in the same direction between sketches.",
"Look down at each separate 3 × 3 layer. Keep the front edge at the bottom, just as in Start.",
"Break Apart the reference cube to see each piece’s labeled faces. Keep those directions in your Top, Front, and Right Side drawings. Rotate your isometric sketch to inspect it, then use Lock Dimensions to check your work.",
"Check every view, layer, and loose piece against the physical cube. Then download one PDF to turn in."];
const storageKey="multiview-puzzle-cube-drafts-v1";
const progressFormat="multiview-puzzle-cube-progress", progressVersion=1;
const maxProgressBytes=64*1024, partPattern=/^[A-F]$/;
const recordObject=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
let records={}, browserStorage=true;
try{const raw=JSON.parse(localStorage.getItem(storageKey)||"{}");if(recordObject(raw))records=raw;}catch{browserStorage=false;}
let example=data.find(e=>e.id===records._lastCube)||data.find(e=>e.id==="bluebell")||data[0], state, step=0, selected="A", activePart="A", past=[], isoCoordinate=[0,0,0], isoView={}, refPiece="A", view={yaw:-Math.PI/4,pitch:.61548}, pose={}, mode="assembled", animation=0, gen=0;
const reduce=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
function cellsOf(e){return [e.layers.bottom,e.layers.middle,e.layers.top].flatMap((rows,z)=>rows.flatMap((r,j)=>Array.from(r,(piece,x)=>({x,y:2-j,z,piece}))));}
const letters=()=>[...new Set(cellsOf(example).map(c=>c.piece))].sort();
const validKey=k=>letters().includes(k);
function readDraft(raw){
 const clean={marks:{},locks:{},step:0,activePart:"A"};
 if(recordObject(raw?.marks))for(const [k,v] of Object.entries(raw.marks)){
  if(!/^(?:v[0-3]-[0-2]{3}[0-5]|l[0-2]-[0-8]|p[A-F]-[0-2]-[0-8]|o[A-F]-[0-2]-[0-8])$/.test(k)||!validKey(v))continue;
  if((k[0]==="p"||k[0]==="o")&&k[1]!==v)continue;
  clean.marks[k]=v;
 }
 if(recordObject(raw?.locks))for(const k of letters())if(typeof raw.locks[k]==="string"&&raw.locks[k].length<=100)clean.locks[k]=raw.locks[k];
 if(Number.isInteger(raw?.step)&&raw.step>=0&&raw.step<4)clean.step=raw.step;
 if(typeof raw?.activePart==="string"&&partPattern.test(raw.activePart)&&validKey(raw.activePart))clean.activePart=raw.activePart;
 return clean;
}
function progressStatus(message=""){
 const status=$("progressStatus");
 const msg=message||(browserStorage?"Save a progress file before leaving. Submit only the finished PDF.":"Browser autosave is unavailable. Save a progress file before leaving.");
 if(status.textContent!==msg)status.textContent=msg;
}
function load(){
 state=readDraft(records[example.id]);step=state.step;activePart=refPiece=state.activePart;selected=step===2?activePart:"A";past=[];isoCoordinate=[0,0,0];isoView={};resetView();pose={};mode="assembled";animation=0;gen++;
}
function save(){
 state.step=step;state.activePart=activePart;records[example.id]=state;records._lastCube=example.id;
 try{localStorage.setItem(storageKey,JSON.stringify(records));browserStorage=true;}catch{browserStorage=false;}
 progressStatus();
}
function progressDownload(){
 save();
 const payload={format:progressFormat,version:progressVersion,cube:example.id,draft:state};
 const href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)+"\n"],{type:"application/json"})),a=document.createElement("a");
 a.href=href;a.download="Puzzle Cube Progress - "+example.title+".json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),30000);
 progressStatus("Progress download requested. Keep the .json file and use Load Progress next time. Submit only the PDF.");
}
async function progressImport(file){
 if(!file)return;
 try{
  if(file.size>maxProgressBytes)throw Error();
  const payload=JSON.parse(await file.text());
  if(!recordObject(payload)||payload.format!==progressFormat||payload.version!==progressVersion||!recordObject(payload.draft)||!recordObject(payload.draft.marks)||!recordObject(payload.draft.locks))throw Error();
  const target=data.find(e=>e.id===payload.cube);
  if(!target)throw Error();
  const original=example;example=target;
  const incoming=readDraft(payload.draft);example=original;
  if(Object.keys(incoming.marks).length!==Object.keys(payload.draft.marks).length||Object.keys(incoming.locks).length!==Object.keys(payload.draft.locks).length)throw Error();
  const existing=target===example?state:records[target.id];
  if(Object.keys(existing?.marks||{}).length&&!window.confirm("Replace this browser's work for "+target.title+" with the progress file? Other cubes will not change.")){progressStatus("Load canceled. Your current work was not changed.");return;}
  records[target.id]=incoming;example=target;$("choose").value=target.id;load();save();drawWork();drawReference(true);$("feedback").textContent="";
  progressStatus("Loaded progress for "+target.title+(browserStorage?".":". Browser autosave is unavailable, so save a new file before leaving."));
 }catch{progressStatus("That progress file could not be loaded. Choose a .json file from Save Progress, not a submission PDF. Your work was not changed.");}
}
$("saveProgress").onclick=progressDownload;
$("loadProgress").onclick=()=>$("progressFile").click();
$("progressFile").onchange=e=>{const file=e.currentTarget.files[0];e.currentTarget.value="";void progressImport(file);};
const homePose=()=>({yaw:-Math.PI/4,pitch:.61548});
const studentPose=k=>isoView[k]??=homePose();
function resetView(){view=homePose();}
const geom=[
 {n:[1,0,0],label:"Right",p:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]},
 {n:[-1,0,0],label:"Left",p:[[0,0,0],[0,1,0],[0,1,1],[0,0,1]]},
 {n:[0,1,0],label:"Back",p:[[0,1,0],[1,1,0],[1,1,1],[0,1,1]]},
 {n:[0,-1,0],label:"Front",p:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]},
 {n:[0,0,1],label:"Top",p:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]},
 {n:[0,0,-1],label:"Bottom",p:[[0,0,0],[1,0,0],[1,1,0],[0,1,0]]}
];
const round=x=>+x.toFixed(3);
const color=k=>colors[k]||"#fafdff";
const mix=(hex,f=1)=>"#"+hex.slice(1).match(/../g).map(v=>Math.round(parseInt(v,16)*f).toString(16).padStart(2,"0")).join("");
const alphabet=(x,y,k,size=11, fill="#162638")=>el("text",{x:round(x),y:round(y),"font-size":size,fill,"text-anchor":"middle","dominant-baseline":"central","pointer-events":"none"},k);
function projection(yaw,pitch,w,h,scale,dx=0,dy=0){
 const C=Math.cos(yaw),S=Math.sin(yaw),U=Math.sin(pitch),V=Math.cos(pitch);
 const rot=([x,y,z])=>[x*C-y*S,x*S+y*C,z],depth=p=>-p[1]*V+p[2]*U;
 const proj=p=>{const a=rot(p);return [round(w/2+dx+scale*a[0]),round(h/2+dy-scale*(a[1]*U+a[2]*V)),depth(a)];};
 return {rot,depth,proj};
}
const faceLabel=(x,y,name)=>el("text",{x:round(x),y:round(y),"font-size":12,"font-weight":750,fill:"#172f37",stroke:"#fff","stroke-width":2.8,"stroke-linejoin":"round","paint-order":"stroke","text-anchor":"middle","dominant-baseline":"central","pointer-events":"none","data-orientation":name},name);
function model(cells, options={}){
const {yaw=-Math.PI/4,pitch=.61548,w=260,h=220,scale=40,worksheet=null,labels=false,pieceLabels=false,letterFaces=false,interactive=false,isoPart=null,scaleOf=1,dx=0,dy=0,offsets={},center=[1.5,1.5,1.5]}=options;
const {rot,depth,proj}=projection(yaw,pitch,w,h,scale*scaleOf,dx,dy);
const labelFaces=new Map();
const has=new Set(cells.map(c=>[c.x,c.y,c.z,offsets[c.piece]?c.piece:""].join(",")));const faces=[], names=[];
for(const cell of cells){
 const origin=[cell.x,cell.y,cell.z],offset=offsets[cell.piece]||[0,0,0]; for(let fi=0;fi<geom.length;fi++){
 const f=geom[fi],lit=depth(rot(f.n));if(lit<1e-4||has.has([...origin.map((a,i)=>a+f.n[i]),offsets[cell.piece]?cell.piece:""].join(",")))continue;
 const pts=f.p.map(p=>proj(p.map((a,i)=>a+origin[i]-center[i]+offset[i])));const mid=[0,1,2].map(i=>pts.reduce((a,p)=>a+p[i],0)/4);
 const key=worksheet===null?null:"v"+worksheet+"-"+cell.x+cell.y+cell.z+fi;const mark=key?state.marks[key]:cell.piece;
 const col=mark?mix(color(mark),f.n[2]===1?1:f.n[0]!==0?.86:.94):color();
 const props={points:pts.map(p=>p.slice(0,2).join(",")).join(" "),fill:col,stroke:mark?"#536178":"#a4b8bb","stroke-width":mark?".8":"1","stroke-linejoin":"round"};
 if(key&&interactive)Object.assign(props,{"data-cell":key,tabindex:"0",role:"button","aria-label":f.label+" face, unit "+(cell.x+1)+", "+(cell.y+1)+", "+(cell.z+1)+(mark?", piece "+mark:", blank")});
 if(isoPart){const dst=selected==="erase"?origin:origin.map((a,i)=>a+f.n[i]);if(dst.every(a=>a>=0&&a<3)){Object.assign(props,{"data-cell":isoKey(isoPart,...dst),"data-found":origin.join(","),tabindex:"0",role:"button","aria-label":(selected==="erase"?"Remove":"Add")+" unit at "+dst.map(a=>a+1).join(", ")});}}
 if(pieceLabels&&lit>.19&&mid[2]>(labelFaces.get(fi)?.[2]??-Infinity))labelFaces.set(fi,mid);
 faces.push({d:mid[2],s:el("polygon",props)+((key||letterFaces)&&mark?alphabet(mid[0],mid[1],mark):"")});
 }}
 if(labels)for(const f of geom)if(depth(rot(f.n))>.22){const mid=proj(f.n.map(a=>a*1.53));names.push(el("rect",{x:mid[0]-23,y:mid[1]-9,width:46,height:18,rx:6,fill:"#173937",opacity:.84})+alphabet(mid[0],mid[1],f.label,10,"#fff"));}
 return faces.sort((a,b)=>a.d-b.d).map(f=>f.s).join("")+names.join("")+[...labelFaces].map(([i,p])=>faceLabel(p[0],p[1],geom[i].label)).join("");
}
const svg=(w,h,label,inner)=>el("svg",{xmlns:"http://www.w3.org/2000/svg",viewBox:"0 0 "+w+" "+h,role:"group","aria-label":label},inner);
const cubeCells=Array.from({length:27},(_,i)=>({x:i%3,y:Math.floor(i/3)%3,z:Math.floor(i/9),piece:""}));
const fixedYaw=i=>-Math.PI/4+i*Math.PI/2;
const cubeGraphic=(i,interactive)=>svg(230,190,viewNames[i],model(cubeCells,{yaw:fixedYaw(i),w:230,h:190,scale:33,worksheet:i,interactive}));
function gridGraphic(key,label,interactive,part=null,edgeLabel="Front"){
 let out="";for(let i=0;i<9;i++){const x=39+i%3*24,y=15+Math.floor(i/3)*24,which=key+i,v=state.marks[which];const props={points:[[x,y],[x+24,y],[x+24,y+24],[x,y+24]].map(p=>p.join(",")).join(" "),fill:v?color(v):color(),stroke:"#7f9ea1","stroke-width":1};
 if(interactive)Object.assign(props,{"data-cell":which,tabindex:0,role:"button","aria-label":label+", row "+(1+Math.floor(i/3))+", column "+(1+i%3)+(v?", piece "+v:", blank")});
 out+=el("polygon",props)+(v?alphabet(x+12,y+12,v,12):"");}
 out+=el("rect",{x:39,y:15,width:72,height:72,fill:"none",stroke:"#1f3547","stroke-width":2,"pointer-events":"none"});
 if(Array.isArray(edgeLabel)){
  const at=[[75,7],[75,98],[20,51],[130,51]];
  out+=edgeLabel.map((name,i)=>alphabet(...at[i],name,9)).join("");
 }else out+=alphabet(75,98,edgeLabel,9);
 return svg(150,107,label,out);
}
function partCells(k){return Array.from({length:27},(_,n)=>n).filter(n=>state.marks["p"+k+"-"+Math.floor(n/9)+"-"+n%9]).map(n=>({x:n%3,y:2-Math.floor((n%9)/3),z:2-Math.floor(n/9),piece:k}));}
const orthoNames=["Top","Front","Right Side","Isometric"], arrangement=[0,3,1,2];
const orthoEdges=[["Back","Front","Left","Right"],["Top","Bottom","Left","Right"],["Top","Bottom","Front","Back"]];
const isoKey=(k,x,y,z)=>"p"+k+"-"+(2-z)+"-"+((2-y)*3+x);
function ortho(k,i,interactive){return gridGraphic("o"+k+"-"+i+"-",orthoNames[i],interactive,k,interactive?orthoEdges[i]:i===0?"Front Edge":i===1?"Width":"Front at Left");}
function isoDrawing(k,interactive){
 const cells=partCells(k),pose=interactive?studentPose(k):homePose(),w=230,h=170,scale=29;let bed="",front="";
 if(interactive){
 const {proj}=projection(pose.yaw,pose.pitch,w,h,scale);
 const point=proj([0,-1.82,-1.5]),edge=[proj([-.34,-1.54,-1.5]),proj([.34,-1.54,-1.5])];
 front=el("line",{x1:edge[0][0],y1:edge[0][1],x2:edge[1][0],y2:edge[1][1],stroke:"#006656","stroke-width":2,"pointer-events":"none"})+faceLabel(point[0],point[1],"FRONT");
 }
 if(interactive&&pose.pitch>=0){
 const {proj}=projection(pose.yaw,pose.pitch,w,h,scale);
 const grid=(x,y)=>proj([x-1.5,y-1.5,-1.5]).slice(0,2).join(",");
 for(let y=0;y<3;y++)for(let x=0;x<3;x++){const key=isoKey(k,x,y,0);if(state.marks[key])continue;bed+=el("polygon",{points:[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(p=>grid(...p)).join(" "),fill:"#eef5f3",stroke:"#94aca8","stroke-width":"1","data-cell":key,tabindex:selected==="erase"?-1:0,role:"button","aria-label":"Add base unit at "+(x+1)+", "+(y+1)});}
 }
 return bed+(cells.length?model(cells,{...pose,w,h,scale,isoPart:interactive?k:null,pieceLabels:interactive}):!interactive?alphabet(115,85,"Not Started",12):pose.pitch<0?alphabet(115,85,"Use Reset View to see the base",11):"")+front;
}
function partIso(k,interactive){
 const graphic=svg(230,170,"Piece "+k+" Isometric",isoDrawing(k,interactive));
 if(!interactive)return graphic;
 return '<div class="isoViewport">'+graphic+'</div><div class="camera isoCamera" aria-label="Isometric View Controls"><button data-iso-turn="-1" aria-label="Rotate Isometric Left">&larr;</button><button data-iso-tilt="-1" aria-label="Tilt Isometric Down">&darr;</button><button data-iso-tilt="1" aria-label="Tilt Isometric Up">&uarr;</button><button data-iso-turn="1" aria-label="Rotate Isometric Right">&rarr;</button><button data-iso-reset>Reset View</button></div>';
}
function redrawIso(){const svg=$("work").querySelector(".isoViewport svg");if(svg)svg.innerHTML=isoDrawing(activePart,true);}
function dimensionState(k){
 const get=(i,axis)=>[...new Set(Array.from({length:9},(_,n)=>n).filter(n=>state.marks["o"+k+"-"+i+"-"+n]).map(n=>axis==="x"?n%3:Math.floor(n/3)))].sort((a,b)=>a-b);
 const span=a=>a.length?a[0]+":"+a.at(-1):"", flip=a=>a.map(n=>2-n).reverse();
 const pairs=[["Width",get(0,"x"),get(1,"x")],["Depth",flip(get(0,"y")),get(2,"x")],["Height",get(1,"y"),get(2,"y")]];
 const cubes=partCells(k);
 const vals=pairs.map(([label,a,b],i)=>{
   const coords=cubes.map(c=>c[["x","y","z"][i]]);
   const iso=coords.length?Math.max(...coords)-Math.min(...coords)+1:0;
   const n=a.length?a.at(-1)-a[0]+1:0, flatsMatch=!!span(a)&&span(a)===span(b);
   return {label,a,b,n,iso,flatsMatch,match:flatsMatch&&n===iso};
 });
 const oldSignature=vals.map(({a,b})=>span(a)+"/"+span(b)).join("|");
 const signature=oldSignature+"|iso:"+vals.map(v=>v.iso).join(",");
 const ready=vals.every(v=>v.match);
 return {vals,signature,ready,locked:ready&&(state.locks[k]===signature||state.locks[k]===oldSignature)};
}
function pieceBoard(k,interactive){return arrangement.map(i=>card(orthoNames[i],i===3?partIso(k,interactive):ortho(k,i,interactive))).join("");}
function isoTools(){
 const dropdown=(axis,i)=>'<label>'+axis+' <select data-iso-axis="'+i+'">'+[0,1,2].map(n=>'<option value="'+n+'"'+(n===isoCoordinate[i]?" selected":"")+'>'+(n+1)+'</option>').join("")+"</select></label>";
 return '<div class="isoControls"><span class="note">Isometric placement:</span>'+dropdown("Left to Right",0)+dropdown("Front to Back",1)+dropdown("Bottom to Top",2)+'<button id="placeIso">Place / Remove Unit</button></div>';
}
function lockActive(){const d=dimensionState(activePart);if(!d.ready){$("feedback").textContent="Align these dimensions before locking: "+d.vals.filter(v=>!v.match).map(v=>v.label).join(", ")+". Match the grid edges in the flat views, then compare width, depth, and height with your isometric sketch.";return;}
 state.locks[activePart]=d.signature;save();drawWork();$("lockDims").focus();$("feedback").textContent="Dimensions locked for Piece "+activePart+". If an outside edge changes, recheck and lock again.";
}
function centered(cs){return [0,1,2].map((_,i)=>{let ns=cs.map(c=>c[["x","y","z"][i]]);return (Math.min(...ns)+Math.max(...ns)+1)/2;});}
function preview(cs,label){return svg(160,105,label,cs.length?model(cs,{center:centered(cs),w:160,h:105,scale:18}):alphabet(80,52,"Not Started",12));}
const card=(name,g)=>'<section class="card"><h4>'+name+"</h4>"+g+"</section>";
const markCount=prefix=>Object.keys(state.marks).filter(k=>k.startsWith(prefix)).length;
function status(){return {cube:[0,1,2,3].filter(i=>markCount("v"+i+"-")===27).length,layers:[0,1,2].filter(i=>markCount("l"+i+"-")===9).length,parts:letters().map(k=>({k,n:partCells(k).length,connected:isConnected(partCells(k)),locked:dimensionState(k).locked}))};}
function isConnected(c){if(!c.length)return false;const q=[c[0]],seen=new Set(q);for(const a of q)for(const b of c)if(!seen.has(b)&&Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+Math.abs(a.z-b.z)===1){seen.add(b);q.push(b);}return q.length===c.length;}
const chip=k=>'<span class="color" style="background:'+color(k)+'"></span>'+k;
function drawWork(focusKey){
 $("heading").textContent=tabs[step];$("intro").textContent=intros[step];$("back").disabled=step===0;$("next").hidden=step===3;
 $("steps").innerHTML=tabs.map((name,i)=>'<button data-go="'+i+'"'+(i===step?' aria-current="step"':'')+'>'+(i+1)+". "+name+"</button>").join("");
 $("tools").hidden=step===3;
 $("tools").innerHTML=(step<2?letters().map(k=>'<button data-ink="'+k+'" aria-label="Use Piece '+k+'" aria-pressed="'+(selected===k)+'">'+chip(k)+'</button>').join(""):step===2?'<span class="note">Click a grid square to shade it. On Isometric, click to add a unit; drag or use the arrow buttons to turn your view.</span>':"")+(step<3?'<button data-ink="erase" aria-pressed="'+(selected==="erase")+'">Eraser</button><button id="undo" '+(!past.length?'disabled':'')+'>Undo</button>':"");
 if(step===0)$("work").innerHTML='<div class="board four">'+viewNames.map((v,i)=>card(v,cubeGraphic(i,true))).join("")+"</div>";
 if(step===1)$("work").innerHTML='<div class="board three">'+layerNames.map((v,i)=>card(v,gridGraphic("l"+i+"-",v,true))).join("")+"</div>";
 if(step===2){const d=dimensionState(activePart),n=partCells(activePart).length;
 const dims=d.vals.map(q=>'<output data-dim="'+q.label.toLowerCase()+'">'+q.label+': '+(q.match?q.n+' units':(q.flatsMatch?(q.iso?'Flat '+q.n+' / Iso '+q.iso:'Add Iso'):(q.a.length&&q.b.length?'Not Aligned':'-')))+'</output>').join("");
 $("work").innerHTML='<nav class="pieceTabs" aria-label="Pieces">'+letters().map(k=>'<button data-part="'+k+'" aria-pressed="'+(activePart===k)+'">'+chip(k)+" · "+partCells(k).length+"</button>").join("")+'</nav><div class="dimBar">'+dims+'<button id="lockDims" aria-pressed="'+d.locked+'">'+(d.locked?"Dimensions Locked":"Lock Dimensions")+'</button></div><p class="dimGuide">Top ↔ Front share width · Top ↔ Right Side share depth · Front ↔ Right Side share height. Match all three in your isometric sketch.</p><div class="board four partBoard">'+pieceBoard(activePart,true)+'</div>'+isoTools()+'<p class="note">Piece '+activePart+': '+n+' unit cubes in your isometric sketch.</p>';
 }
 if(step===3){const st=status(),total=st.parts.reduce((n,p)=>n+p.n,0),done=st.parts.filter(p=>p.n>=4&&p.connected).length;
 const section=(i,cards)=>'<section class="reviewSection"><div class="reviewHead"><h3>'+tabs[i]+'</h3><button data-go="'+i+'">Edit '+tabs[i]+'</button></div><div class="board reviewGrid">'+cards+"</div></section>";
 $("work").innerHTML=section(0,viewNames.map((v,i)=>card(v,cubeGraphic(i,false))).join(""))+section(1,layerNames.map((v,i)=>card(v,gridGraphic("l"+i+"-",v,false))).join(""))+'<section class="reviewSection partReview"><div class="reviewHead"><h3>Pieces</h3><button data-go="2">Edit Pieces</button></div>'+letters().map(k=>'<section class="partPacket"><h4>Piece '+k+' · '+partCells(k).length+' unit cubes · '+(dimensionState(k).locked?"Dimensions Locked":"Dimensions Not Locked")+'</h4><div class="board reviewGrid">'+pieceBoard(k,false)+'</div></section>').join("")+'</section>'+'<div class="export"><p class="intro">'+st.cube+' / 4 Views Filled · '+st.layers+' / 3 Layers Filled · '+done+' / '+letters().length+' Pieces Meet Size and Connection Rules · '+total+' / 27 Unit Cubes in Pieces</p><button class="primary" id="download">Download Submission</button><p class="note">Your PDF includes all four drawings and the locked dimensions for each piece.</p></div>';
 for(const [i,card] of [...$("work").querySelectorAll(".reviewGrid .card")].entries()){const b=document.createElement("button"); b.className="enlarge"; b.dataset.zoom=i; b.textContent="Enlarge"; b.setAttribute("aria-label","Enlarge "+card.querySelector("h4").textContent); card.append(b);}
 }
 if(focusKey)document.querySelector('[data-cell="'+focusKey+'"]')?.focus({preventScroll:true});
}
function go(i){step=Math.max(0,Math.min(3,i));save();drawWork();drawReference();$("feedback").textContent="";$("heading").focus({preventScroll:true});}
function edit(key,forceToggle=false){let old=state.marks[key],newMark=step===2?(old||(selected==="erase"&&!forceToggle)?null:activePart):selected==="erase"?null:selected;if(old===newMark||(!old&&!newMark))return;past.push({key,old});if(newMark)state.marks[key]=newMark;else delete state.marks[key];save();drawWork(key);}
$("steps").onclick=e=>{if(e.target.dataset.go!==undefined)go(+e.target.dataset.go);};
$("next").onclick=()=>go(step+1);$("back").onclick=()=>go(step-1);
$("tools").onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.ink){selected=b.dataset.ink;drawWork();[...$("tools").querySelectorAll("[data-ink]")].find(q=>q.dataset.ink===selected)?.focus();}if(b.id==="undo"){const op=past.pop();if(!op)return;if(op.old)state.marks[op.key]=op.old;else delete state.marks[op.key];save();drawWork(op.key);}};
let isoDrag=null, suppressIsoClick=false;
const work=$("work");
work.addEventListener("pointerdown",e=>{const svg=e.target.closest(".isoViewport svg");if(!svg||e.button!==0||!e.isPrimary)return;suppressIsoClick=false;isoDrag={svg,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};});
work.addEventListener("pointermove",e=>{const d=isoDrag;if(d?.id!==e.pointerId)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.moved){if(Math.hypot(dx,dy)<5)return;d.moved=true;suppressIsoClick=true;d.svg.setPointerCapture(e.pointerId);}
 const p=studentPose(activePart);p.yaw+=dx*.014;p.pitch=Math.max(-1.52,Math.min(1.52,p.pitch+dy*.014));d.x=e.clientX;d.y=e.clientY;redrawIso();
});
for(const ev of ["pointerup","pointercancel","lostpointercapture"])work.addEventListener(ev,e=>{if(isoDrag?.id===e.pointerId)isoDrag=null;});
$("work").onclick=e=>{if(suppressIsoClick&&e.detail&&e.target.closest(".isoViewport")){suppressIsoClick=false;return;}const c=e.target.closest("[data-cell]"),b=e.target.closest("button");if(c)edit(c.dataset.cell);else if(b?.dataset.go!==undefined)go(+b.dataset.go);else if(b?.dataset.part){activePart=b.dataset.part;selected=activePart;save();drawWork();$("work").querySelector('[data-part="'+activePart+'"]')?.focus();}else if(b?.dataset.zoom!==undefined){const card=b.closest(".card");$("zoomTitle").textContent=card.querySelector("h4").textContent;$("zoomGraphic").replaceChildren(card.querySelector("svg").cloneNode(true));$("zoom").showModal();}else if(b?.dataset.isoTurn||b?.dataset.isoTilt||b?.dataset.isoReset!==undefined){
 if(b.dataset.isoReset!==undefined)isoView[activePart]=homePose();
 else if(b.dataset.isoTurn)spin(studentPose(activePart),+b.dataset.isoTurn);
 else tilt(studentPose(activePart),+b.dataset.isoTilt);
 redrawIso();
 }else if(b?.id==="lockDims")lockActive();else if(b?.id==="placeIso"){const key=isoKey(activePart,...isoCoordinate);edit(key,true);$("placeIso").focus();}else if(b?.id==="download")exportPdf();};
$("work").onkeydown=e=>{if(e.target.dataset.cell&&(e.key==="Enter"||e.key===" ")){e.preventDefault();edit(e.target.dataset.cell);}};
$("work").onchange=e=>{if(e.target.dataset.isoAxis!==undefined)isoCoordinate[+e.target.dataset.isoAxis]=+e.target.value;};
$("choose").innerHTML=data.map(e=>el("option",{value:e.id},e.title)).join("");$("choose").value=example.id;
$("choose").onchange=e=>{save();example=data.find(x=>x.id===e.target.value)||data[0];load();save();drawWork();drawReference(true);$("feedback").textContent="";};


const slots=[[-168,-79],[0,-79],[168,-79],[-168,77],[0,77],[168,77]];
const spin=(p,d)=>{p.yaw+=d*Math.PI/12;};
const tilt=(p,d)=>p.pitch=Math.max(-1.52,Math.min(1.52,p.pitch+d*.19));
const partsOf=()=>letters().map(k=>[k,cellsOf(example).filter(c=>c.piece===k)]);
// Match the sketch grid's origin and anchor labels to an invisible 3x3x3 frame.
function referenceGuides(p,dx,dy,scale,withLabels){
 const cx=270+dx,cy=170+dy;
 const {proj,rot,depth}=projection(p.yaw,p.pitch,540,340,scale,dx,dy);
 const floor=(x,y)=>proj([x-1.5,y-1.5,-1.5]).slice(0,2).join(",");
 let grid="";
 for(let y=0;y<3;y++)for(let x=0;x<3;x++)
  grid+=el("polygon",{points:[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(q=>floor(...q)).join(" "),
   fill:p.pitch>=0?"#eef5f3":"none",stroke:"#789f99","stroke-width":"1","data-floor-cell":x+","+y});
 const front=[proj([-1.5,-1.5,-1.5]),proj([1.5,-1.5,-1.5])];
 grid+=el("line",{x1:front[0][0],y1:front[0][1],x2:front[1][0],y2:front[1][1],stroke:"#16766b","stroke-width":"2","data-floor-front":""});
 const badges=[];
 if(withLabels)for(const f of geom){
  if(depth(rot(f.n))<=.19)continue;
  const [px,py]=proj(f.n.map(a=>a*2.14)),w=13+6.7*f.label.length,h=17;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const boundsX=[cx-76+w/2,cx+76-w/2],boundsY=[cy-60+h/2,cy+55-h/2];
  const candidates=[];
  for(const ox of [0,-20,20,-40,40,-60,60])for(const oy of [0,-20,20,-40,40,-60,60,-80,80]){
   const x=clamp(px+ox,...boundsX),y=clamp(py+oy,...boundsY);
   if(badges.every(b=>Math.abs(b.x-x)>=(b.w+w)/2+3||Math.abs(b.y-y)>=h+3))
    candidates.push({x,y,w,cost:(x-px)**2+(y-py)**2});
  }
  const b=candidates.sort((a,b)=>a.cost-b.cost)[0];
  if(b)badges.push({...b,label:f.label});
 }
 const labels=badges.map(({x,y,w,label})=>el("g",{"data-reference-badge":label,"pointer-events":"none"},
  el("rect",{x:round(x-w/2),y:round(y-8.5),width:w,height:17,rx:4,fill:"#fff",stroke:"#74908d","stroke-width":.8})+
  faceLabel(x,y,label))).join("");
 return {grid:el("g",{"data-reference-floor":"","aria-hidden":"true","pointer-events":"none"},grid),labels};
}
function drawReference(structure=false){
 const split=mode==="apart",transition=mode==="animating",amount=split?1:animation,isWide=split||transition,ref=$("ref");
 ref.dataset.mode=isWide?"apart":"assembled";
 ref.setAttribute("viewBox",isWide?"0 0 540 340":"0 0 260 220");
 ref.setAttribute("aria-label",split?"Separated puzzle pieces in one viewer":"Rotatable reference cube");
 $("camera").hidden=isWide;$("turns").hidden=isWide;$("partControls").hidden=!split;
 $("split").textContent=split?"Put Together":"Break Apart";$("split").disabled=transition;
 $("refHelp").textContent=split?"The grid under each piece is its bottom level. The darker edge marks Front. Drag a piece or use the arrows.":"Drag to rotate, or use the arrow buttons. The reference never fills in your sketches.";
 if(structure||!$("turns").innerHTML)$("turns").innerHTML=viewNames.map((_,i)=>'<button data-turn="'+i+'" aria-label="'+viewNames[i]+'">'+(i*90)+'°</button>').join("");
 if(!isWide){ref.innerHTML=model(cellsOf(example),{...view,scale:41,labels:true,letterFaces:true});return;}
 if(transition&&amount<.012){ref.innerHTML=model(cellsOf(example),{...view,w:540,h:340,scale:53});return;}
 ref.innerHTML=partsOf().map(([k,cs],i)=>{
  const p=pose[k]??={yaw:-Math.PI/4,pitch:.61548},target=[0,1,2].map((_,i)=>Math.min(...cs.map(c=>[c.x,c.y,c.z][i]))+1.5);
  const [dx,dy]=slots[i].map(v=>v*amount),center=target.map(v=>1.5+(v-1.5)*amount);
  if(!split)return el("g",{"data-spin-piece":k},model(cs,{...p,w:540,h:340,scale:53-26*amount,center,dx,dy}));
  const scale=27, guides=referenceGuides(p,dx,dy,scale,step===2);
  return el("g",{"data-spin-piece":k},guides.grid+model(cs,{...p,w:540,h:340,scale,center,dx,dy})+
   guides.labels+alphabet(270+dx,244+dy,k,17));
 }).join("");
 if(split&&(structure||!$("partControls").innerHTML))drawPartControls();
}
function drawPartControls(){
 $("partControls").innerHTML=letters().map(k=>'<button data-ref-pick="'+k+'" aria-label="Select Reference Piece '+k+'" aria-pressed="'+(refPiece===k)+'">'+k+'</button>').join("")+'<button data-ref-turn="-1" aria-label="Rotate Selected Piece Left">←</button><button data-ref-turn="1" aria-label="Rotate Selected Piece Right">→</button><button data-ref-tilt="-1" aria-label="Tilt Selected Piece Down">↓</button><button data-ref-tilt="1" aria-label="Tilt Selected Piece Up">↑</button>';
}
function animate(apart){
 const token=++gen;mode="animating";resetView();pose={};let from=apart?0:1,to=1-from;animation=from;const started=performance.now();
 if(reduce()){mode=apart?"apart":"assembled";animation=0;drawReference(true);return;}
 function frame(now){if(gen!==token)return;let progress=Math.min(1,Math.max(0,(now-started)/560));const ease=progress*progress*(3-2*progress);animation=from+(to-from)*ease;
 if(progress===1){mode=apart?"apart":"assembled";animation=0;drawReference(true);}else{drawReference();requestAnimationFrame(frame);}}
 requestAnimationFrame(frame);
}
$("split").onclick=()=>{if(mode!=="animating")animate(mode!=="apart");};
$("camera").onclick=e=>{if(mode!=="assembled")return;const b=e.target.closest("button");if(!b)return;if(b.id==="resetView")resetView();if(b.dataset.spin)spin(view,+b.dataset.spin);if(b.dataset.tilt)tilt(view,+b.dataset.tilt);drawReference();};
$("turns").onclick=e=>{if(mode!=="assembled"||e.target.dataset.turn===undefined)return;view={yaw:fixedYaw(+e.target.dataset.turn),pitch:.61548};drawReference();};
$("partControls").onclick=e=>{const d=e.target.closest("button")?.dataset;if(!d||mode!=="apart")return;
 if(d.refPick){refPiece=d.refPick;drawPartControls();$("partControls").querySelector('[data-ref-pick="'+refPiece+'"]').focus();}
 if(d.refTurn)spin(pose[refPiece],+d.refTurn);if(d.refTilt)tilt(pose[refPiece],+d.refTilt);drawReference();};
let drag=null;
function bindDrag(container){
 container.addEventListener("pointerdown",e=>{const svg=e.target.closest(".refView");if(!svg||mode==="animating"||e.button!==0)return;const piece=e.target.closest("[data-spin-piece]")?.dataset.spinPiece;if(mode==="apart"&&!piece)return;const p=piece?pose[piece]:view;if(piece){refPiece=piece;drawPartControls();}e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY,p};svg.setPointerCapture(e.pointerId);});
 container.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;drag.p.yaw+=(e.clientX-drag.x)*.014;drag.p.pitch=Math.max(-1.52,Math.min(1.52,drag.p.pitch+(e.clientY-drag.y)*.014));drag.x=e.clientX;drag.y=e.clientY;drawReference();});
 for(const ev of ["pointerup","pointercancel","lostpointercapture"])container.addEventListener(ev,e=>{if(drag?.id===e.pointerId)drag=null;});
}
bindDrag($("ref"));

function pdf(title,id){
 const W=612,H=792,pageTotal=2+Math.ceil(letters().length/2);const esc=s=>Array.from(String(s).normalize("NFC"),c=>{const n=c.codePointAt(0);return c==="("||c===")"||n===92?String.fromCharCode(92)+c:n>=32&&n<127?c:n>=160&&n<=255?String.fromCharCode(92)+n.toString(8).padStart(3,"0"):"?";}).join("");
 const rgb=h=>h&&h.startsWith("#")?(h.length===4?h.slice(1).split("").map(a=>a+a).join(""):h.slice(1)).match(/../g).map(v=>round(parseInt(v,16)/255)).join(" "):"0 0 0";
 const txt=(x,y,s,size=12,fill="#183637")=>rgb(fill)+" rg BT /F1 "+size+" Tf "+round(x)+" "+round(H-y)+" Td ("+esc(s)+") Tj ET\n";
 const line=(x,y,w)=>".81 .87 .86 RG .6 w "+x+" "+(H-y)+" m "+(x+w)+" "+(H-y)+" l S\n";
 const parse=new DOMParser();
 function drawing(markup,x,y,w,h){
 const svg=parse.parseFromString(markup,"image/svg+xml").documentElement;const [,,vw,vh]=svg.getAttribute("viewBox").split(" ").map(Number),s=Math.min(w/vw,h/vh),bx=x+(w-vw*s)/2,by=y+(h-vh*s)/2;const xy=(a,b)=>round(bx+a*s)+" "+round(H-by-b*s);
 let o="";for(const n of svg.children){const a=k=>n.getAttribute(k),v=k=>Number(a(k));if(n.tagName==="text"){const size=v("font-size")*s;o+=txt(bx+v("x")*s-n.textContent.length*size*.25,by+v("y")*s+size*.31,n.textContent,size,a("fill"));continue;}
 let p=[];if(n.tagName==="polygon")p=a("points").split(" ").map(c=>c.split(",").map(Number));if(n.tagName==="rect")p=[[v("x"),v("y")],[v("x")+v("width"),v("y")],[v("x")+v("width"),v("y")+v("height")],[v("x"),v("y")+v("height")]];if(!p.length)continue;
 const fill=a("fill")!=="none",stroke=!!a("stroke");o+=(fill?rgb(a("fill"))+" rg ":"")+(stroke?rgb(a("stroke"))+" RG "+round((v("stroke-width")||1)*s)+" w ":"")+p.map((q,i)=>xy(...q)+(i?" l":" m")).join(" ")+" h "+(fill?(stroke?"B":"f"):"S")+"\n";
 }return o;
 }
 function frame(n){return txt(40,39,"DESIGN AND MODELING",11)+txt(40,72,title,22)+txt(40,94,"Reference Cube: "+example.title+"   |   "+n+" of "+pageTotal,12)+line(40,111,532)+line(40,751,532)+txt(40,770,"Multiview Puzzle Cube Sketching",9);}
 function legend(x,y){return letters().map((k,i)=>rgb(color(k))+" rg "+(x+i*43)+" "+(H-y)+" 14 14 re f\n"+txt(x+19+i*43,y-2,k,10)).join("");}
 let pg1=frame(1)+txt(40,138,"Whole Cube: Four Quarter-Turn Views",16)+legend(40,165);
 viewNames.forEach((n,i)=>{const x=42+(i%2)*269,y=209+Math.floor(i/2)*246;pg1+=txt(x,y,n,13)+drawing(cubeGraphic(i,false),x,y+14,254,194);});
 let pg2=frame(2)+txt(40,138,"Layers: Front Edge at the Bottom",16)+legend(40,167);
 layerNames.forEach((n,i)=>{const x=40,y=198+i*177;pg2+=txt(x,y+50,n,14)+drawing(gridGraphic("l"+i+"-",n,false),184,y,260,145);});
 const pieces=letters(),content=[pg1,pg2];
 for(let i=0;i<pieces.length;i+=2){let page=frame(content.length+1)+txt(40,136,"Separate Pieces: Multiview Sketches",16);
 pieces.slice(i,i+2).forEach((k,j)=>{const y=158+296*j;const dims=dimensionState(k).vals.map(q=>q.label+" "+q.n).join("  /  ");
 page+=txt(42,y+12,"Piece "+k+"  /  "+partCells(k).length+" Cubes",13)+txt(42,y+30,"Locked Dimensions: "+dims+" (unit cubes)",10);
 arrangement.forEach((v,n)=>{const x=52+(n%2)*258,row=y+50+Math.floor(n/2)*111;page+=txt(x,row,orthoNames[v],11)+drawing(v===3?partIso(k,false):ortho(k,v,false),x,row+9,210,96);});
 if(j===0&&i+1<pieces.length)page+=line(40,y+278,532);
 });content.push(page);}
 const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids ["+content.map((_,i)=>(4+i*2)+" 0 R").join(" ")+"] /Count "+content.length+" >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
 for(const [i,o] of content.entries())objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 3 0 R >> >> /Contents "+(5+i*2)+" 0 R >>","<< /Length "+o.length+" >>\nstream\n"+o+"endstream");
 objects.push("<< /Title ("+esc(title)+") /Subject (Submission ID: "+id+") /Producer (Multiview Puzzle Cube Sketching) >>");
 let file="%PDF-1.4\n",offset=[];objects.forEach((s,i)=>{offset.push(file.length);file+=(i+1)+" 0 obj\n"+s+"\nendobj\n";});const xref=file.length;
 file+="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n"+offset.map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+(objects.length+1)+" /Root 1 0 R /Info "+objects.length+" 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
 return new Blob([file],{type:"application/pdf"});
}
function exportPdf(){
 const title="Puzzle Cube Sketching: "+example.title,s=status(),errors=[];
 const missing=(names,prefix,count)=>names.filter((_,i)=>markCount(prefix+i+"-")!==count).join(", ");
 const small=s.parts.filter(p=>p.n<4).map(p=>p.k).join(", ");
 const disconnected=s.parts.filter(p=>p.n>0&&!p.connected).map(p=>p.k).join(", ");
 const unlocked=s.parts.filter(p=>!p.locked).map(p=>p.k).join(", ");
 const total=s.parts.reduce((n,p)=>n+p.n,0);
 if(s.cube!==4)errors.push([0,"Fill all squares in: "+missing(viewNames,"v",27)+"."]);
 if(s.layers!==3)errors.push([1,"Fill all squares in: "+missing(layerNames,"l",9)+"."]);
 if(small)errors.push([2,"Use at least four cubes in each of these pieces: "+small+"."]);
 if(disconnected)errors.push([2,"Connect the cubes face to face in these pieces: "+disconnected+"."]);
 if(unlocked)errors.push([2,"Make the flat and isometric dimensions agree, then lock them for pieces: "+unlocked+"."]);
 if(total!==27)errors.push([2,"Make the pieces total 27 cubes. You have "+total+" now."]);
 if(errors.length){const feedback=$("feedback");feedback.innerHTML='<div class="downloadWarning"><p>Before You Download</p><ul>'+errors.map(([i,message])=>el("li",{},(i+1)+". "+tabs[i]+": "+message)).join("")+'</ul><p class="note">Compare your sketches with the reference before submitting. These checks do not grade your drawings.</p></div>';feedback.focus();return;}
 const rand=crypto.getRandomValues(new Uint8Array(16)),id=Array.from(rand,n=>n.toString(16).padStart(2,"0")).join("");
 const href=URL.createObjectURL(pdf(title,id)),a=document.createElement("a");a.href=href;
 a.download="Puzzle Cube Sketching - "+example.title+".pdf";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),30000);
 $("feedback").textContent="PDF downloaded. Upload it to your assignment in Google Classroom.";
}
load();progressStatus();drawWork();drawReference(true);
})();
