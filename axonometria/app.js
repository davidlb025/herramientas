'use strict';
const G=AxoGeo,R=AxoRender,$=id=>document.getElementById(id),clone=x=>JSON.parse(JSON.stringify(x));
const ICONS={back:'m14 5-7 7 7 7M7 12h14',forward:'M4 12h15m-6-6 6 6-6 6',chevron:'m6 9 6 6 6-6',cube:'m12 2 9 5v10l-9 5-9-5V7Zm0 10v10M3 7l9 5 9-5',box:'m3 8 12-5 6 4v10l-12 5-6-4Zm0 0 6 4 12-5M9 12v10',ramp:'m3 18 12-6 6-9v13l-12 6-6-4Zm0 0L15 3h6M9 22l12-6M15 3v9',plus:'M12 4v16M4 12h16',folder:'M3 7h7l2 3h9v10H3ZM3 7V4h7l2 3h8v3',save:'M4 3h14l3 3v15H3V3ZM7 3v6h10V3M7 21v-8h10v8',sheet:'M4 3h16v18H4ZM7 7h4v4H7Zm7 0h3M7 15h10M7 18h6',rotate:'M4 9a8 8 0 1 1-1 7M4 3v6h6','rotate-left':'M20 9a8 8 0 1 0 1 7M20 3v6h-6',copy:'M8 8h13v13H8ZM16 8V3H3v13h5',trash:'M3 6h18M8 6V3h8v3M5 6l1 15h12l1-15M10 10v7M14 10v7',generate:'M4 4h6v6H4ZM14 14h6v6h-6ZM14 5h6M17 2v6M4 17h6M7 14v6',close:'m5 5 14 14M19 5 5 19',cursor:'M5 3v17l5-6 4 7 3-2-4-7 7-2Z',eraser:'m3 15 10-12 8 7-9 11H8Zm4-5 8 7M12 21h9',undo:'m8 4-5 5 5 5M3 9h11a6 6 0 0 1 0 12',redo:'m16 4 5 5-5 5M21 9H10a6 6 0 0 0 0 12',fit:'M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5M8 8h8v8H8Z',export:'M4 13v8h16v-8M12 16V3M7 8l5-5 5 5',print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6ZM17 12h.01',help:'M12 3a9 9 0 1 0 .01 0ZM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17v.1'};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]||ICONS.cube}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const types={cube:'Cubo',box:'Rectángulo',ramp:'Rampa'},uid=()=>globalThis.crypto?.randomUUID?.()||'b'+Date.now().toString(36)+Math.random().toString(36).slice(2),storageKey='axonometria-blocks-v1';
function example(){return{format:'axonometria-blocks',version:1,name:'Pieza escalonada',unit:20,blocks:[
  {id:'base',type:'box',position:[5,5,0],size:[2,2,1],turn:0},{id:'column',type:'box',position:[5,5,1],size:[1,2,2],turn:0},{id:'top',type:'cube',position:[5,5,3],size:[1,1,1],turn:0},{id:'support',type:'box',position:[7,5,0],size:[1,2,1],turn:0},{id:'ramp-main',type:'ramp',position:[6,5,1],size:[2,2,1],turn:2},{id:'front',type:'cube',position:[6,4,0],size:[1,1,1],turn:0},{id:'ramp-small',type:'ramp',position:[7,4,0],size:[1,1,1],turn:1}
]};}
let doc=example(),selection=null,mode='add',brush='cube',brushes={cube:{size:[1,1,1],turn:0},box:{size:[2,1,1],turn:0},ramp:{size:[2,1,1],turn:2}},undoStack=[],redoStack=[],model=null,cachedScene=null,sceneKey='',frame=0,width=800,height=600,ghost=null,toastTimer,saveTimer,firstFit=true,sheetSolution=false,generating=false;
const view={camera:clone(G.CAMERAS.iso),target:[6,5.5,1.5],scale:85,pan:[0,0]},display={hidden:false,seams:false,grid:true,faces:true};
const renderer=new R.SolidRenderer($('solid')),scene=$('scene'),stage=$('stage');
const selected=()=>doc.blocks.find(b=>b.id===selection),snapshot=()=>JSON.stringify(doc);
function toast(message){clearTimeout(toastTimer);message=AxoI18n.t(message);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3600);$('status').textContent=message;}
function persist(){clearTimeout(saveTimer);$('save-state').textContent='Guardando…';saveTimer=setTimeout(()=>{try{localStorage.setItem(storageKey,snapshot());$('save-state').textContent='Guardado local';}catch{$('save-state').textContent='Guarda como archivo';toast('No se pudo guardar la copia local. Usa Guardar para descargar el proyecto.');}},250);}
function mutate(action){const before=snapshot();try{action();doc=G.validate(doc);}catch(error){doc=JSON.parse(before);toast(error.message);refresh();return false;}if(snapshot()===before)return true;undoStack.push(before);if(undoStack.length>80)undoStack.shift();redoStack=[];delete doc.seed;changed();return true;}
function changed(){if(!selected())selection=null;ghost=null;model=null;cachedScene=null;sceneKey='';refresh();persist();updateViews();schedule();}
function history(direction){const from=direction<0?undoStack:redoStack,to=direction<0?redoStack:undoStack;if(!from.length)return;to.push(snapshot());doc=G.validate(JSON.parse(from.pop()));changed();toast(direction<0?'Acción deshecha':'Acción rehecha');}
function getModel(){return model||(model=G.build(doc.blocks,display.seams));}
function transform(p){const target=G.project(view.target,view.camera);return[width/2+view.pan[0]+(p[0]-target[0])*view.scale,height/2+view.pan[1]+(p[1]-target[1])*view.scale];}
function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw();});}
function draw(){
  if(!width||!height)return;const m=getModel(),key=JSON.stringify(view.camera)+':'+display.seams;
  if(!cachedScene||sceneKey!==key){cachedScene=G.scene(m,view.camera);sceneKey=key;}
  $('ground').setAttribute('viewBox',`0 0 ${width} ${height}`);$('ground').innerHTML=display.grid?R.grid(view.camera,transform):'';
  renderer.render(m,view.camera,transform,width,height,selection,display.faces);
  scene.toggleAttribute('data-shaded', display.faces);
  scene.setAttribute('viewBox',`0 0 ${width} ${height}`);scene.innerHTML=R.paths(cachedScene,transform,{hidden:display.hidden,selection,stroke:1.55})+(ghost?R.ghost(ghost.block,view.camera,transform,ghost.ok):'');
  $('axis-compass').innerHTML=R.compass(view.camera);
}
function fit(){const b=G.bounds(doc.blocks,view.camera);view.target=G.unproject(b.center,view.camera);view.pan=[0,0];view.scale=Math.max(12,Math.min(220,Math.min(Math.max(100,width-150)/b.width,Math.max(100,height-135)/b.height)));schedule();}
function resetView(){view.camera=clone(G.CAMERAS.iso);$('projection').value='iso';fit();}
function updateViews(){const m=getModel(),keys=['front','top','right'],bounds=keys.map(k=>G.bounds(doc.blocks,G.CAMERAS[k])),scale=Math.min(...bounds.map(b=>Math.min(155/b.width,104/b.height)));
  keys.forEach((key,i)=>{const b=bounds[i],svg=$('view-'+key);svg.setAttribute('viewBox','0 0 180 130');svg.innerHTML=R.paths(G.scene(m,G.CAMERAS[key]),p=>[90+(p[0]-b.center[0])*scale,65+(p[1]-b.center[1])*scale],{hidden:display.hidden,stroke:1.25});});
}
function refresh(){
  const e=selected(),connection=G.connectivity(doc.blocks),dims=[0,1,2].map(i=>doc.blocks.length?Math.max(...doc.blocks.map(b=>b.position[i]+b.size[i]))-Math.min(...doc.blocks.map(b=>b.position[i])):0);
  $('document-name').value=doc.name;$('module-mm').value=doc.unit;$('block-count').textContent=doc.blocks.length+' bloques';$('block-list-count').textContent=doc.blocks.length;$('empty-stage').hidden=!!doc.blocks.length;
  $('piece-dimensions').textContent=G.userCoordinates(dims).map(d=>d*doc.unit).join(' × ')+' mm · X/Y/Z';$('connection-state').textContent=!doc.blocks.length?'Sin bloques':connection.connected?'Una sola pieza':connection.groups+' grupos separados';$('connection-state').classList.toggle('disconnected',doc.blocks.length>0&&!connection.connected);
  $('undo-btn').disabled=!undoStack.length;$('redo-btn').disabled=!redoStack.length;$('sheet-btn').disabled=!doc.blocks.length;$('svg-btn').disabled=!doc.blocks.length;
  $('selection-panel').hidden=!e;if(e){$('selected-name').textContent=types[e.type]+(e.type==='ramp'?' seleccionada':' seleccionado');['x','y','z'].forEach((k,i)=>$('selected-'+k).value=G.userCoordinates(e.position)[i]);['w','d','h'].forEach((k,i)=>$('selected-'+k).value=e.size[i]);}
  $('block-list').innerHTML=doc.blocks.map((b,i)=>`<button data-select="${R.esc(b.id)}" aria-pressed="${selection===b.id}"><span>${i+1}. ${types[b.type]}</span><span>${b.size.join(' × ')}</span></button>`).join('');
}
function choose(id){selection=id;refresh();schedule();}
function setMode(next){mode=next;ghost=null;scene.dataset.mode=mode;document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));$('interaction-hint').textContent={add:'Clic para añadir · arrastra para girar · rueda para acercar',select:'Clic para seleccionar · edita sus medidas a la izquierda',erase:'Clic para borrar un bloque · Ctrl+Z para recuperar'}[mode];$('placement-hint').hidden=true;schedule();}
function refreshBrush(){const config=brushes[brush];document.querySelectorAll('[data-brush]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.brush===brush)));['w','d','h'].forEach((k,i)=>{$('brush-'+k).value=config.size[i];$('brush-'+k).disabled=brush==='cube'&&i>0;});$('brush-turn').hidden=brush!=='ramp';$('brush-direction').textContent=['+X','+Z','−X','−Z'][config.turn];ghost=null;schedule();}
function createBlock(position){return{id:uid(),type:brush,position:[...position],size:[...brushes[brush].size],turn:brushes[brush].turn};}
function addBlock(block){if(doc.blocks.length>=80){toast('La pieza admite hasta 80 bloques.');return false;}const valid=G.validPlacement(block,doc.blocks);if(!valid.ok){toast(valid.reason);return false;}selection=block.id;return mutate(()=>doc.blocks.push(block));}
function findPlace(template){
  const base=selected()||doc.blocks.at(-1),candidates=[];
  if(base){for(const [axis,side]of [[0,1],[1,-1],[1,1],[0,-1],[2,1]]){const position=[...base.position];position[axis]=side>0?base.position[axis]+base.size[axis]:base.position[axis]-template.size[axis];candidates.push(position);}}
  for(let z=0;z<8;z++)for(let y=0;y<12;y++)for(let x=0;x<12;x++)candidates.push([x,y,z]);
  return candidates.map(position=>({...clone(template),position,id:uid()})).find(b=>G.validPlacement(b,doc.blocks).ok&&(!doc.blocks.length||doc.blocks.some(other=>G.contact(b,other))))||candidates.map(position=>({...clone(template),position,id:uid()})).find(b=>G.validPlacement(b,doc.blocks).ok);
}
function remove(id=selection){if(!doc.blocks.some(b=>b.id===id))return;mutate(()=>{doc.blocks=doc.blocks.filter(b=>b.id!==id);selection=null;});}
function turnSelected(){if(!selected())return;mutate(()=>{const e=selected();if(e.type==='ramp')e.turn=(e.turn+1)%4;else[e.size[0],e.size[1]]=[e.size[1],e.size[0]];});}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
document.querySelectorAll('[data-brush]').forEach(b=>b.onclick=()=>{brush=b.dataset.brush;refreshBrush();setMode('add');});
for(const [i,key]of ['w','d','h'].entries())$('brush-'+key).onchange=()=>{const value=$('brush-'+key).valueAsNumber;if(!Number.isInteger(value)||value<1||value>8){toast('El tamaño debe ser un entero entre 1 y 8.');refreshBrush();return;}if(brush==='cube')brushes.cube.size=[value,value,value];else brushes[brush].size[i]=value;refreshBrush();};
$('brush-turn').onclick=()=>{brushes.ramp.turn=(brushes.ramp.turn+1)%4;refreshBrush();};
const addButton=document.createElement('button');addButton.id='add-brush';addButton.className='wide';addButton.innerHTML=icon('plus')+'Añadir bloque';$('brush-turn').after(addButton);addButton.onclick=()=>{const block=findPlace(createBlock([0,0,0]));if(block)addBlock(block);else toast('No hay un espacio libre para este bloque.');};
['x','y','z','w','d','h'].forEach((key,i)=>$('selected-'+key).onchange=()=>{if(!selected())return;const value=$('selected-'+key).valueAsNumber;mutate(()=>{const e=selected();if(i>=3&&e.type==='cube')e.size=[value,value,value];else if(i<3)e.position[[0,2,1][i]]=value;else e.size[i%3]=value;});});
$('deselect-btn').onclick=()=>choose(null);$('delete-btn').onclick=()=>remove();$('rotate-selected').onclick=turnSelected;$('duplicate-btn').onclick=()=>{if(!selected())return;const block=findPlace(selected());if(block)addBlock(block);else toast('No queda sitio para duplicar este bloque.');};
$('block-list').onclick=event=>{const button=event.target.closest('[data-select]');if(button){choose(button.dataset.select);setMode('select');}};
$('undo-btn').onclick=()=>history(-1);$('redo-btn').onclick=()=>history(1);$('fit-btn').onclick=fit;$('reset-view').onclick=resetView;
for(const [id,key]of [['show-hidden','hidden'],['show-grid','grid'],['show-faces','faces'],['show-seams','seams']])$(id).onchange=()=>{display[key]=$(id).checked;if(key==='seams'){model=null;cachedScene=null;}ghost=null;updateViews();schedule();};
$('module-mm').onchange=()=>mutate(()=>{doc.unit=$('module-mm').valueAsNumber;});$('document-name').onchange=()=>mutate(()=>{doc.name=$('document-name').value.trim()||'Mi pieza';});
$('projection').onchange=()=>{const camera=G.CAMERAS[$('projection').value];if(camera){view.camera=clone(camera);fit();}};
function rotateView(angle){const c=Math.cos(angle),s=Math.sin(angle),rotate=p=>[p[0]*c-p[1]*s,p[0]*s+p[1]*c,p[2]];view.camera=Object.fromEntries(Object.entries(view.camera).map(([k,p])=>[k,rotate(p)]));schedule();}
$('rotate-view-left').onclick=()=>rotateView(-Math.PI/2);$('rotate-view-right').onclick=()=>rotateView(Math.PI/2);
function ray(event){const rect=scene.getBoundingClientRect(),p=[event.clientX-rect.left,event.clientY-rect.top],target=G.project(view.target,view.camera),origin=G.unproject([(p[0]-width/2-view.pan[0])/view.scale+target[0],(p[1]-height/2-view.pan[1])/view.scale+target[1],target[2]+100],view.camera);return{origin,direction:G.mul(view.camera.d,-1),screen:p};}
function placement(event){
  const {origin,direction}=ray(event),hit=G.raycast(getModel(),origin,direction);let point,position;
  if(hit){const normal=hit.face.normal,axis=normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs)));
    if(Math.abs(normal[axis])<.999)return{ok:false,reason:'Añade sobre una cara plana o una cara lateral.'};point=hit.point;
    position=point.map((p,i)=>i===axis?Math.round(p)-(normal[i]<0?brushes[brush].size[i]:0):Math.max(0,Math.min(hit.block.position[i]+hit.block.size[i]-1,Math.max(hit.block.position[i]-brushes[brush].size[i]+1,Math.floor(p+1e-6)))));
  }else{if(Math.abs(direction[2])<1e-6)return null;const t=-origin[2]/direction[2];if(t<0)return null;point=G.add(origin,G.mul(direction,t));position=[Math.floor(point[0]),Math.floor(point[1]),0];}
  const block=createBlock(position),valid=G.validPlacement(block,doc.blocks);return{block,...valid,hit};
}
function hover(event){if(mode!=='add'){ghost=null;$('placement-hint').hidden=true;schedule();return;}const candidate=placement(event);ghost=candidate?.block?candidate:null;$('placement-hint').hidden=!candidate;$('placement-hint').classList.toggle('invalid',!!candidate&&!candidate.ok);$('placement-hint').textContent=candidate?.ok?'Añadir · '+G.userCoordinates(candidate.block.position).join(', '):candidate?.reason||'';schedule();}
let gesture=null;const pointers=new Map();
scene.onpointerdown=event=>{if(event.button===2)return;scene.focus({preventScroll:true});scene.setPointerCapture(event.pointerId);pointers.set(event.pointerId,[event.clientX,event.clientY]);if(pointers.size===1)gesture={x:event.clientX,y:event.clientY,camera:clone(view.camera),pan:[...view.pan],moved:false,panning:event.shiftKey||event.button===1,pinched:false};else if(gesture)gesture.pinched=true;};
scene.onpointermove=event=>{
  if(pointers.has(event.pointerId)){
    const old=[...pointers.values()];pointers.set(event.pointerId,[event.clientX,event.clientY]);
    if(pointers.size===2){const next=[...pointers.values()],before=Math.hypot(...G.sub(old[0],old[1])),after=Math.hypot(...G.sub(next[0],next[1]));if(before>0)view.scale=Math.max(8,Math.min(700,view.scale*after/before));ghost=null;schedule();return;}
    if(!gesture)return;const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;if(Math.hypot(dx,dy)>5)gesture.moved=true;
    if(gesture.moved){ghost=null;$('placement-hint').hidden=true;if(gesture.panning)view.pan=[gesture.pan[0]+dx,gesture.pan[1]+dy];else{const d=gesture.camera.d,yaw=Math.atan2(d[1],d[0])-dx*.008,elevation=Math.max(.1,Math.min(1.45,Math.asin(d[2])-dy*.008));view.camera=G.basis([Math.cos(yaw)*Math.cos(elevation),Math.sin(yaw)*Math.cos(elevation),Math.sin(elevation)]);if(!$('projection').querySelector('[value=free]'))$('projection').add(new Option('Vista libre','free'));$('projection').value='free';}schedule();}
  }else hover(event);
};
scene.onpointerup=event=>{pointers.delete(event.pointerId);if(!gesture)return;const clicked=!gesture.moved&&!gesture.pinched;if(!pointers.size)gesture=null;if(!clicked)return;
  const r=ray(event),hit=G.raycast(getModel(),r.origin,r.direction);
  if(event.altKey||mode==='erase'){if(hit)remove(hit.block.id);return;}
  if(event.shiftKey||mode==='select'){choose(hit?.block.id||null);return;}
  const candidate=placement(event);if(candidate?.ok)addBlock(candidate.block);else if(candidate?.reason)toast(candidate.reason);hover(event);
};
scene.onpointercancel=event=>{pointers.delete(event.pointerId);gesture=null;ghost=null;schedule();};scene.onpointerleave=()=>{if(!gesture){ghost=null;$('placement-hint').hidden=true;schedule();}};
scene.oncontextmenu=event=>{event.preventDefault();const r=ray(event),hit=G.raycast(getModel(),r.origin,r.direction);if(hit)remove(hit.block.id);};
scene.addEventListener('wheel',event=>{event.preventDefault();view.scale=Math.max(8,Math.min(700,view.scale*Math.exp(-event.deltaY*.001)));ghost=null;schedule();},{passive:false});
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
const filename=()=>doc.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9_-]+/gi,'-').slice(0,75)||'pieza';
$('save-btn').onclick=()=>{download(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}),filename()+'.axonometria.json');toast('Proyecto guardado como archivo.');};
$('open-btn').onclick=()=>$('file-input').click();$('file-input').onchange=async()=>{const file=$('file-input').files[0];if(!file)return;try{if(file.size>1500000)throw Error('El archivo es demasiado grande.');const loaded=G.validate(JSON.parse(await file.text()));mutate(()=>{doc=loaded;selection=null;});if(loaded.seed){doc.seed=loaded.seed;persist();}resetView();toast('Pieza abierta.');}catch(error){toast(error.message);}$('file-input').value='';};
$('new-btn').onclick=()=>{mutate(()=>{doc={format:'axonometria-blocks',version:1,name:'Mi pieza',unit:doc.unit,blocks:[]};selection=null;});resetView();};
$('svg-btn').onclick=()=>download(new Blob([R.exportPiece(doc,view.camera,display)],{type:'image/svg+xml'}),filename()+'.svg');
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());$('help-btn').onclick=()=>$('help-dialog').showModal();
$('generator-btn').onclick=()=>{$('generator-error').textContent='';$('generator-dialog').showModal();};
$('generator-form').onsubmit=async event=>{
  event.preventDefault();if(generating)return;$('generator-error').textContent='';const options={count:$('gen-count').valueAsNumber,ramps:$('gen-ramps').valueAsNumber,footprint:$('gen-footprint').valueAsNumber,height:$('gen-height').valueAsNumber,connected:$('gen-connected').checked,support:$('gen-support').checked,hiddenLines:$('gen-hidden').checked,overhangs:$('gen-overhangs').checked,seed:$('gen-seed').value.trim()};
  try{AxoGenerator.validate(options);}catch(error){$('generator-error').textContent=error.message;return;}
  generating=true;$('generate-btn').disabled=true;$('generate-btn').textContent='Generando…';
  try{await new Promise(resolve=>setTimeout(resolve,30));if(!$('generator-dialog').open)return;const result=AxoGenerator.generate(options),unit=doc.unit;mutate(()=>{doc={...result.document,unit};selection=null;});doc.seed=result.document.seed;persist();resetView();$('generator-dialog').close();toast('Pieza generada · semilla '+doc.seed+(result.hiddenLines.front&&result.hiddenLines.top?' · '+AxoI18n.t('Ocultas en alzado y planta'):''));}
  catch(error){$('generator-error').textContent=error.message;}
  finally{generating=false;$('generate-btn').disabled=false;$('generate-btn').innerHTML=icon('generate')+'Generar pieza';}
};
$('palette-toggle').onclick=()=>{const collapsed=$('palette-content').closest('.palette').dataset.collapsed==='true';document.querySelector('.palette').dataset.collapsed=String(!collapsed);$('palette-toggle').setAttribute('aria-expanded',String(collapsed));};
window.addEventListener('keydown',event=>{if(event.target.closest('input,select,textarea')||document.querySelector('dialog[open]'))return;const key=event.key.toLowerCase();if((event.ctrlKey||event.metaKey)&&key==='z'){event.preventDefault();history(event.shiftKey?1:-1);}else if((event.ctrlKey||event.metaKey)&&key==='s'){event.preventDefault();$('save-btn').click();}else if(key==='a')setMode('add');else if(key==='v')setMode('select');else if(key==='b')setMode('erase');else if(key==='f')fit();else if(key==='r'){if(selected())turnSelected();else $('brush-turn').click();}else if(key==='delete'||key==='backspace'){event.preventDefault();remove();}else if(key==='escape'){choose(null);ghost=null;setMode('select');}});
try{const saved=localStorage.getItem(storageKey);if(saved)doc=G.validate(JSON.parse(saved));}catch{toast('No se pudo recuperar la copia local. Se ha abierto el ejemplo.');}
const language=new URLSearchParams(location.search).get('lang');if(['es','ca','en'].includes(language))$('hub-back').href='../?lang='+language;
if(matchMedia('(max-width:760px)').matches){document.querySelector('.palette').dataset.collapsed='true';$('palette-toggle').setAttribute('aria-expanded','false');}
new ResizeObserver(()=>{width=stage.clientWidth;height=stage.clientHeight;if(firstFit&&width>0&&height>0){firstFit=false;fit();}schedule();}).observe(stage);
refresh();refreshBrush();setMode('add');updateViews();schedule();
