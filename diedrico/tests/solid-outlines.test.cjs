const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../geometry.js');global.Geo=G;require('../sheet.js');
const e=(type,props={})=>({id:'s',type,name:'Sólido',color:'#327d69',position:[20,-12,40],rotation:[17,23,31],size:[80,60,50],sides:5,visible:true,locked:false,...props});
const doc=entity=>({format:'diedrico-web',version:1,name:'Edición',entities:[entity],grid:10});
const vec=(a,b)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-6,`${a} != ${b}`));

test('La base editable reconstruye las aristas de todos los sólidos conservando altura y posición',()=>{
  for(const type of ['box','prism','pyramid','cylinder','cone'])for(const n of [3,4,7,24,64]){
    const source=e(type),next=G.withPlaneOutline(source,G.regularOutline(source,n)),m=G.mesh(next),apex=['pyramid','cone'].includes(type);
    assert.equal(next.type,apex?'pyramid':'prism');assert.equal(next.sides,n);assert.equal(m.edges.length,(apex?2:3)*n);assert.equal(m.vertices.length,apex?n+1:2*n);assert.equal(m.curved,false);
    vec(next.position,source.position);vec(next.rotation,source.rotation);assert.equal(next.size[2],50);
    assert.deepEqual(G.validate(JSON.parse(JSON.stringify(doc(next)))).entities[0],next);
    for(const face of m.faces)assert.ok(face.every(i=>i>=0&&i<m.vertices.length));
  }
});

test('Mover una arista de prisma desplaza sus dos extremos en ambas bases y permite dividir y eliminar',()=>{
  const original=e('prism'),next=G.editPlane(original,'edge',1,[3,-2]),a=G.mesh(original),b=G.mesh(next),movement=G.rotate([3,-2,0],original.rotation);
  for(let i=0;i<a.vertices.length;i++)vec(b.vertices[i],[1,2,6,7].includes(i)?G.add(a.vertices[i],movement):a.vertices[i]);
  const split=G.editPlane(next,'split',1);assert.equal(split.sides,6);assert.equal(G.mesh(split).edges.length,18);
  const restored=G.editPlane(split,'delete',2);assert.equal(restored.sides,5);G.mesh(restored).vertices.forEach((p,i)=>vec(p,b.vertices[i]));
  assert.equal(next.size[2],original.size[2]);assert.equal(original.outline,undefined);
});

test('Editar una pirámide mantiene su ápice y rechaza bases que cruzan caras laterales',()=>{
  const original=e('pyramid'),apex=G.mesh(original).vertices.at(-1),next=G.editPlane(original,'vertex',0,[4,3]);
  vec(G.mesh(next).vertices.at(-1),apex);assert.equal(G.mesh(G.editPlane(next,'split',0)).edges.length,12);
  assert.throws(()=>G.withPlaneOutline(original,[[10,10],[30,10],[30,30],[10,30]]));
});

test('Un prisma cóncavo no oculta los puntos situados en el entrante y exporta todas sus vistas',()=>{
  const source=e('prism',{rotation:[0,0,0],position:[0,0,0]}),solid=G.withPlaneOutline(source,[[-40,-30],[40,-30],[40,-10],[-10,-10],[-10,30],[-40,30]]);
  const scene=G.projectedScene([solid],G.CAMERAS.top),triangles=G.faceTriangles(G.mesh(solid)).map(tri=>tri.map(p=>G.project(p,G.CAMERAS.top)));
  const notch=G.project([15,15,0],G.CAMERAS.top),inside=G.project([-25,15,0],G.CAMERAS.top);
  assert.ok(triangles.every(tri=>G.depthAt(notch,...tri)===null));assert.ok(triangles.some(tri=>G.depthAt(inside,...tri)!==null));
  assert.ok(scene.segments.length);const out=Sheet.create(doc(solid),{views:Object.keys(G.VIEW_NAMES),pointLabels:true});assert.ok(out.fits);assert.doesNotMatch(out.svg,/NaN|Infinity/);
});

test('Guardar conserva el contorno tras escalas y giros y valida límites y contornos incompatibles',()=>{
  const edited=G.editPlane(e('box'),'split',0),turned=G.rotateEntity({...edited,size:edited.size.map(v=>v*1.5)},[1,2,3],42),saved=G.validate(doc(turned)).entities[0];
  assert.deepEqual(G.mesh(saved),G.mesh(turned));
  for(const n of [2,65,3.5,NaN])assert.throws(()=>G.regularOutline(edited,n));
  assert.throws(()=>G.validate(doc({...edited,sides:3})));assert.throws(()=>G.validate(doc({...edited,type:'point'})));
});
