const test=require('node:test'),assert=require('node:assert/strict'),G=require('../geometry.js'),Generator=require('../generator.js');
const b=(id,position=[0,0,0],size=[1,1,1],type='box',turn=0)=>({id,type,position,size,turn});
test('Las mallas tienen normales exteriores y volumen; los cuatro giros de rampa conservan sus límites',()=>{
  for(const type of ['cube','box','ramp'])for(let turn=0;turn<4;turn++){
    const block=b('a',[2,3,1],[2,3,4],type,turn),m=G.mesh(block);assert.ok(G.contains(m,G.mean(m.vertices)));
    for(const f of m.surfaces)assert.ok(G.dot(f.normal,G.sub(G.mean(f.points),G.mean(m.vertices)))>0);
    for(let i=0;i<3;i++){assert.equal(Math.min(...m.vertices.map(p=>p[i])),block.position[i]);assert.equal(Math.max(...m.vertices.map(p=>p[i])),block.position[i]+block.size[i]);}
  }
});
test('La conexión exige superficie común, no esquinas ni aristas, y respeta las caras triangulares',()=>{
  const a=b('a');assert.ok(G.contact(a,b('b',[1,0,0])));assert.ok(!G.contact(a,b('b',[1,1,0])));assert.ok(!G.contact(a,b('b',[1,1,1])));
  const ramp=b('r',[0,0,0],[1,1,1],'ramp');assert.ok(G.contact(ramp,b('b',[1,0,0])));assert.ok(!G.contact(ramp,b('b',[-1,0,0])));
  assert.ok(G.connectivity([a,b('b',[1,0,0]),b('c',[2,0,0])]).connected);assert.equal(G.connectivity([a,b('b',[4,0,0])]).groups,2);
});
test('La unión elimina juntas coplanares y conserva la arista cóncava del escalón',()=>{
  const a=b('a'),flat=G.build([a,b('b',[1,0,0])]),step=G.build([a,b('b',[1,0,0],[1,1,2])]);
  assert.equal(flat.edges.filter(e=>Math.abs(e.a[0]-1)<1e-6&&Math.abs(e.b[0]-1)<1e-6).length,0);
  assert.ok(step.edges.some(e=>e.a[0]===1&&e.b[0]===1&&e.a[2]===1&&e.b[2]===1));
  assert.ok(G.build([a,b('b',[1,0,0])],true).edges.length>flat.edges.length);
});
test('Proyección e inversa coinciden en isométrica, dimétrica, caballera y vistas',()=>{
  for(const camera of Object.values(G.CAMERAS)){const p=[3.2,4.3,1.7],q=G.unproject(G.project(p,camera),camera);assert.ok(G.length(G.sub(p,q))<1e-6);}
  const s=G.scene(G.build([b('a')]),G.CAMERAS.iso);assert.ok(s.segments.some(e=>e.hidden));assert.ok(s.segments.some(e=>!e.hidden));
});
test('La visibilidad distingue una rampa frontal de una posterior y los apoyos completos',()=>{
  const back=b('r',[0,0,0],[1,1,2],'ramp',0),front={...back,turn:2};assert.equal(G.rampVisible(back,[back]),false);assert.equal(G.rampVisible(front,[front]),true);
  assert.ok(G.supported(b('top',[0,0,1]),[b('base')]));assert.ok(!G.supported(b('top',[0,0,1],[2,1,1]),[b('base')]));
  assert.ok(!G.supported(b('top',[0,0,1]),[b('ramp',[0,0,0],[1,1,2],'ramp')]));
});
test('El generador comprueba ocultas reales en alzado Y planta, con o sin ellas',()=>{
  for(const hiddenLines of [false,true])for(let i=0;i<6;i++){
    const options={count:10,ramps:2,footprint:6,height:5,connected:true,support:true,overhangs:hiddenLines,hiddenLines,seed:'test-'+i},out=Generator.generate(options),blocks=out.document.blocks;
    assert.equal(blocks.length,10);assert.equal(blocks.filter(b=>b.type==='ramp').length,2);assert.ok(G.connectivity(blocks).connected);assert.ok(blocks.every(b=>G.supported(b,blocks,!options.overhangs)));
    const views=G.hiddenLineViews(blocks);assert.equal(views.front.length>0,hiddenLines);assert.equal(views.top.length>0,hiddenLines);
    assert.ok(blocks.every(b=>b.position.every((p,k)=>p>=0&&p+b.size[k]<=(k===2?5:6))));
    if(i===0)assert.deepEqual(Generator.generate(options),out);
  }
});
test('Valida archivos, colisiones y configuraciones incompatibles antes de generar',()=>{
  const d={format:'axonometria-blocks',version:1,name:'Pieza',unit:20,blocks:[b('a')]};assert.deepEqual(G.validate(d),d);assert.throws(()=>G.validate({...d,blocks:[b('a'),b('b')]}));assert.throws(()=>G.validate({...d,blocks:[b('a',[NaN,0,0])]}));
  assert.throws(()=>Generator.generate({count:5,ramps:0,hiddenLines:true,support:true,overhangs:false,footprint:6,height:4}));assert.throws(()=>Generator.generate({count:5,ramps:6,footprint:6,height:4}));
});
