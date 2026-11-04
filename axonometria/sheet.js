(function(root){
  'use strict';
  const G=root.AxoGeo,R=root.AxoRender,t=s=>root.AxoI18n?root.AxoI18n.t(s):s,n=x=>Number(x.toFixed(4)),views=['front','top','right','left','back','bottom'],names={front:'Alzado',top:'Planta',right:'Perfil derecho',left:'Perfil izquierdo',back:'Alzado posterior',bottom:'Planta inferior'},defaults={mode:'views',views:['front','top','right'],header:true,footer:true,labels:true,hidden:true,dots:false,projection:'iso',side:'right',angles:{front:90,top:90,right:90,left:90,back:90,bottom:90}};
  function options(input={}){
    const out={...defaults,...input,angles:{...defaults.angles,...input.angles},views:[...new Set(input.views??defaults.views)].filter(v=>views.includes(v))};
    if(!['views','axes','change'].includes(out.mode))throw Error('Elige una modalidad de lámina válida.');
    if(!out.views.length)throw Error('Selecciona al menos una vista.');
    if(!['left','right'].includes(out.side))throw Error('Elige un sentido de proyección válido.');
    for(const key of out.views)if(!Number.isFinite(Number(out.angles[key]))||Number(out.angles[key])<0||Number(out.angles[key])>175)throw Error('Las direcciones deben ser ángulos válidos.');
    return out;
  }
  function pointBounds(points){
    const min=[0,1].map(i=>Math.min(...points.map(p=>p[i]))),max=[0,1].map(i=>Math.max(...points.map(p=>p[i])));
    return{min,max,center:G.mul(G.add(min,max),.5),width:Math.max(.5,max[0]-min[0]),height:Math.max(.5,max[1]-min[1])};
  }
  function referenceGeometry(doc,key,angle,model=G.build(doc.blocks),scene=G.scene(model,G.CAMERAS[key]),side='right'){
    const camera=G.CAMERAS[key],shapeBounds=G.bounds(doc.blocks,camera),minimum=[0,1,2].map(i=>Math.min(...doc.blocks.map(b=>b.position[i]))),visible=scene.segments.filter(s=>!s.hidden),vertices=model.meshes.flatMap(m=>m.vertices);
    const on=(p,s)=>{const d=G.sub(s.b,s.a).slice(0,2),q=G.sub(p,s.a).slice(0,2),dd=G.dot(d,d);return dd>1e-10&&Math.abs(d[0]*q[1]-d[1]*q[0])<1e-6*Math.sqrt(dd)&&G.dot(q,d)>=-1e-6&&G.dot(q,d)<=dd+1e-6;};
    const corner=p=>{const incident=visible.filter(s=>on(p,s)).map(s=>G.unit(G.sub(s.b,s.a).slice(0,2)));return incident.some((a,i)=>incident.some((b,j)=>i!==j&&Math.abs(a[0]*b[1]-a[1]*b[0])>1e-5));};
    const candidates=vertices.map(world=>{const p=G.project(world,camera),depth=Math.abs(G.dot(G.sub(world,minimum),camera.d));return{world,p,depth,corner:corner(p)};});
    const sign=side==='left'?-1:1,pool=candidates.filter(v=>v.corner&&v.depth>1e-6),fallback=candidates.filter(v=>v.corner),anchor=(pool.length?pool:fallback.length?fallback:candidates).sort((a,b)=>sign*(b.p[0]-a.p[0])||b.p[1]-a.p[1]||b.depth-a.depth)[0],radians=Number(angle)*Math.PI/180;
    const direction=[Math.cos(radians),-sign*Math.sin(radians)],normal=[sign*Math.sin(radians),Math.cos(radians)],depthSign=Math.sign(G.dot(G.sub(anchor.world,minimum),camera.d))||1;
    // Preserve the coordinate along the implicit fold axis and transfer the omitted
    // coordinate onto the arrow direction. The given point fixes the translation.
    const tangent=G.sub(G.mul(camera.right,direction[0]),G.mul(camera.up,direction[1])),depthAxis=G.mul(camera.d,depthSign),right=G.add(G.mul(tangent,direction[0]),G.mul(depthAxis,normal[0])),up=G.mul(G.add(G.mul(tangent,direction[1]),G.mul(depthAxis,normal[1])),-1),auxiliaryCamera={right,up,d:G.cross(right,up)},anchorProjection=G.project(anchor.world,auxiliaryCamera),relative=vertices.map(world=>G.sub(G.project(world,auxiliaryCamera),anchorProjection)),sourcePoints=vertices.map(p=>G.project(p,camera)),gap=Math.max(.75,Math.min(2,shapeBounds.width*.35));
    // Separate the two silhouettes along the arrow itself. Dividing a horizontal
    // clearance by normal.x sent near-vertical projections arbitrarily far away.
    const sourceEdge=Math.max(...sourcePoints.map(p=>G.dot(G.sub(p,anchor.p).slice(0,2),normal))),auxiliaryEdge=Math.min(...relative.map(p=>G.dot(p.slice(0,2),normal))),distance=sourceEdge-auxiliaryEdge+gap,target=G.add(anchor.p.slice(0,2),G.mul(normal,distance)),offset=G.sub(target,anchorProjection.slice(0,2)),auxiliaryPoints=relative.map(p=>G.add(target,p.slice(0,2))),bounds=pointBounds([...sourcePoints,...auxiliaryPoints,anchor.p,target]);
    return{anchor:anchor.p.slice(0,2),anchorWorld:anchor.world,depth:anchor.depth,direction,normal,distance,target,bounds,sourceBounds:shapeBounds,auxiliaryCamera,offset,auxiliaryBounds:pointBounds(auxiliaryPoints)};
  }
  function reference(construction,transform,key){
    const a=transform(construction.anchor),target=transform(construction.target),travel=G.unit(G.sub(target,a)),across=[-travel[1],travel[0]],head=1.7,wing=sign=>G.add(G.sub(target,G.mul(travel,head)),G.mul(across,sign*head*.45)),w1=wing(1),w2=wing(-1);
    return`<g data-reference-view="${key}" data-center-x="${n(a[0])}" data-center-y="${n(a[1])}" data-vertex="${G.userCoordinates(construction.anchorWorld).map(n).join(' ')}"><path class="reference-hit" d="M${n(a[0])} ${n(a[1])}L${n(target[0])} ${n(target[1])}" stroke="transparent" stroke-width="6" fill="none" pointer-events="stroke"/><g data-purpose="new-projection"><path data-purpose="new-projection-arrow" d="M${n(a[0])} ${n(a[1])}L${n(target[0])} ${n(target[1])}M${n(w1[0])} ${n(w1[1])}L${n(target[0])} ${n(target[1])}L${n(w2[0])} ${n(w2[1])}" stroke="#a56e25" stroke-width=".3" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle data-purpose="new-projection-point" cx="${n(target[0])}" cy="${n(target[1])}" r=".62" fill="#fff" stroke="#a56e25" stroke-width=".3"/></g></g>`;
  }
  function changeLayout(doc,o,model,bodyTop,bodyBottom,scenes={}){
    const entries=o.views.map(key=>{const scene=scenes[key]||G.scene(model,G.CAMERAS[key]);return{key,scene,construction:referenceGeometry(doc,key,o.angles[key],model,scene,o.side)};}),title=o.labels?8:3,gap=6,H=bodyBottom-bodyTop,rowHeight=(H-gap*(entries.length-1))/entries.length,drawingHeight=rowHeight-title-2,left=o.side==='left';
    // Centre each complete construction inside its own row. Keep the source in
    // the opposite side column and use the available height at one shared scale.
    const scale=Math.min(22,...entries.flatMap(({construction:c})=>[drawingHeight/c.bounds.height,263/c.bounds.width,72/Math.max(.5,left?c.bounds.max[0]-c.sourceBounds.min[0]:c.sourceBounds.max[0]-c.bounds.min[0])]));
    for(const [index,entry]of entries.entries()){
      const {construction:c}=entry,y=bodyTop+index*(rowHeight+gap),center=y+title+1+drawingHeight/2;
      entry.title=[left?280:17,y+4];entry.row={top:y,bottom:y+rowHeight,center};entry.transform=p=>[left?280+(p[0]-c.bounds.max[0])*scale:17+(p[0]-c.bounds.min[0])*scale,center+(p[1]-c.bounds.center[1])*scale];
    }
    return{entries,scale};
  }
  function axonLayout(doc,camera,rect){
    const minimum=[0,1,2].map(i=>Math.min(...doc.blocks.map(b=>b.position[i]))),maximum=[0,1,2].map(i=>Math.max(...doc.blocks.map(b=>b.position[i]+b.size[i]))),spans=G.sub(maximum,minimum),axes=G.USER_AXES.map(axis=>{const index=axis.world.indexOf(1),extent=Math.max(2,spans[index]+.7);return{...axis,end:G.mul(axis.world,extent)};}),points=[...doc.blocks.flatMap(b=>G.mesh(b).vertices.map(p=>G.sub(p,minimum))),[0,0,0],...axes.map(axis=>axis.end)].map(p=>G.project(p,camera)),min=[0,1].map(i=>Math.min(...points.map(p=>p[i]))),max=[0,1].map(i=>Math.max(...points.map(p=>p[i]))),center=G.mul(G.add(min,max),.5),scale=Math.min((rect.w-10)/Math.max(.5,max[0]-min[0]),(rect.h-10)/Math.max(.5,max[1]-min[1])),map=p=>[rect.x+rect.w/2+(p[0]-center[0])*scale,rect.y+rect.h/2+(p[1]-center[1])*scale],origin=map(G.project([0,0,0],camera));
    return{minimum,origin,axes:axes.map(axis=>({...axis,point:map(G.project(axis.end,camera))})),transform:p=>map(G.sub(p,G.project(minimum,camera)))};
  }
  function axes(layout){
    const origin=layout.origin;return`<g data-purpose="axon-axes">${layout.axes.map(axis=>`<path data-axis="${axis.name}" d="M${n(origin[0])} ${n(origin[1])}L${n(axis.point[0])} ${n(axis.point[1])}" stroke="${axis.color}" stroke-width=".28" fill="none"/><text x="${n(axis.point[0]+1)}" y="${n(axis.point[1]-1)}" font-size="2.8" fill="${axis.color}">${axis.name}</text>`).join('')}<circle data-purpose="axon-origin" cx="${n(origin[0])}" cy="${n(origin[1])}" r=".45" fill="#596977"/></g>`;
  }
  function sheet(doc,input={}){
    if(!doc?.blocks?.length)throw Error('No hay bloques para esta lámina.');
    const o=options(input),solution=!!o.solution&&o.mode!=='views',model=G.build(doc.blocks),placements={right:[0,1],front:[1,1],left:[2,1],back:[3,1],top:[1,2],bottom:[1,0]},bodyTop=o.header?34:10,bodyBottom=o.footer?183:200,H=bodyBottom-bodyTop,W=132,gap=7,padX=9,padY=o.labels?13:5,bounds={},cols={},rows={},scenes={};
    for(const key of o.views){scenes[key]=G.scene(model,G.CAMERAS[key]);const b=bounds[key]=G.bounds(doc.blocks,G.CAMERAS[key]),[col,row]=placements[key];cols[col]=Math.max(cols[col]||0,b.width);rows[row]=Math.max(rows[row]||0,b.height);}
    const cmin=Math.min(...Object.keys(cols).map(Number)),cmax=Math.max(...Object.keys(cols).map(Number)),rmin=Math.min(...Object.keys(rows).map(Number)),rmax=Math.max(...Object.keys(rows).map(Number));
    for(let c=cmin;c<=cmax;c++)if(!cols[c])cols[c]=.5;for(let r=rmin;r<=rmax;r++)if(!rows[r])rows[r]=.5;
    const nc=cmax-cmin+1,nr=rmax-rmin+1,sumX=Object.values(cols).reduce((a,b)=>a+b,0),sumY=Object.values(rows).reduce((a,b)=>a+b,0),change=o.mode==='change'?changeLayout(doc,o,model,bodyTop,bodyBottom,scenes):null,k=change?change.scale:Math.min((W-nc*padX-gap*(nc-1))/sumX,(H-nr*padY-gap*(nr-1))/sumY,22);
    if(k<=0)throw Error('No caben las vistas elegidas en la lámina.');
    const totalW=sumX*k+nc*padX+gap*(nc-1),totalH=sumY*k+nr*padY+gap*(nr-1),xs={},ys={};let x=13+(W-totalW)/2,y=bodyTop+(H-totalH)/2;
    for(let c=cmin;c<=cmax;c++){xs[c]=x;x+=cols[c]*k+padX+gap;}for(let r=rmin;r<=rmax;r++){ys[r]=y;y+=rows[r]*k+padY+gap;}
    let content='<g font-family="Segoe UI,Arial,sans-serif">';
    if(o.header){const title={views:'Vistas ortogonales',axes:solution?'Axonometría · solución':'Axonometría con ejes',change:solution?'Cambio de plano · solución':'Cambio de plano · dirección por vista'}[o.mode];content+=`<g data-purpose="sheet-header"><text x="13" y="16" font-size="5" font-weight="600" fill="#25323e">${R.esc(doc.name)}</text><text x="13" y="23" font-size="2.8" fill="#596977">${R.esc(t(title))}</text><path d="M13 28H284" stroke="#c4cfd9" stroke-width=".2"/></g>`;}
    if(change)for(const {key,scene,construction:c,transform,title}of change.entries){
      content+=`<g data-view="${key}">`;
      if(o.labels)content+=`<text data-purpose="view-label" x="${n(title[0])}" y="${n(title[1])}" text-anchor="${o.side==='left'?'end':'start'}" font-size="2.7" fill="#596977">${R.esc(t(names[key]))}</text>`;
      content+=`<g data-purpose="source-view">${R.paths(scene,transform,{hidden:solution||o.hidden,stroke:.28})}</g>`;
      if(solution)content+=`<g data-purpose="auxiliary-solution">${R.paths(G.scene(model,c.auxiliaryCamera),p=>transform(G.add(p.slice(0,2),c.offset)),{hidden:true,stroke:.34})}</g>`;
      content+=reference(c,transform,key)+'</g>';
    }
    else for(const key of o.views){
      const b=bounds[key],[col,row]=placements[key],cell={x:xs[col],y:ys[row],w:cols[col]*k+padX,h:rows[row]*k+padY},center=[cell.x+cell.w/2,cell.y+(o.labels?8:padY/2)+rows[row]*k/2],transform=p=>[center[0]+(p[0]-b.center[0])*k,center[1]+(p[1]-b.center[1])*k];
      content+=`<g data-view="${key}">`;
      if(o.labels)content+=`<text data-purpose="view-label" x="${n(center[0])}" y="${n(cell.y+4)}" text-anchor="middle" font-size="2.7" fill="#596977">${R.esc(t(names[key]))}</text>`;
      content+=R.paths(scenes[key],transform,{hidden:solution||o.hidden,stroke:.28})+'</g>';
    }
    if(o.mode==='axes'){
      const camera=o.camera||G.CAMERAS[o.projection]||G.CAMERAS.iso,rect={x:166,y:bodyTop+10,w:116,h:H-14},layout=axonLayout(doc,camera,rect);
      content+=`<g data-purpose="drawing-area"><path d="M155 ${bodyTop}V${bodyBottom}" stroke="#dce3e9" stroke-width=".2"/><text x="170" y="${bodyTop+4}" font-size="3" font-weight="600" fill="#25323e">${R.esc(t(solution?'Axonometría · solución':'Axonometría con ejes'))}</text>`;
      if(o.dots&&!solution)for(let row=0;row<34;row++)for(let col=0;col<19;col++){const px=rect.x+col*6+(row%2)*3,py=rect.y+row*5.196;if(px<rect.x+rect.w&&py<rect.y+rect.h)content+=`<circle cx="${n(px)}" cy="${n(py)}" r=".12" fill="#dce3e9"/>`;}
      content+=axes(layout);if(solution)content+=R.paths(G.scene(model,camera),layout.transform,{hidden:true,stroke:.34});content+='</g>';
    }
    if(o.footer){const dims=[0,1,2].map(i=>doc.blocks.length?Math.max(...doc.blocks.map(b=>b.position[i]+b.size[i]))-Math.min(...doc.blocks.map(b=>b.position[i])):0),scaleText=k/doc.unit>=1?(k/doc.unit).toFixed(2)+':1':'1:'+(doc.unit/k).toFixed(2);content+=`<g data-purpose="sheet-footer"><path d="M13 188H284" stroke="#c4cfd9" stroke-width=".2"/><text x="13" y="195" font-size="2.7" fill="#596977">${t('Módulo')}: ${doc.unit} mm · ${t('Envolvente')} X/Y/Z: ${G.userCoordinates(dims).map(d=>d*doc.unit).join(' × ')} mm · ${doc.blocks.length} ${t('bloques')}</text><text x="284" y="195" font-size="2.7" text-anchor="end" fill="#596977">${t('Vistas a escala')} ${scaleText} · ${t('Primer diedro')}</text><text x="13" y="202" font-size="2.5" fill="#596977">${t('Axonometría')} · ${t('Taller de piezas')}${doc.seed?' · '+t('Semilla')+': '+R.esc(doc.seed):''}</text><text x="284" y="202" text-anchor="end" font-size="2.5" fill="#596977">${solution?t('Solución'):o.mode==='views'?t('Vistas ortogonales'):o.mode==='change'?t('Cambio de plano'):t('Nombre y grupo')+': __________________________'}</text></g>`;}
    content+='</g>';const kind=solution?'solution':o.mode==='views'?'views':o.mode==='change'?'change':'exercise';
    return R.svgDocument(content,297,210,doc.name+' · '+t(solution?'Solución':{views:'Vistas ortogonales',axes:'Axonometría con ejes',change:'Cambio de plano'}[o.mode])).replace('width="297" height="210"','width="297mm" height="210mm"').replace('<svg ',`<svg data-sheet-mode="${o.mode}" data-sheet-kind="${kind}" data-projection-side="${o.side}" `);
  }
  Object.assign(R,{sheet,sheetOptions:options,viewNames:names,sheetDefaults:defaults,referenceGeometry,axonLayout,changeLayout});
})(globalThis);
