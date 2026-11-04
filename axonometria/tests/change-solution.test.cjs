const test=require('node:test'),assert=require('node:assert/strict'),G=require('../geometry.js');global.AxoGeo=G;const I=require('../i18n.js');require('../render.js');require('../sheet.js');const R=global.AxoRender;
const doc={name:'Escalón',unit:20,blocks:[{id:'a',type:'box',position:[3,4,0],size:[3,2,1],turn:0},{id:'b',type:'box',position:[3,4,1],size:[1,2,3],turn:0}]};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`),vertices=doc.blocks.flatMap(b=>G.mesh(b).vertices);
test('El cambio de alzado horizontal da un perfil con profundidad y altura reales',()=>{
  const c=R.referenceGeometry(doc,'front',90),b=G.bounds(doc.blocks,c.auxiliaryCamera);
  near(b.width,2);near(b.height,4);
  for(let i=0;i<3;i++){near(c.auxiliaryCamera.right[i],[0,1,0][i]);near(c.auxiliaryCamera.up[i],[0,0,1][i]);near(c.auxiliaryCamera.d[i],[1,0,0][i]);}
});
test('La solución transfiere coordenadas completas y el vértice llega exactamente a la marca',()=>{
  for(const key of Object.keys(R.viewNames))for(const angle of [0,30,45,90,130,175]){
    const c=R.referenceGeometry(doc,key,angle),p=G.add(G.project(c.anchorWorld,c.auxiliaryCamera).slice(0,2),c.offset);
    near(p[0],c.target[0]);near(p[1],c.target[1]);
    near(G.length(c.auxiliaryCamera.right),1);near(G.length(c.auxiliaryCamera.up),1);near(G.length(c.auxiliaryCamera.d),1);near(G.dot(c.auxiliaryCamera.right,c.auxiliaryCamera.up),0);
    const camera=G.CAMERAS[key],minimum=[0,1,2].map(i=>Math.min(...doc.blocks.map(b=>b.position[i])));
    for(const world of vertices){
      const delta=G.sub(G.project(world,camera),c.anchor),solved=G.sub(G.add(G.project(world,c.auxiliaryCamera).slice(0,2),c.offset),c.target),depth=Math.abs(G.dot(G.sub(world,minimum),camera.d));
      near(G.dot(solved,c.direction),G.dot(delta.slice(0,2),c.direction));near(G.dot(solved,c.normal),depth-c.depth);
    }
  }
});
test('Las figuras parten del margen izquierdo y fuentes y soluciones caben a la misma escala',()=>{
  for(const views of [['front'],['front','top','right'],Object.keys(R.viewNames)])for(const labels of [true,false])for(const angles of [{},{front:0,top:175,right:45,left:130,back:90,bottom:30}]){
    const o=R.sheetOptions({mode:'change',views,labels,angles}),layout=R.changeLayout(doc,o,G.build(doc.blocks),34,183);assert.ok(layout.scale>0);
    for(const e of layout.entries){
      near(e.transform(e.construction.sourceBounds.min)[0],17);
      const c=e.construction,points=[...vertices.map(p=>G.project(p,G.CAMERAS[e.key])),...vertices.map(p=>G.add(G.project(p,c.auxiliaryCamera).slice(0,2),c.offset)),c.target];
      for(const p of points){const q=e.transform(p);assert.ok(q[0]>=13-1e-5&&q[0]<=284+1e-5,`${e.key}: x ${q[0]}`);assert.ok(q[1]>=34-1e-5&&q[1]<=183+1e-5,`${e.key}: y ${q[1]}`);}
    }
  }
});
test('La solución tiene geometría auxiliar completa y ocultas; el ejercicio solo la flecha',()=>{
  const o={mode:'change'},base=R.sheet(doc,o),solved=R.sheet(doc,{...o,solution:true});assert.doesNotMatch(base,/auxiliary-solution/);assert.equal((solved.match(/data-purpose="auxiliary-solution"/g)||[]).length,3);assert.match(solved,/data-sheet-kind="solution"/);assert.match(solved,/stroke-dasharray/);
  const arrows=s=>[...s.matchAll(/data-purpose="new-projection-arrow" d="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(arrows(base),arrows(solved));
});
test('Los nombres de vista son opcionales en cada modalidad y en las soluciones',()=>{
  for(const mode of ['views','axes','change'])for(const solution of [false,true])for(const labels of [true,false]){
    const svg=R.sheet(doc,{mode,solution,labels,header:false,footer:false});assert.equal((svg.match(/data-purpose="view-label"/g)||[]).length,labels?3:0);if(!labels)assert.doesNotMatch(svg,/>Alzado<|>Planta<|>Perfil derecho</);
  }
  I.setLanguage('ca');assert.match(R.sheet(doc,{mode:'change',solution:true}),/Canvi de pla · solució/);assert.equal(I.t('Mostrar nombres de las vistas'),'Mostra els noms de les vistes');I.setLanguage('es');
});
