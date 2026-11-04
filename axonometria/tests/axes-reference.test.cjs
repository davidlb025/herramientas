const test=require('node:test'),assert=require('node:assert/strict'),G=require('../geometry.js');global.AxoGeo=G;require('../render.js');require('../sheet.js');const R=global.AxoRender;
const doc={name:'Pieza',unit:20,blocks:[{id:'a',type:'box',position:[3,4,0],size:[2,2,1],turn:0},{id:'b',type:'ramp',position:[3,4,1],size:[2,2,1],turn:2}]};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);
test('Los ejes de usuario son X ancho, Y vertical y Z profundidad sin alterar los datos anteriores',()=>{
  assert.deepEqual(G.userCoordinates([3,4,2]),[3,2,4]);assert.deepEqual(G.worldCoordinates([3,2,4]),[3,4,2]);const before=JSON.stringify(doc);G.build(doc.blocks);assert.equal(JSON.stringify(doc),before);
  assert.deepEqual(G.USER_AXES.map(a=>[a.name,a.world]),[['X',[1,0,0]],['Y',[0,0,1]],['Z',[0,1,0]]]);
});
test('En la isométrica X sale a la izquierda, Y sube y Z sale a la derecha a 120 grados',()=>{
  const [x,y,z]=G.USER_AXES.map(axis=>G.project(axis.world,G.CAMERAS.iso).slice(0,2));assert.ok(x[0]<0&&x[1]>0);near(y[0],0);assert.ok(y[1]<0);assert.ok(z[0]>0&&z[1]>0);
  for(const [a,b]of [[x,y],[x,z],[y,z]])near(G.dot(a,b)/(G.length(a)*G.length(b)),-.5);
});
test('El origen local es el punto posterior y coincide para pieza y ejes sin recortes independientes',()=>{
  const rect={x:166,y:40,w:116,h:135};
  for(const camera of [G.CAMERAS.iso,G.CAMERAS.dimetric,G.CAMERAS.cavalier]){
    const layout=R.axonLayout(doc,camera,rect),origin=layout.transform(G.project(layout.minimum,camera));near(origin[0],layout.origin[0]);near(origin[1],layout.origin[1]);
    const points=doc.blocks.flatMap(b=>G.mesh(b).vertices);for(const p of points){assert.ok(G.dot(G.sub(p,layout.minimum),camera.d)>=-1e-6);const q=layout.transform(G.project(p,camera));assert.ok(q[0]>=rect.x&&q[0]<=rect.x+rect.w&&q[1]>=rect.y&&q[1]<=rect.y+rect.h);}
    for(const axis of layout.axes)assert.ok(axis.point[0]>=rect.x&&axis.point[0]<=rect.x+rect.w&&axis.point[1]>=rect.y&&axis.point[1]<=rect.y+rect.h);
  }
});
test('La referencia nace en un vértice real y la nueva proyección conserva su cota o alejamiento',()=>{
  const vertices=doc.blocks.flatMap(b=>G.mesh(b).vertices),minimum=[0,1,2].map(i=>Math.min(...doc.blocks.map(b=>b.position[i])));
  for(const key of Object.keys(R.viewNames))for(const angle of [0,30,45,90,175]){
    const ref=R.referenceGeometry(doc,key,angle);assert.ok(vertices.some(p=>G.length(G.sub(p,ref.anchorWorld))<1e-6));
    const delta=G.sub(ref.target,ref.anchor);near(G.dot(delta,ref.direction),0);near(G.length(delta),ref.distance);near(ref.depth,Math.abs(G.dot(G.sub(ref.anchorWorld,minimum),G.CAMERAS[key].d)));assert.ok(ref.depth>0);
  }
});
test('La flecha sigue anclada al mismo vértice al girarla y no introduce nombres de punto',()=>{
  for(const key of Object.keys(R.viewNames)){const a=R.referenceGeometry(doc,key,15),b=R.referenceGeometry(doc,key,130);assert.deepEqual(a.anchorWorld,b.anchorWorld);assert.deepEqual(a.sourceBounds,b.sourceBounds);}
  const svg=R.sheet(doc,{mode:'change'});assert.doesNotMatch(svg,/view-frame/);
  for(const group of svg.split('<g data-reference-view=').slice(1)){const reference=group.slice(0,group.indexOf('</g></g>'));assert.doesNotMatch(reference,/<text|reference-origin|reference-line/);assert.match(reference,/new-projection-arrow/);assert.match(reference,/new-projection-point/);}
});
