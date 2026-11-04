const test=require('node:test'),assert=require('node:assert/strict'),G=require('../geometry.js');global.AxoGeo=G;require('../render.js');require('../sheet.js');const R=global.AxoRender;
const box=(id,position,size)=>({id,type:'box',position,size,turn:0});
const documents=[
  {name:'Cubo',unit:20,blocks:[box('a',[3,4,0],[2,2,2])]},
  {name:'Alta y estrecha',unit:20,blocks:[box('a',[0,0,0],[8,1,1]),box('b',[0,0,1],[1,1,8])]},
  {name:'Rampa',unit:20,blocks:[box('a',[2,2,0],[3,3,1]),{id:'r',type:'ramp',position:[2,2,1],size:[2,3,2],turn:3}]}
];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);
test('Las flechas casi verticales no alejan la proyección y la separación es continua',()=>{
  for(const doc of documents){
    const model=G.build(doc.blocks),vertices=model.meshes.flatMap(m=>m.vertices),span=[0,1,2].map(i=>Math.max(...vertices.map(p=>p[i]))-Math.min(...vertices.map(p=>p[i]))),diagonal=G.length(span);
    for(const side of ['right','left'])for(const key of Object.keys(R.viewNames)){
      const scene=G.scene(model,G.CAMERAS[key]),zero=R.referenceGeometry(doc,key,0,model,scene,side),almost=R.referenceGeometry(doc,key,.001,model,scene,side);
      assert.ok(Math.abs(zero.distance-almost.distance)<diagonal*.001);
      for(const angle of [0,.001,.01,.1,1,2,5,15,30,45,60,90,120,150,170,175]){
        const c=R.referenceGeometry(doc,key,angle,model,scene,side);assert.ok(Number.isFinite(c.distance)&&c.distance>0&&c.distance<diagonal*3,`${doc.name} ${side} ${key} ${angle}: ${c.distance}`);assert.ok((c.target[0]-c.anchor[0])*(side==='left'?-1:1)>=-1e-6);
        const sourceMax=Math.max(...vertices.map(p=>G.dot(G.project(p,G.CAMERAS[key]).slice(0,2),c.normal))),solvedMin=Math.min(...vertices.map(p=>G.dot(G.add(G.project(p,c.auxiliaryCamera).slice(0,2),c.offset),c.normal)));
        assert.ok(solvedMin-sourceMax>.7,`${key} ${angle}: silhouette overlap`);
      }
    }
  }
});
test('Al girar hacia ambos lados, las proyecciones caben en su fila y las figuras quedan al lado opuesto',()=>{
  for(const doc of documents){
    const model=G.build(doc.blocks),vertices=model.meshes.flatMap(m=>m.vertices),scenes=Object.fromEntries(Object.keys(R.viewNames).map(key=>[key,G.scene(model,G.CAMERAS[key])]));
    for(const side of ['right','left'])for(const views of [['front','top','right'],Object.keys(R.viewNames)])for(const labels of [true,false])for(const header of [true,false])for(const footer of [true,false]){
      const top=header?34:10,bottom=footer?183:200,baseline=R.changeLayout(doc,R.sheetOptions({mode:'change',side,views,labels}),model,top,bottom,scenes);
      for(const angle of [0,.001,5,45,90,135,175]){
        const angles=Object.fromEntries(views.map(key=>[key,angle])),o=R.sheetOptions({mode:'change',side,views,labels,angles}),layout=R.changeLayout(doc,o,model,top,bottom,scenes);assert.ok(layout.scale>0);
        for(const [i,e]of layout.entries.entries()){
          near(e.row.center,baseline.entries[i].row.center);near(e.transform(e.construction.bounds.center)[1],e.row.center);
          if(side==='left')assert.ok(e.transform(e.construction.sourceBounds.min)[0]>=208-1e-5);else assert.ok(e.transform(e.construction.sourceBounds.max)[0]<=89+1e-5);
          const c=e.construction,points=[...vertices.map(p=>G.project(p,G.CAMERAS[e.key])),...vertices.map(p=>G.add(G.project(p,c.auxiliaryCamera).slice(0,2),c.offset)),c.target];
          for(const p of points){const q=e.transform(p);assert.ok(q[0]>=17-1e-5&&q[0]<=280+1e-5,`${doc.name} ${e.key} ${angle}: x ${q[0]}`);assert.ok(q[1]>=e.row.top-1e-5&&q[1]<=e.row.bottom+1e-5,`${doc.name} ${e.key} ${angle}: y ${q[1]}`);}
          const mark=e.transform(c.target),vertex=e.transform(G.add(G.project(c.anchorWorld,c.auxiliaryCamera).slice(0,2),c.offset));near(mark[0],vertex[0]);near(mark[1],vertex[1]);
        }
      }
    }
  }
});
test('Elegir izquierda conserva las medidas y hace coincidir la solución con la punta de la flecha',()=>{
  const doc=documents[2],model=G.build(doc.blocks),vertices=model.meshes.flatMap(m=>m.vertices);
  for(const key of Object.keys(R.viewNames))for(const angle of [0,45,90,135,175]){
    const c=R.referenceGeometry(doc,key,angle,model,undefined,'left'),anchor=G.add(G.project(c.anchorWorld,c.auxiliaryCamera).slice(0,2),c.offset);
    near(anchor[0],c.target[0]);near(anchor[1],c.target[1]);near(G.length(c.auxiliaryCamera.right),1);near(G.length(c.auxiliaryCamera.up),1);near(G.dot(c.auxiliaryCamera.right,c.auxiliaryCamera.up),0);
    for(const p of vertices){const source=G.sub(G.project(p,G.CAMERAS[key]).slice(0,2),c.anchor),solved=G.sub(G.add(G.project(p,c.auxiliaryCamera).slice(0,2),c.offset),c.target);near(G.dot(source,c.direction),G.dot(solved,c.direction));}
  }
  assert.equal(R.sheetOptions({}).side,'right');assert.throws(()=>R.sheetOptions({side:'other'}));const svg=R.sheet(doc,{mode:'change',side:'left',solution:true});assert.match(svg,/data-projection-side="left"/);assert.match(svg,/auxiliary-solution/);
});
