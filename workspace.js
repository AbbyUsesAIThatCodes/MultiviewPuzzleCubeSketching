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
"Take the pieces apart. Use the three slices to record which unit cubes belong to each piece. Check the 3D preview as you sketch.",
"Check every view, layer, and loose piece against the physical cube. Then download one PDF to turn in."];
const storageKey="multiview-puzzle-cube-drafts-v1";
let records={}; try{ const raw=JSON.parse(localStorage.getItem(storageKey)||"{}");if(raw&&typeof raw==="object")records=raw; }catch{}
let example=data.find(e=>e.id==="bluebell")||data[0], state, step=0, selected="A", activePart="A", past=[], view={yaw:-Math.PI/4,pitch:.61548}, pose={}, mode="assembled", animation=0, gen=0;
const reduce=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
function cellsOf(e){return [e.layers.bottom,e.layers.middle,e.layers.top].flatMap((rows,z)=>rows.flatMap((r,j)=>Array.from(r,(piece,x)=>({x,y:2-j,z,piece}))));}
const letters=()=>[...new Set(cellsOf(example).map(c=>c.piece))].sort();
const validKey=k=>letters().includes(k);
function load(){let raw=records[example.id];state={title:typeof raw?.title==="string"?raw.title.slice(0,65):"",marks:{},step:0};if(raw?.marks&&typeof raw.marks==="object")for(const [k,v] of Object.entries(raw.marks)) if(/^(?:v[0-3]-[0-2]{3}[0-5]|l[0-2]-[0-8]|p[A-F]-[0-2]-[0-8])$/.test(k)&&validKey(v))state.marks[k]=v;
step=Number.isInteger(raw?.step)&&raw.step>=0&&raw.step<4?raw.step:0;selected=activePart="A";past=[];resetView();pose={};mode="assembled";animation=0;gen++;}
function save(){state.step=step;records[example.id]=state;try{localStorage.setItem(storageKey,JSON.stringify(records));}catch{}}
function resetView(){view={yaw:-Math.PI/4,pitch:.61548};}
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
function model(cells, options={}){
const {yaw=-Math.PI/4,pitch=.61548,w=260,h=220,scale=40,worksheet=null,labels=false,letterFaces=false,interactive=false,offsets={},center=[1.5,1.5,1.5]}=options;
const C=Math.cos(yaw),S=Math.sin(yaw),U=Math.sin(pitch),V=Math.cos(pitch);
const rot=([x,y,z])=>[x*C-y*S,x*S+y*C,z];const depth=p=>-p[1]*V+p[2]*U;
const proj=p=>{const a=rot(p);return [round(w/2+scale*a[0]),round(h/2-scale*(a[1]*U+a[2]*V)),depth(a)];};
const has=new Set(cells.map(c=>[c.x,c.y,c.z,offsets[c.piece]?c.piece:""].join(",")));const faces=[], names=[];
for(const cell of cells){
 const origin=[cell.x,cell.y,cell.z],offset=offsets[cell.piece]||[0,0,0]; for(let fi=0;fi<geom.length;fi++){
 const f=geom[fi],lit=depth(rot(f.n));if(lit<1e-4||has.has([...origin.map((a,i)=>a+f.n[i]),offsets[cell.piece]?cell.piece:""].join(",")))continue;
 const pts=f.p.map(p=>proj(p.map((a,i)=>a+origin[i]-center[i]+offset[i])));const mid=[0,1,2].map(i=>pts.reduce((a,p)=>a+p[i],0)/4);
 const key=worksheet===null?null:"v"+worksheet+"-"+cell.x+cell.y+cell.z+fi;const mark=key?state.marks[key]:cell.piece;
 const col=mark?mix(color(mark),f.n[2]===1?1:f.n[0]!==0?.86:.94):color();
 const props={points:pts.map(p=>p.slice(0,2).join(",")).join(" "),fill:col,stroke:mark?"#536178":"#a4b8bb","stroke-width":mark?".8":"1","stroke-linejoin":"round"};
 if(key&&interactive)Object.assign(props,{"data-cell":key,tabindex:"0",role:"button","aria-label":f.label+" face, unit "+(cell.x+1)+", "+(cell.y+1)+", "+(cell.z+1)+(mark?", piece "+mark:", blank")});
 faces.push({d:mid[2],s:el("polygon",props)+((key||letterFaces)&&mark?alphabet(mid[0],mid[1],mark):"")});
 }}
 if(labels)for(const f of geom)if(depth(rot(f.n))>.22){const mid=proj(f.n.map(a=>a*1.53));names.push(el("rect",{x:mid[0]-23,y:mid[1]-9,width:46,height:18,rx:6,fill:"#173937",opacity:.84})+alphabet(mid[0],mid[1],f.label,10,"#fff"));}
 return faces.sort((a,b)=>a.d-b.d).map(f=>f.s).join("")+names.join("");
}
const svg=(w,h,label,inner)=>el("svg",{xmlns:"http://www.w3.org/2000/svg",viewBox:"0 0 "+w+" "+h,role:"group","aria-label":label},inner);
const cubeCells=Array.from({length:27},(_,i)=>({x:i%3,y:Math.floor(i/3)%3,z:Math.floor(i/9),piece:""}));
const fixedYaw=i=>-Math.PI/4+i*Math.PI/2;
const cubeGraphic=(i,interactive)=>svg(230,190,viewNames[i],model(cubeCells,{yaw:fixedYaw(i),w:230,h:190,scale:33,worksheet:i,interactive}));
function gridGraphic(key,label,interactive,part=null){
 let out="";for(let i=0;i<9;i++){const x=39+i%3*24,y=15+Math.floor(i/3)*24,which=key+i,v=state.marks[which];const props={points:[[x,y],[x+24,y],[x+24,y+24],[x,y+24]].map(p=>p.join(",")).join(" "),fill:v?color(v):color(),stroke:"#7f9ea1","stroke-width":1};
 if(interactive)Object.assign(props,{"data-cell":which,tabindex:0,role:"button","aria-label":label+", row "+(1+Math.floor(i/3))+", column "+(1+i%3)+(v?", piece "+v:", blank")});
 out+=el("polygon",props)+(v?alphabet(x+12,y+12,v,12):"");}
 out+=el("rect",{x:39,y:15,width:72,height:72,fill:"none",stroke:"#1f3547","stroke-width":2,"pointer-events":"none"})+alphabet(75,98,"Front",9);
 return svg(150,107,label,out);
}
function partCells(k){return Array.from({length:27},(_,n)=>n).filter(n=>state.marks["p"+k+"-"+Math.floor(n/9)+"-"+n%9]).map(n=>({x:n%3,y:2-Math.floor((n%9)/3),z:2-Math.floor(n/9),piece:k}));}
function centered(cs){return [0,1,2].map((_,i)=>{let ns=cs.map(c=>c[["x","y","z"][i]]);return (Math.min(...ns)+Math.max(...ns)+1)/2;});}
function preview(cs,label){return svg(160,105,label,cs.length?model(cs,{center:centered(cs),w:160,h:105,scale:18}):alphabet(80,52,"Not Started",12));}
const card=(name,g)=>'<section class="card"><h4>'+name+"</h4>"+g+"</section>";
const markCount=prefix=>Object.keys(state.marks).filter(k=>k.startsWith(prefix)).length;
function status(){return {cube:[0,1,2,3].filter(i=>markCount("v"+i+"-")===27).length,layers:[0,1,2].filter(i=>markCount("l"+i+"-")===9).length,parts:letters().map(k=>({k,n:partCells(k).length,connected:isConnected(partCells(k))}))};}
function isConnected(c){if(!c.length)return false;const q=[c[0]],seen=new Set(q);for(const a of q)for(const b of c)if(!seen.has(b)&&Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+Math.abs(a.z-b.z)===1){seen.add(b);q.push(b);}return q.length===c.length;}
const chip=k=>'<span class="color" style="background:'+color(k)+'"></span>'+k;
function drawWork(focusKey){
 $("heading").textContent=tabs[step];$("intro").textContent=intros[step];$("back").disabled=step===0;$("next").hidden=step===3;
 $("steps").innerHTML=tabs.map((name,i)=>'<button data-go="'+i+'"'+(i===step?' aria-current="step"':'')+'>'+(i+1)+". "+name+"</button>").join("");
 $("tools").hidden=step===3;
 $("tools").innerHTML=(step<2?letters().map(k=>'<button data-ink="'+k+'" aria-label="Use Piece '+k+'" aria-pressed="'+(selected===k)+'">'+chip(k)+'</button>').join(""):step===2?'<span class="note">Click a square to toggle a unit cube.</span>':"")+(step<3?'<button data-ink="erase" aria-pressed="'+(selected==="erase")+'">Eraser</button><button id="undo" '+(!past.length?'disabled':'')+'>Undo</button>':"");
 if(step===0)$("work").innerHTML='<div class="board four">'+viewNames.map((v,i)=>card(v,cubeGraphic(i,true))).join("")+"</div>";
 if(step===1)$("work").innerHTML='<div class="board three">'+layerNames.map((v,i)=>card(v,gridGraphic("l"+i+"-",v,true))).join("")+"</div>";
 if(step===2){let c=partCells(activePart); $("work").innerHTML='<nav class="pieceTabs" aria-label="Pieces">'+letters().map(k=>'<button data-part="'+k+'" aria-pressed="'+(activePart===k)+'">'+chip(k)+" · "+partCells(k).length+"</button>").join("")+'</nav><div class="pieceMeta"><strong>Piece '+activePart+' · '+c.length+' Unit Cubes</strong><div class="partPreview">'+preview(c,"Your Piece "+activePart)+"</div></div>"+'<div class="board three">'+layerNames.map((v,i)=>card(v,gridGraphic("p"+activePart+"-"+i+"-",v,true,activePart))).join("")+"</div>";}
 if(step===3){const st=status(),total=st.parts.reduce((n,p)=>n+p.n,0),done=st.parts.filter(p=>p.n>=4&&p.connected).length;
 const section=(i,cards)=>'<section class="reviewSection"><div class="reviewHead"><h3>'+tabs[i]+'</h3><button data-go="'+i+'">Edit '+tabs[i]+'</button></div><div class="board reviewGrid">'+cards+"</div></section>";
 $("work").innerHTML=section(0,viewNames.map((v,i)=>card(v,cubeGraphic(i,false))).join(""))+section(1,layerNames.map((v,i)=>card(v,gridGraphic("l"+i+"-",v,false))).join(""))+section(2,letters().map(k=>card("Piece "+k+" · "+partCells(k).length,preview(partCells(k),"Piece "+k))).join(""))+'<div class="export"><p class="intro">'+st.cube+' / 4 Views Filled · '+st.layers+' / 3 Layers Filled · '+done+' / '+letters().length+' Pieces Meet Size and Connection Rules · '+total+' / 27 Unit Cubes in Pieces</p><label for="modelTitle">Submission Title</label> <input id="modelTitle" maxlength="65" placeholder="e.g., Bluebell Sketches"> <button class="primary" id="download">Download Submission</button><p class="note">Your PDF also includes the three slice sketches for each piece.</p></div>';
 $("modelTitle").value=state.title;
 for(const [i,card] of [...$("work").querySelectorAll(".reviewGrid .card")].entries()){const b=document.createElement("button"); b.className="enlarge"; b.dataset.zoom=i; b.textContent="Enlarge"; b.setAttribute("aria-label","Enlarge "+card.querySelector("h4").textContent); card.append(b);}
 }
 if(focusKey)document.querySelector('[data-cell="'+focusKey+'"]')?.focus({preventScroll:true});
}
function go(i){step=Math.max(0,Math.min(3,i));save();drawWork();$("feedback").textContent="";$("heading").focus({preventScroll:true});}
function edit(key){let old=state.marks[key],newMark=step===2?(selected==="erase"||old?null:activePart):selected==="erase"?null:selected;if(old===newMark||(!old&&!newMark))return;past.push({key,old});if(newMark)state.marks[key]=newMark;else delete state.marks[key];save();drawWork(key);}
$("steps").onclick=e=>{if(e.target.dataset.go!==undefined)go(+e.target.dataset.go);};
$("next").onclick=()=>go(step+1);$("back").onclick=()=>go(step-1);
$("tools").onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.ink){selected=b.dataset.ink;drawWork();[...$("tools").querySelectorAll("[data-ink]")].find(q=>q.dataset.ink===selected)?.focus();}if(b.id==="undo"){const op=past.pop();if(!op)return;if(op.old)state.marks[op.key]=op.old;else delete state.marks[op.key];save();drawWork(op.key);}};
$("work").onclick=e=>{const c=e.target.closest("[data-cell]"),b=e.target.closest("button");if(c)edit(c.dataset.cell);else if(b?.dataset.go!==undefined)go(+b.dataset.go);else if(b?.dataset.part){activePart=b.dataset.part;selected=activePart;drawWork();$("work").querySelector('[data-part="'+activePart+'"]')?.focus();}else if(b?.dataset.zoom!==undefined){const card=b.closest(".card");$("zoomTitle").textContent=card.querySelector("h4").textContent;$("zoomGraphic").replaceChildren(card.querySelector("svg").cloneNode(true));$("zoom").showModal();}else if(b?.id==="download")exportPdf();};
$("work").onkeydown=e=>{if(e.target.dataset.cell&&(e.key==="Enter"||e.key===" ")){e.preventDefault();edit(e.target.dataset.cell);}};
$("work").oninput=e=>{if(e.target.id==="modelTitle"){state.title=e.target.value;save();}};
$("choose").innerHTML=data.map(e=>el("option",{value:e.id},e.title)).join("");$("choose").value=example.id;
$("choose").onchange=e=>{save();example=data.find(x=>x.id===e.target.value)||data[0];load();drawWork();drawReference(true);$("feedback").textContent="";};


const slots=[[-2.65,-1.8,.65],[0,-2.3,.65],[2.65,-1.8,.65],[-2.65,1.25,-.4],[0,1.8,-.4],[2.65,1.25,-.4]];
const spin=(p,d)=>{p.yaw+=d*Math.PI/12;};
const tilt=(p,d)=>p.pitch=Math.max(-1.52,Math.min(1.52,p.pitch+d*.19));
const partsOf=()=>letters().map(k=>[k,cellsOf(example).filter(c=>c.piece===k)]);
function drawReference(structure=false){
 const split=mode==="apart", transition=mode==="animating";
 $("ref").hidden=split;$("camera").hidden=split;$("turns").hidden=split;$("trays").hidden=!split;
 $("split").textContent=split?"Put Together":"Break Apart";$("split").disabled=transition;
 $("refHelp").textContent=split?"Drag a piece or use its arrows. Only that piece turns.":"Drag to rotate, or use the arrow buttons. The reference never fills in your sketches.";
 if(structure||!$("turns").innerHTML)$("turns").innerHTML=viewNames.map((_,i)=>'<button data-turn="'+i+'" aria-label="'+viewNames[i]+'">'+(i*90)+'°</button>').join("");
 if(!split){const offsets={};if(transition)letters().forEach((k,i)=>offsets[k]=slots[i].map(v=>v*animation));
 $("ref").innerHTML=model(cellsOf(example),{...view,scale:41-14*animation,labels:!transition,letterFaces:!transition,offsets});return;}
 if(structure||!$("trays").firstElementChild)$("trays").innerHTML=partsOf().map(([k,cs])=>'<section class="tray"><strong>'+chip(k)+'</strong><svg data-piece="'+k+'" class="refView" viewBox="0 0 115 90" role="img" aria-label="Rotatable Piece '+k+'"></svg><button data-piece="'+k+'" data-dir="-1" aria-label="Rotate Piece '+k+' Left">←</button> <button data-piece="'+k+'" data-dir="1" aria-label="Rotate Piece '+k+' Right">→</button></section>').join("");
 for(const [k,cs] of partsOf()){const p=pose[k]??={yaw:-Math.PI/4,pitch:.61548};$("trays").querySelector('svg[data-piece="'+k+'"]').innerHTML=model(cs,{...p,w:115,h:90,scale:17,center:centered(cs)});}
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
$("trays").onclick=e=>{const b=e.target.closest("[data-dir]");if(!b)return;spin(pose[b.dataset.piece],+b.dataset.dir);drawReference();};
let drag=null;
function bindDrag(container){
 container.addEventListener("pointerdown",e=>{const svg=e.target.closest(".refView");if(!svg||mode==="animating"||e.button!==0)return;const p=svg.dataset.piece?pose[svg.dataset.piece]:view;drag={id:e.pointerId,x:e.clientX,y:e.clientY,p};svg.setPointerCapture(e.pointerId);});
 container.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;drag.p.yaw+=(e.clientX-drag.x)*.014;drag.p.pitch=Math.max(-1.52,Math.min(1.52,drag.p.pitch+(e.clientY-drag.y)*.014));drag.x=e.clientX;drag.y=e.clientY;drawReference();});
 for(const ev of ["pointerup","pointercancel","lostpointercapture"])container.addEventListener(ev,e=>{if(drag?.id===e.pointerId)drag=null;});
}
bindDrag($("ref"));bindDrag($("trays"));

function pdf(title,id){
 const W=612,H=792;const esc=s=>Array.from(String(s).normalize("NFC"),c=>{const n=c.codePointAt(0);return c==="("||c===")"||n===92?String.fromCharCode(92)+c:n>=32&&n<127?c:n>=160&&n<=255?String.fromCharCode(92)+n.toString(8).padStart(3,"0"):"?";}).join("");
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
 function frame(n){return txt(40,39,"DESIGN AND MODELING",11)+txt(40,72,title,22)+txt(40,94,"Reference Cube: "+example.title+"   |   "+n+" of 3",12)+line(40,111,532)+line(40,751,532)+txt(40,770,"Multiview Puzzle Cube Sketching",9);}
 function legend(x,y){return letters().map((k,i)=>rgb(color(k))+" rg "+(x+i*43)+" "+(H-y)+" 14 14 re f\n"+txt(x+19+i*43,y-2,k,10)).join("");}
 let pg1=frame(1)+txt(40,138,"Whole Cube: Four Quarter-Turn Views",16)+legend(40,165);
 viewNames.forEach((n,i)=>{const x=42+(i%2)*269,y=209+Math.floor(i/2)*246;pg1+=txt(x,y,n,13)+drawing(cubeGraphic(i,false),x,y+14,254,194);});
 let pg2=frame(2)+txt(40,138,"Layers: Front Edge at the Bottom",16)+legend(40,167);
 layerNames.forEach((n,i)=>{const x=40,y=198+i*177;pg2+=txt(x,y+50,n,14)+drawing(gridGraphic("l"+i+"-",n,false),184,y,260,145);});
 let pg3=frame(3)+txt(40,138,"Separate Pieces: 3D Preview and Slice Sketches",16);
 letters().forEach((k,i)=>{const y=157+i*96;pg3+=line(42,y+90,526)+txt(42,y+16,"Piece "+k+"  /  "+partCells(k).length+" Cubes",11)+drawing(preview(partCells(k),"Piece "+k),42,y+21,112,63);layerNames.forEach((n,j)=>{const x=166+j*132;pg3+=txt(x+28,y+16,n,9)+drawing(gridGraphic("p"+k+"-"+j+"-",n,false),x,y+17,111,70);});});
 const content=[pg1,pg2,pg3],objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [4 0 R 6 0 R 8 0 R] /Count 3 >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
 for(const [i,o] of content.entries())objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 3 0 R >> >> /Contents "+(5+i*2)+" 0 R >>","<< /Length "+o.length+" >>\nstream\n"+o+"endstream");
 objects.push("<< /Title ("+esc(title)+") /Subject (Submission ID: "+id+") /Producer (Multiview Puzzle Cube Sketching) >>");
 let file="%PDF-1.4\n",offset=[];objects.forEach((s,i)=>{offset.push(file.length);file+=(i+1)+" 0 obj\n"+s+"\nendobj\n";});const xref=file.length;
 file+="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n"+offset.map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+(objects.length+1)+" /Root 1 0 R /Info 10 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
 return new Blob([file],{type:"application/pdf"});
}
function exportPdf(){
 const title=state.title.trim(),s=status(),errors=[];
 if(!title)errors.push("enter a submission title");
 if(s.cube!==4)errors.push("fill all four whole-cube views");
 if(s.layers!==3)errors.push("fill all three layer grids");
 if(s.parts.some(p=>p.n<4||!p.connected))errors.push("give each piece at least four face-connected unit cubes");
 if(s.parts.reduce((n,p)=>n+p.n,0)!==27)errors.push("make the pieces total 27 unit cubes");
 if(errors.length){$("feedback").textContent="Before you download: "+errors.join("; ")+". The app checks completeness, not whether your sketch matches the reference.";if(!title)$("modelTitle").focus();return;}
 const rand=crypto.getRandomValues(new Uint8Array(16)),id=Array.from(rand,n=>n.toString(16).padStart(2,"0")).join("");
 const href=URL.createObjectURL(pdf(title,id)),a=document.createElement("a");a.href=href;
 a.download=(title.replace(/[^\p{L}\p{N} _-]+/gu,"").trim()||"Puzzle Cube Submission")+".pdf";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),30000);
 $("feedback").textContent="PDF downloaded. Upload it to your assignment in Google Classroom.";
}
load();drawWork();drawReference(true);
})();
