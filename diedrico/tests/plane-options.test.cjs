const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../geometry.js'),B=require('../batch.js'),I=require('../i18n.js');global.Geo=G;require('../sheet.js');
const e=(id,type='plane',props={})=>({id,type,name:id,color:'#327d69',position:[0,0,0],rotation:[17,23,31],size:[50,40,30],sides:5,visible:true,locked:false,...props});
const doc=entities=>({format:'diedrico-web',version:1,name:'Planos',entities,grid:10});
const config={quantity:1,total:[6,6],planes:[6,6],lines:[0,0],solids:[0,0]};
function random(seed=7){return()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
const labels=(svg,id)=>[...svg.matchAll(/<text data-purpose="vertex-label" data-entity="([^"]+)"[^>]*>([^<]*)<\/text>/g)].filter(m=>!id||m[1]===id).map(m=>m[2].replaceAll('&apos;',"'"));
const view=(svg,key)=>svg.split(`data-view="${key}"`)[1].split('</g></g>')[0];

test('El filtro de aristas admite selecciones únicas y combinadas y rechaza entradas inválidas',()=>{
  assert.equal(B.parsePlaneSides('  '),null);assert.deepEqual(B.parsePlaneSides('3'),[3]);assert.deepEqual(B.parsePlaneSides('3, 4; 5 3'),[3,4,5]);
  for(const value of ['2','65','3.5','3, letras','3-6'])assert.throws(()=>B.parsePlaneSides(value));
  for(const planeSides of [[],[2],[65],[3.5],'3'])assert.throws(()=>B.validate({...config,planeSides}));
});

test('Cada plano del lote respeta la lista incluso con plantillas circulares y contornos distintos',()=>{
  const source=doc([e('circle','circle'),e('polygon','polygon'),G.withPlaneOutline(e('custom'),[[0,0],[40,0],[35,20],[20,30],[0,20]])]),before=JSON.stringify(source),rnd=random();
  for(const planeSides of [[3],[3,4],[7,11],[64]])for(let i=0;i<6;i++){
    const d=B.create(source,{...config,planeSides},i,rnd).document;assert.equal(d.entities.length,6);
    for(const p of d.entities){assert.ok(G.planar(p));assert.notEqual(p.type,'circle');assert.ok(planeSides.includes(G.mesh(p).edges.length));}G.validate(d);
  }
  assert.equal(JSON.stringify(source),before);
});

test('El filtro conserva las plantillas que ya coinciden y funciona en escenas vacías y conjuntos conectados',()=>{
  const plane=G.withPlaneOutline(e('triangle'),[[-25,-20],[25,-20],[0,20]]),source=doc([plane]);
  const same=B.create(source,{...config,planeSides:[3]},1,random()).document;assert.ok(same.entities.every(p=>JSON.stringify(p.outline)===JSON.stringify(plane.outline)));
  for(const connected of [false,true]){const d=B.create(doc([]),{...config,total:[3,3],planes:[3,3],planeSides:[3,4],connected},1,random()).document;assert.ok(d.entities.every(p=>[3,4].includes(G.mesh(p).edges.length)));}
});

test('Cada plano usa su alfabeto y conserva símbolos y primas en todas las vistas',()=>{
  const d=doc([e('letters'),e('numbers','plane',{position:[90,35,15]}),e('greek','plane',{position:[180,70,30]})]);d.pointLabeling={perPlane:true,alphabets:['latin','numbers','greek']};
  const out=Sheet.create(d,{views:Object.keys(G.VIEW_NAMES),pointLabels:true});
  for(const [key,suffix]of Object.entries({top:'',front:"'",right:"''",left:"'''",back:"''''",bottom:"'''''"})){
    assert.deepEqual(labels(view(out.svg,key),'letters'),['A','B','C','D'].map(s=>s+suffix));
    assert.deepEqual(labels(view(out.svg,key),'numbers'),['1','2','3','4'].map(s=>s+suffix));
    assert.deepEqual(labels(view(out.svg,key),'greek'),['α','β','γ','δ'].map(s=>s+suffix));
  }
});

test('Alfabetos repetidos continúan y los vértices compartidos conservan las etiquetas propias de cada plano',()=>{
  const d=doc([e('a'),e('b')]);d.pointLabeling={perPlane:true,alphabets:['latin','numbers']};
  const out=Sheet.create(d,{views:['top'],pointLabels:true});assert.deepEqual(labels(out.svg),['A / 1','B / 2','C / 3','D / 4']);
  d.entities[1].position=[100,30,10];d.pointLabeling.alphabets=['latinLower'];
  assert.deepEqual(labels(Sheet.create(d,{views:['top'],pointLabels:true}).svg),['a','b','c','d','e','f','g','h']);
  d.entities[0].visible=false;d.pointLabeling.alphabets=['latin','greekUpper'];assert.deepEqual(labels(Sheet.create(d,{views:['top'],pointLabels:true}).svg),['Α','Β','Γ','Δ']);
});

test('La alternancia automática y las secuencias largas funcionan y se puede recuperar el alfabeto global',()=>{
  const d=doc([e('a'),e('b','plane',{position:[100,30,10]}),e('c','plane',{position:[200,60,20]})]);d.pointLabeling={perPlane:true,alphabets:[]};
  let svg=Sheet.create(d,{views:['top'],pointLabels:true}).svg;assert.deepEqual(labels(svg,'b'),['1','2','3','4']);assert.deepEqual(labels(svg,'c'),['α','β','γ','δ']);
  d.pointLabeling.perPlane=false;svg=Sheet.create(d,{views:['top'],pointLabels:true}).svg;assert.deepEqual(labels(svg,'b'),['E','F','G','H']);
  const many=doc([G.withPlaneOutline(e('many'),G.regularOutline(e('many'),26))]);many.pointLabeling={perPlane:true,alphabets:['greek']};
  assert.deepEqual(labels(Sheet.create(many,{views:['top'],pointLabels:true}).svg).slice(-3),['ω','αα','αβ']);
});

test('Los alfabetos se guardan, se copian al lote y repiten el orden para planos adicionales',()=>{
  const d=doc([e('a')]);d.pointLabeling={perPlane:true,alphabets:['numbers','greek']};
  const saved=G.validate(JSON.parse(JSON.stringify(d)));assert.deepEqual(saved.pointLabeling,d.pointLabeling);saved.pointLabeling.alphabets[0]='latin';assert.equal(d.pointLabeling.alphabets[0],'numbers');
  const generated=B.create(d,{...config,total:[3,3],planes:[3,3],planeSides:[3]},1,random()).document;
  assert.deepEqual(generated.pointLabeling,d.pointLabeling);const svg=Sheet.create(generated,{views:['top'],pointLabels:true}).svg;
  assert.deepEqual(labels(svg,generated.entities[0].id),['1','2','3']);assert.deepEqual(labels(svg,generated.entities[1].id),['α','β','γ']);assert.deepEqual(labels(svg,generated.entities[2].id),['4','5','6']);
  for(const pointLabeling of [null,{perPlane:1,alphabets:[]},{perPlane:true,alphabets:['bad']}])assert.throws(()=>G.validate({...d,pointLabeling}));
});

test('Las nuevas opciones y validaciones tienen traducción al catalán',()=>{
  for(const text of ['Contorno de la base','Aristas del contorno','Crear regular','Alfabetos diferentes por plano','Aristas permitidas por plano','Griego · α, β, γ','Indica números de aristas entre 3 y 64 separados por comas.'])assert.notEqual(I.translate(text,'ca'),text);
  assert.equal(I.CA['Números · 1, 2, 3'],'Números · 1, 2, 3');
});
