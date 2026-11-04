const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),begin=html.indexOf('var rec={on:false'),end=html.indexOf('/* Reproductor */',begin);assert.ok(begin>0&&end>begin);
const clone=x=>JSON.parse(JSON.stringify(x)),line=(id,x=10)=>({id,kind:'line',points:[[x,10],[x+20,20]],color:'#123456',width:.3,layer:'draw',group:id});
function recorder(initial=[]){
  const nodes=new Map(),current={id:'page',width:297,height:210,background:null,entities:clone(initial)},context=vm.createContext({
    page:()=>current,visibleEntities:()=>current.entities,clone,tool:'segment',TOOLINFO:{segment:{name:'Segmento'}},EPS:1e-8,dist:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),toast:()=>{},icon:x=>x,
    $:id=>{if(!nodes.has(id))nodes.set(id,{classList:{toggle(){}},setAttribute(){},hidden:false});return nodes.get(id);},
    entitySVG:e=>JSON.stringify([e.kind,e.points,e.color,e.width,e.dashed,e.radius,e.text])
  });
  vm.runInContext(html.slice(begin,end),context);context.rec.on=true;context.videoCapture();
  return{c:context,current,capture(entities,hist=null){current.entities=clone(entities);context.rec.hist=hist;context.videoCapture();},timeline:()=>context.buildTimeline()};
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('Deshacer elimina el paso y toda su duración; rehacer lo recupera sin pausas extra',()=>{
  const r=recorder(),a=line('a'),b=line('b',40);r.capture([a]);const one=r.timeline().total;r.capture([a,b]);const two=r.timeline().total;assert.ok(two>one);
  r.capture([a],'undo');assert.equal(r.c.rec.frames.length,2);near(r.timeline().total,one);r.capture([a,b],'redo');near(r.timeline().total,two);assert.equal(r.c.rec.frames[2].label,'Segmento');
});
test('Volver a un estado anterior recorta todos los pasos posteriores y conserva el orden de rehacer',()=>{
  const r=recorder(),a=line('a'),b=line('b',40),c=line('c',70);r.capture([a]);r.capture([a,b]);r.capture([a,b,c]);r.capture([a],'undo');
  assert.equal(r.c.rec.frames.length,2);assert.deepEqual(clone(r.c.rec.undone.map(f=>f.ents.length)),[3,2]);r.capture([a,b],'redo');r.capture([a,b,c],'redo');assert.equal(r.c.rec.undone.length,0);assert.equal(r.c.rec.frames.length,4);
  r.capture([a,b],'undo');r.capture([a,b,line('d',100)]);assert.equal(r.c.rec.undone.length,0);
});
test('Un deshacer sin estado grabado previo aplica el resultado sin reservar tiempo vacío',()=>{
  const a=line('a'),b=line('b',40),r=recorder([a]);r.capture([],'undo');r.capture([b]);const tl=r.timeline();assert.equal(tl.segs[1].dur,0);assert.equal(tl.segs[1].hold,0);near(tl.segs[2].start,tl.segs[1].start);near(tl.total,3.4);assert.equal(r.c.segAt(tl.segs[2].start+.9).i,2);
});
test('Los cambios de metadatos sin diferencia visual no añaden pasos ni duración',()=>{
  const a=line('a'),r=recorder();r.capture([a]);const total=r.timeline().total;r.capture([{...a,group:'another',construction:{angle:0}}]);assert.equal(r.c.rec.frames.length,2);near(r.timeline().total,total);
  r.capture([{...a,width:.6}]);assert.equal(r.c.rec.frames.length,3);assert.ok(r.timeline().total>total);
});
test('Si se conserva el deshacer, se anima el borrado sin una pausa posterior',()=>{
  const a=line('a'),b=line('b',40),r=recorder();r.c.rec.skipUndo=false;r.capture([a]);r.capture([],'undo');r.capture([b]);const tl=r.timeline();assert.equal(tl.segs[2].mode,'fade');near(tl.segs[2].dur,.45);assert.equal(tl.segs[2].hold,0);near(tl.segs[3].start,tl.segs[2].start+.45);
});
test('El fondo, el tamaño y el orden visible sí mantienen su cambio en la animación',()=>{
  const a=line('a'),b=line('b',40),r=recorder([a,b]);r.current.width=420;r.capture([a,b]);assert.equal(r.timeline().segs[1].mode,'page');r.current.background='image';r.capture([a,b]);assert.equal(r.timeline().segs[2].mode,'page');r.capture([b,a]);assert.equal(r.timeline().segs[3].mode,'page');
});
