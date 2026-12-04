import assert from "node:assert/strict";
import {readFile,mkdtemp,readdir,rename,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL} from "node:url";
import {spawn} from "node:child_process";
const manifest=JSON.parse(await readFile("dist/latest.json","utf8"));
const demo=JSON.parse(await readFile("reference-cubes/examples.json","utf8")).examples;
const profile=await mkdtemp(join(tmpdir(),"puzzle-cdp-"));
const downloads=await mkdtemp(join(tmpdir(),"puzzle-pdfs-"));
const browser=process.env.CHROMIUM_EXECUTABLE|| (process.platform==="win32"?"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe":"chromium");
const child=spawn(browser,["--headless=new","--disable-gpu","--no-first-run","--disable-extensions","--remote-debugging-port=0","--user-data-dir="+profile,"--window-size=1366,768","about:blank"],{windowsHide:true,stdio:"ignore"});
let failed;child.on("error",e=>failed=e);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let socket;
async function eventually(fn){for(let i=0;i<100;i++){try{const v=await fn();if(v)return v;}catch{}if(failed)throw failed;await wait(60);}throw Error("Timed out waiting for browser or download");}
try{
 const port=(await eventually(()=>readFile(join(profile,"DevToolsActivePort"),"utf8"))).split(/\r?\n/)[0];
 const page=await eventually(async()=> (await (await fetch("http://127.0.0.1:"+port+"/json/list")).json()).find(t=>t.type==="page"));
 socket=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j;});let next=0;const pending=new Map();
 socket.onmessage=e=>{const m=JSON.parse(e.data),job=pending.get(m.id);if(job){pending.delete(m.id);m.error?job.reject(Error(m.error.message)):job.resolve(m.result);}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++next;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
 const js=async expression=>{const r=await call("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 await call("Browser.setDownloadBehavior",{behavior:"allow",downloadPath:downloads});
 await call("Emulation.setDeviceMetricsOverride",{width:1366,height:700,deviceScaleFactor:1,mobile:false});
 await call("Page.navigate",{url:pathToFileURL(resolve(manifest.artifact)).href});
 await eventually(()=>js("document.querySelectorAll('[data-cell]').length===108"));
 assert.equal(await js("document.getElementById('build').textContent"),manifest.id);
 assert.equal(await js("document.querySelectorAll('#choose option').length"),5);
 assert.equal(await js("document.getElementById('choose').value"),"bluebell");
  assert.deepEqual(await js("[document.querySelector('#choose'), ...document.querySelectorAll('#choose option')].map(e=>[getComputedStyle(e).color,getComputedStyle(e).backgroundColor])"),Array.from({length:6},()=>["rgb(25, 42, 57)","rgb(255, 255, 255)"]));
 assert.ok(await js("[...document.querySelectorAll('#work .card')].every(c=>c.getBoundingClientRect().bottom<innerHeight)"));
 const allFixtures=await js(`(()=>{const select=document.querySelector('#choose'),result={}; for(const val of [...select.options].map(x=>x.value)){select.value=val;select.dispatchEvent(new Event('change')); result[val]=document.querySelectorAll('[data-ink]:not([data-ink=erase])').length;} select.value='bluebell';select.dispatchEvent(new Event('change'));return result})()`);
 assert.deepEqual(allFixtures,{primrose:5,bluebell:5,foxglove:5,marigold:6,aster:6});
 const dragBox=await js("document.querySelector('#ref').getBoundingClientRect().toJSON()");
 const x=Math.round(dragBox.x+dragBox.width/2),y=Math.round(dragBox.y+dragBox.height/2);
 const beforeDrag=await js("document.querySelector('#ref').innerHTML");
 for(const [type,dx,dy,buttons] of [["mousePressed",0,0,1],["mouseMoved",29,11,1],["mouseReleased",29,11,0]])await call("Input.dispatchMouseEvent",{type,x:x+dx,y:y+dy,button:"left",buttons,clickCount:type==="mouseMoved"?0:1});
 assert.notEqual(await js("document.querySelector('#ref').innerHTML"),beforeDrag,"drag changes the camera");
 await js("document.querySelector('#split').click()");
 await eventually(()=>js("document.querySelector('#split').textContent==='Put Together'"));
 assert.equal(await js("document.querySelectorAll('.reference svg').length"),1);
 assert.equal(await js("document.querySelectorAll('#ref [data-spin-piece]').length"),5);
 assert.deepEqual(await js("[...document.querySelectorAll('#ref [data-spin-piece]')].map(g=>g.querySelectorAll('[data-floor-cell]').length)"),[9,9,9,9,9]);
 assert.equal(await js("document.querySelectorAll('#ref [data-floor-front]').length"),5);

 assert.equal(await js("getComputedStyle(document.querySelector('#ref text')).userSelect"),"none");
 const geometry=await js("Array.from(document.querySelectorAll('#ref [data-spin-piece]'),s=>s.innerHTML)");
 const point=await js("(()=>{const f=document.querySelector('[data-spin-piece=A] polygon'),p=f.points,m=f.getScreenCTM();return DOMPoint.fromPoint({x:[0,1,2,3].reduce((n,i)=>n+p[i].x,0)/4,y:[0,1,2,3].reduce((n,i)=>n+p[i].y,0)/4}).matrixTransform(m).toJSON()})()");
 for(const [type,dx,dy,buttons] of [["mousePressed",0,0,1],["mouseMoved",18,9,1],["mouseReleased",18,9,0]])await call("Input.dispatchMouseEvent",{type,x:point.x+dx,y:point.y+dy,button:"left",buttons,clickCount:type==="mouseMoved"?0:1});
 const spun=await js("Array.from(document.querySelectorAll('#ref [data-spin-piece]'),s=>s.innerHTML)");
 assert.notEqual(spun[0],geometry[0]);assert.deepEqual(spun.slice(1),geometry.slice(1));
 assert.equal(await js("getSelection().toString()"),"");
 await js("document.querySelector('#split').click()");
 await eventually(()=>js("!document.querySelector('#ref').hidden && !document.querySelector('#split').disabled"));
 await js(`(()=>{const cell=[...document.querySelectorAll('[data-cell]')].find(x=>x.dataset.cell.endsWith('4'));window.first=cell.dataset.cell;cell.focus();cell.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'Enter'}));return true})()`);
 await js("window.savedKey=window.first");const key=await js("window.first");
 await call("Page.reload");await eventually(()=>js("document.querySelectorAll('[data-cell]').length===108"));
 assert.match(await js(`document.querySelector('[data-cell=${key}]').getAttribute('aria-label')`),/piece A/);
 await js("document.querySelector('#undo').click()"); // reload does not retain undo history
 await js("document.querySelector('[data-go=\"3\"]').click(); document.querySelector('#download').click()");
 const checklist=await js("[...document.querySelectorAll('.downloadWarning li')].map(li=>li.textContent)");
 assert.deepEqual(checklist.map(s=>s.split(":")[0]),["1. Whole Cube","2. Layers","3. Pieces","3. Pieces","3. Pieces"]);
 assert.equal(await js("document.activeElement.id"),"feedback");
 assert.equal(await js("getComputedStyle(document.querySelector('.downloadWarning')).fontWeight"),"700");

  await js("document.querySelector('[data-zoom]').click()");
 assert.ok(await js("document.querySelector('#zoom').open"));
 await js("document.querySelector('#zoom').close()");
 // Part 3 rotation moves only the camera, not the worksheet or its saved marks.
 await js("document.querySelector('[data-go=\"2\"]').click();document.querySelector('#split').click()");
 await eventually(()=>js("document.querySelector('#split').textContent==='Put Together'"));
 assert.deepEqual(await js("[...document.querySelectorAll('[data-spin-piece=A] [data-orientation]')].map(e=>e.textContent).sort()"),["Front","Right","Top"]);
 await js("for(let i=0;i<12;i++)document.querySelector('[data-ref-turn=\"1\"]').click();for(let i=0;i<7;i++)document.querySelector('[data-ref-tilt=\"-1\"]').click()");
 assert.deepEqual(await js("[...document.querySelectorAll('[data-spin-piece=A] [data-orientation]')].map(e=>e.textContent).sort()"),["Back","Bottom","Left"]);
 assert.ok(await js(`(()=>{
  const groups=[...document.querySelectorAll("#ref [data-spin-piece]")];
  return groups.every(g=>{
   const rects=[...g.querySelectorAll("[data-reference-badge] rect")].map(n=>n.getBBox());
   return rects.length>0 && rects.every((a,i)=>a.x>=0 && a.y>=0 && a.x+a.width<=540 && a.y+a.height<=340 &&
    rects.slice(i+1).every(b=>a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y));
  });
 })`+"()"));

 await js("document.querySelector('#split').click()");
 await eventually(()=>js("!document.querySelector('#split').disabled"));
 await js("document.querySelector('[data-iso-reset]').click();for(let i=0;i<4;i++)document.querySelector('[data-iso-tilt=\"-1\"]').click()");
 assert.match(await js("document.querySelector('.isoViewport svg').textContent"),/Use Reset View to see the base/);
 assert.equal(await js("document.querySelectorAll('.isoViewport polygon[data-cell]').length"),0);
 await js("document.querySelector('[data-iso-tilt=\"1\"]').click()");
 assert.equal(await js("document.querySelectorAll('.isoViewport polygon[data-cell]').length"),9);
 await js("document.querySelector('[data-iso-tilt=\"-1\"]').click();document.querySelector('[data-iso-reset]').click()");
 assert.equal(await js("document.querySelectorAll('.isoViewport polygon[data-cell]').length"),9);
 const bed=(await js("document.querySelector('.isoViewport polygon[data-cell]').getAttribute('points')"));
 const saved=await js("localStorage.getItem('multiview-puzzle-cube-drafts-v1')");
 await js("document.querySelector('[data-iso-turn=\"1\"]').click()");
 assert.notEqual(await js("document.querySelector('.isoViewport polygon[data-cell]').getAttribute('points')"),bed);
 assert.equal(await js("localStorage.getItem('multiview-puzzle-cube-drafts-v1')"),saved);
 const bedAt=async()=>js("(()=>{const f=document.querySelector('.isoViewport polygon[data-cell]'),p=f.points,m=f.getScreenCTM();return new DOMPoint((p[0].x+p[2].x)/2,(p[0].y+p[2].y)/2).matrixTransform(m).toJSON()})()");
 const dragFrom=await bedAt();
 for(const [type,dx,dy,buttons] of [["mousePressed",0,0,1],["mouseMoved",20,6,1],["mouseReleased",20,6,0]])await call("Input.dispatchMouseEvent",{type,x:dragFrom.x+dx,y:dragFrom.y+dy,button:"left",buttons,clickCount:type==="mouseMoved"?0:1});
 assert.equal(await js("localStorage.getItem('multiview-puzzle-cube-drafts-v1')"),saved,"drag must not place a cube");
 const cellKey=await js("document.querySelector('.isoViewport polygon[data-cell]').dataset.cell");
 const clickAt=await bedAt();
 for(const [type,buttons] of [["mousePressed",1],["mouseReleased",0]])await call("Input.dispatchMouseEvent",{type,x:clickAt.x,y:clickAt.y,button:"left",buttons,clickCount:1});
 assert.equal(await js("JSON.parse(localStorage.getItem('multiview-puzzle-cube-drafts-v1')).bluebell.marks["+JSON.stringify(cellKey)+"]"),"A","click a rotated base cell to place at its original coordinates");
 assert.ok(await js("document.querySelectorAll('.isoViewport [data-orientation]').length>1"));
 await js("document.querySelector('[data-iso-reset]').click()");
 assert.equal(await js("document.querySelector('[aria-label=\"Isometric View Controls\"] [data-iso-reset]')!==null"),true);
 const model=demo.find(e=>e.id==="marigold");
 await js(`(()=>{const el=document.querySelector('#choose');el.value='marigold';el.dispatchEvent(new Event('change'));})();`);
 await js(`(()=>{const c=k=>document.querySelector('[data-cell="'+k+'"]').dispatchEvent(new MouseEvent("click",{bubbles:true}));
 const go=i=>document.querySelector('.steps [data-go="'+i+'"]').click();
 const color=k=>document.querySelector('button[data-ink="'+k+'"]').click();
 const model=${JSON.stringify(model)};
 go(0); for(const k of [...document.querySelectorAll('[data-cell]')].map(x=>x.dataset.cell))c(k);
 go(1); for(const [i,k] of Object.keys(model.layers).entries()){const rows=model.layers[k].join('');for(let j=0;j<9;j++){color(rows[j]);c('l'+i+'-'+j);}}
 go(2); if([...document.querySelectorAll('.partBoard h4')].map(e=>e.textContent).join('/')!=='Top/Isometric/Front/Right Side')throw Error('Unexpected view positions');
 document.querySelector('#lockDims').click();if(!document.querySelector('#feedback').textContent.includes('Align these dimensions'))throw Error('Empty projections locked');
 for(const k of 'ABCDEF'){
 document.querySelector('[data-part="'+k+'"]').click();const masks=[new Set(),new Set(),new Set()];
 for(const [i,layer] of Object.keys(model.layers).entries()){const rows=model.layers[layer].join('');for(let j=0;j<9;j++)if(rows[j]===k){
  const x=j%3,y=2-Math.floor(j/3);
  masks[0].add(j);masks[1].add(i*3+x);masks[2].add(i*3+y);
  [x,y,2-i].forEach((n,a)=>{const s=document.querySelector('[data-iso-axis="'+a+'"]');s.value=n;s.dispatchEvent(new Event("change",{bubbles:true}));});document.querySelector('#placeIso').click();
 }}
 if(k==='A'){
 const turned=[[6,7],[0,1,3,4,6,7],[0,3,6]];
 turned.forEach((m,i)=>m.forEach(j=>c('o'+k+'-'+i+'-'+j)));
 document.querySelector('#lockDims').click();
 if(document.querySelector('#lockDims').getAttribute('aria-pressed')!=='false'||!document.querySelector('#feedback').textContent.includes('Width, Depth'))throw Error('Rotated Marigold A incorrectly locked');
 turned.forEach((m,i)=>m.forEach(j=>c('o'+k+'-'+i+'-'+j)));
 }
 masks.forEach((m,i)=>m.forEach(j=>c('o'+k+'-'+i+'-'+j)));
 document.querySelector('#lockDims').click();if(document.querySelector('#lockDims').getAttribute('aria-pressed')!=='true')throw Error('Dimensions did not lock for '+k);
 if(k==='F'){
 const altered='oF-1-2';c(altered);if(document.querySelector('#lockDims').getAttribute('aria-pressed')!=='false')throw Error('Dimension lock remained valid when the edge changed');c(altered);
 }
 }
 go(3);if(document.querySelector('#modelTitle'))throw Error('Unexpected title field');document.querySelector('#download').click();})()`);
 assert.match(await js("document.querySelector('#feedback').textContent"),/PDF downloaded/);
 const name=await eventually(async()=> (await readdir(downloads)).find(n=>n==="Puzzle Cube Sketching - Marigold.pdf"));
 const a=await readFile(join(downloads,name),"ascii");
 assert.match(a,/^%PDF-1.4/);assert.ok(a.includes("/Title (Puzzle Cube Sketching: Marigold)"));assert.match(a,/\/Count 5/);assert.ok(a.includes("Locked Dimensions:"));assert.match(a,/Piece F  \/  4 Cubes/);assert.match(a,/Middle Layer/);assert.ok(a.includes("1 0.78 0.475 rg"), "export contains the A fill");
 const id=a.match(/Submission ID: ([0-9a-f]{32})/)[1];
 const xref=+a.match(/startxref\n(\d+)/)[1];
 assert.equal(a.slice(xref,xref+4),"xref");
 const obj=a.slice(xref).split("\n").slice(3,17).map(s=>Number(s.slice(0,10)));
 obj.forEach((o,i)=>assert.equal(a.slice(o,o+String(i+1).length+6),(i+1)+" 0 obj"));
 assert.equal([...a.matchAll(/stream\n/g)].length,10);
 for(const s of a.matchAll(/\/Length (\d+) >>\nstream\n([\s\S]*?)endstream/g))assert.equal(s[2].length,+s[1]);
 await rename(join(downloads,name),join(downloads,"first-copy.pdf"));
 await js("document.querySelector('#download').click()");
 const secondName=await eventually(async()=> (await readdir(downloads)).find(n=>n===name));
 const b=await eventually(async()=>{const bytes=await readFile(join(downloads,secondName),"ascii");return bytes.endsWith("%%EOF\n")&&bytes;});
 assert.notEqual(b.match(/Submission ID: ([0-9a-f]{32})/)[1],id);
 const browserDraft=await js("JSON.parse(localStorage.getItem('multiview-puzzle-cube-drafts-v1'))");
 await js("document.querySelector('#saveProgress').click()");
 const progressName=await eventually(async()=> (await readdir(downloads)).find(n=>n==="Puzzle Cube Progress - Marigold.json"));
 const progressPath=join(downloads,progressName),payload=await eventually(async()=>JSON.parse(await readFile(progressPath,"utf8")));
 assert.deepEqual(Object.keys(payload),["format","version","cube","draft"]);
 assert.deepEqual(payload.draft,browserDraft.marigold,"the actual file includes every sketch and dimension lock");
 const fakePath=join(downloads,"invalid.json");
 await writeFile(fakePath,JSON.stringify({...payload,version:999}));
 const chooseFile=async file=>{const {root}=await call("DOM.getDocument");const {nodeId}=await call("DOM.querySelector",{nodeId:root.nodeId,selector:"#progressFile"});await call("DOM.setFileInputFiles",{nodeId,files:[file]});};
 await chooseFile(fakePath);
 await eventually(()=>js("document.querySelector('#progressStatus').textContent.includes('could not be loaded')"));
 assert.deepEqual(await js("JSON.parse(localStorage.getItem('multiview-puzzle-cube-drafts-v1'))"),browserDraft);
 await js("window.confirm=()=>false");
 await chooseFile(progressPath);
 await eventually(()=>js("document.querySelector('#progressStatus').textContent.includes('Load canceled')"));
 assert.deepEqual(await js("JSON.parse(localStorage.getItem('multiview-puzzle-cube-drafts-v1'))"),browserDraft);
 await call("Page.enable");
 await call("Page.reload");
 await eventually(()=>js("document.querySelector('#choose')?.value==='marigold' && document.querySelector('#heading')?.textContent==='Review & Download'"));
 await js("localStorage.clear()");
 await call("Page.navigate",{url:pathToFileURL(resolve(manifest.artifact)).href+"?fresh-session"});
 await eventually(()=>js("document.querySelector('#choose')?.value==='bluebell' && document.querySelector('#build')?.textContent.length>0"));
 await js("Storage.prototype.setItem=function(){throw new Error('storage disabled')}; document.querySelectorAll('.steps [data-go]')[1].click()");
 assert.match(await js("document.querySelector('#progressStatus').textContent"),/autosave is unavailable/);
 await chooseFile(progressPath);
 await eventually(()=>js("document.querySelector('#progressStatus').textContent.includes('Loaded progress for Marigold')"));
 assert.equal(await js("document.querySelector('#heading').textContent"),"Review & Download");
 assert.equal(await js("document.querySelector('#choose').value"),"marigold");
 assert.equal(await js("[...document.querySelectorAll('.partPacket > h4')].filter(h=>h.textContent.includes('Dimensions Locked')).length"),6);
 await js("document.querySelectorAll('.steps [data-go]')[2].click()");
 assert.equal(await js("document.querySelector('[data-part][aria-pressed=true]').dataset.part"),"F");
 const front=await js("document.querySelector('.isoViewport [data-orientation=FRONT]').outerHTML");
 await js("document.querySelector('[data-iso-turn=\"1\"]').click()");
 assert.notEqual(await js("document.querySelector('.isoViewport [data-orientation=FRONT]').outerHTML"),front);
 await call("Emulation.setDeviceMetricsOverride",{width:390,height:740,deviceScaleFactor:1,mobile:false});
 assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"));
 console.log("Passed: "+manifest.id+" -- 5 fixtures, 108 view cells, school-laptop layout, single-view independent piece rotation and no text selection, saved keyboard edits, dimension alignment and lock invalidation, export guards, real 5-page downloads and IDs, portable progress restore with browser storage disabled, draft validation and canceled overwrite, isometric FRONT label, narrow layout.");
 console.log(join(downloads,name));
}finally{socket?.close();child.kill();}
