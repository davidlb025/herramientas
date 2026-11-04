const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../geometry.js'),S=require('../solution.js'),I=require('../i18n.js');global.Geo=G;global.Solution=S;global.I18n=I;require('../sheet.js');
const e=(id,type,props={})=>({id,type,name:id,color:'#327d69',position:[0,0,0],rotation:[0,0,0],size:[40,40,40],sides:6,visible:true,locked:false,...props});
const line=(a,b)=>e('r','line',G.lineFromPoints(a,b));
const doc=entities=>({format:'diedrico-web',version:1,name:'Práctica de cortes',grid:10,entities});
const near=(a,b)=>assert.ok(G.length(G.sub(a,b))<1e-5,`${a} ≠ ${b}`);
test('La solución divide en el corte real los tramos delante y detrás de un plano',()=>{
  const plane=e('p','plane',{size:[20,20,1]}),r=line([-20,0,-10],[20,0,10]);
  assert.ok(G.projectedScene([plane,r],G.CAMERAS.top).segments.every(s=>!s.hidden));
  const solved=G.projectedScene([plane,r],G.CAMERAS.top,{occludePlanes:true}),hidden=solved.segments.filter(s=>s.entity.id==='r'&&s.hidden);
  assert.equal(hidden.length,1);near(hidden[0].a,[-10,0,-5]);near(hidden[0].b,[0,0,0]);
});
test('Los puntos pertenecen a la recta y al parche finitos, sin cortes falsos en sus prolongaciones',()=>{
  const p=e('p','plane');near(S.cuts([p,line([-10,0,-10],[10,0,10])]).points[0].p,[0,0,0]);
  for(const r of [line([50,0,-10],[50,0,10]),line([-10,0,5],[10,0,5]),line([0,0,5],[0,0,15])])assert.equal(S.cuts([p,r]).points.length,0);
});
test('El eje común se recorta a la zona compartida de ambos planos',()=>{
  const a=e('a','plane'),b=e('b','plane',{rotation:[90,0,0],size:[20,60,1]});
  const cut=S.cuts([a,b]);assert.equal(cut.segments.length,1);
  const endpoints=[cut.segments[0].a,cut.segments[0].b].sort((a,b)=>a[0]-b[0]);near(endpoints[0],[-10,0,0]);near(endpoints[1],[10,0,0]);
});
test('Un contorno cóncavo conserva sus dos intervalos de corte separados',()=>{
  const a=G.withPlaneOutline(e('a','plane'),[[-30,-30],[30,-30],[30,30],[10,30],[10,-10],[-10,-10],[-10,30],[-30,30]]),b=e('b','plane',{rotation:[90,0,0],size:[100,80,1]});
  const cuts=S.cuts([a,b]).segments;assert.equal(cuts.length,2);
  const intervals=cuts.map(c=>[c.a[0],c.b[0]].sort((a,b)=>a-b)).sort((a,b)=>a[0]-b[0]);assert.deepEqual(intervals,[[-30,-10],[10,30]]);
});
test('Paralelos, coplanares y elementos ocultos no inventan un eje único',()=>{
  const a=e('a','plane');for(const props of [{position:[0,0,10]},{},{rotation:[90,0,0],visible:false}])assert.deepEqual(S.cuts([a,e('b','plane',props)]),{segments:[],points:[]});
});
test('Las rectas marcan entrada y salida de sólidos y los planos su sección',()=>{
  const box=e('box','box',{size:[20,20,20]});
  const cut=S.cuts([box,line([-30,0,0],[30,0,0])]);assert.equal(cut.points.length,2);assert.deepEqual(cut.points.map(p=>Math.round(p.p[0])).sort((a,b)=>a-b),[-10,10]);
  const section=S.cuts([box,e('p','plane')]);assert.equal(section.segments.length,4);for(const c of section.segments)for(const p of [c.a,c.b])assert.ok(Math.abs(p[2])<1e-5);
});
test('Dos rectas que se cruzan en proyección solo marcan un punto si se cortan en 3D',()=>{
  const a=line([-10,0,0],[10,0,0]),b=e('s','line',G.lineFromPoints([0,-10,0],[0,10,0]));
  assert.equal(S.cuts([a,b]).points.length,1);assert.equal(S.cuts([a,{...b,position:[0,0,5]}]).points.length,0);
});
test('Ejercicio y solución conservan escala, disposición y extremos en las seis vistas',()=>{
  const d=doc([e('a','plane'),e('b','plane',{rotation:[60,20,10]}),line([-30,0,-15],[30,0,15])]),snapshot=JSON.stringify(d);
  const exercise=Sheet.create(d,{views:Object.keys(G.VIEW_NAMES),partialLines:true,partialPlanes:true,partialGap:6,pointLabels:true,hidden:false,projectors:true,showFooter:true,footerTitle:'Título largo '.repeat(6)}),solution=Sheet.createSolution(exercise);
  assert.ok(exercise.fits&&solution.fits);assert.equal(solution.scale,exercise.scale);assert.deepEqual(solution.layout,exercise.layout);assert.deepEqual(solution.document,exercise.document);assert.deepEqual(solution.guides,exercise.guides);assert.equal(JSON.stringify(d),snapshot);
  assert.match(solution.svg,/data-purpose="cut-axis"/);assert.match(solution.svg,/data-purpose="cut-point"/);assert.match(solution.svg,/stroke-dasharray/);assert.doesNotMatch(solution.svg,/interior-vertex|NaN|Infinity/);
});
test('Resolver una recta infinita conserva exactamente los extremos ya ajustados',()=>{
  const r={...line([-10,0,-5],[10,0,5]),infiniteLine:true},exercise=Sheet.create(doc([e('p','plane'),r]),{views:['front','top','right'],partialLines:true,partialPlanes:true,partialGap:6});
  assert.ok(exercise.fits);const solved=Sheet.createSolution(exercise);assert.equal(solved.scale,exercise.scale);assert.deepEqual(solved.document.entities,exercise.document.entities);assert.deepEqual(solved.layout,exercise.layout);
});
test('El lote alterna cada ejercicio con su propia solución sin páginas adicionales',()=>{
  const sheets=Array.from({length:3},(_,i)=>Sheet.create({...doc([e('p','plane'),line([-30,0,-15],[30,0,15])]),name:'Ejercicio '+i},{views:['front','top'],format:i%2?'a3':'a4'})),pages=Sheet.printSequence(sheets,true);
  assert.equal(pages.length,6);assert.equal(Sheet.printSequence(sheets).length,3);
  sheets.forEach((sheet,i)=>{assert.equal(pages[i*2],sheet.svg);assert.match(pages[i*2+1],/data-sheet-kind="solution"/);assert.ok(pages[i*2+1].includes('Ejercicio '+i));});
});
test('Ocultas, círculos, planos de canto y rectas de punta producen SVG finitos',()=>{
  for(const camera of Object.values(G.CAMERAS)){
    const entities=[e('circle','circle'),e('p','plane',{rotation:[90,0,0]}),line([0,0,-20],[0,0,20])],scene=G.projectedScene(entities,camera,{occludePlanes:true});
    assert.doesNotMatch(Sheet.drawing(scene,p=>p,{solution:true,pointLabels:true})+S.drawing(S.cuts(entities),scene,camera,p=>p),/NaN|Infinity/);
  }
  for(const text of ['Imprimir soluciones','Solución','Cortes e intersecciones','Tramos ocultos','Generar láminas'])assert.notEqual(I.translate(text,'ca'),text);
});
