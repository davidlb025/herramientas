const test=require('node:test'),assert=require('node:assert/strict'),G=require('../geometry.js');global.AxoGeo=G;const I=require('../i18n.js');require('../render.js');require('../sheet.js');const R=global.AxoRender;
const blocks=[{id:'a',type:'box',position:[0,0,0],size:[2,2,1],turn:0},{id:'r',type:'ramp',position:[0,0,1],size:[2,2,1],turn:2}],doc={format:'axonometria-blocks',version:1,name:'Ejercicio <A> & B',unit:20,blocks,seed:'grupo "C" <>'};
test('Solo vistas coloca las figuras a la izquierda sin zona de ejercicio a la derecha',()=>{
  const svg=R.sheet(doc);assert.match(svg,/width="297mm" height="210mm"/);assert.match(svg,/data-sheet-kind="views"/);assert.doesNotMatch(svg,/drawing-area|axon-axes|reference-line|Nombre y grupo/);assert.match(svg,/Ejercicio &lt;A&gt; &amp; B/);
});
test('Encabezado y pie se ocultan independientemente en las tres modalidades',()=>{
  for(const mode of ['views','axes','change'])for(const header of [true,false])for(const footer of [true,false]){
    const svg=R.sheet(doc,{mode,header,footer});assert.equal(svg.includes('data-purpose="sheet-header"'),header);assert.equal(svg.includes('data-purpose="sheet-footer"'),footer);assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
  }
});
test('Se eligen las vistas incluidas en cada modalidad sin introducir vistas no solicitadas',()=>{
  const keys=Object.keys(R.viewNames);for(let bits=1;bits<64;bits++)for(const mode of ['views','axes','change']){
    const views=keys.filter((_,i)=>bits&(1<<i)),svg=R.sheet(doc,{views,mode,header:false,footer:false});assert.deepEqual([...svg.matchAll(/data-view="([^"]+)"/g)].map(m=>m[1]),views);assert.doesNotMatch(svg,/NaN|Infinity/);
  }
  assert.throws(()=>R.sheet(doc,{views:[]}));
});
test('Cambio de plano deja una flecha amarilla por vista sin línea azul ni recuadros',()=>{
  const svg=R.sheet(doc,{mode:'change',views:['front','top','right'],angles:{front:0,top:90,right:45}});assert.doesNotMatch(svg,/reference-line|reference-origin|view-frame|drawing-area|axon-axes|#315d8b/);assert.equal((svg.match(/data-purpose="new-projection-point"/g)||[]).length,3);assert.equal((svg.match(/data-purpose="new-projection-arrow"/g)||[]).length,3);
  const path=key=>svg.split(`data-reference-view="${key}"`)[1].match(/data-purpose="new-projection-arrow" d="M([\d.-]+) ([\d.-]+)L([\d.-]+) ([\d.-]+)M/).slice(1).map(Number),a=path('front'),b=path('top'),c=path('right');assert.equal(a[0],a[2]);assert.equal(b[1],b[3]);assert.ok(Math.abs(Math.abs(c[2]-c[0])-Math.abs(c[3]-c[1]))<.001);
});
test('Axonometría contiene tres ejes dados y admite solución con el trazado completo',()=>{
  const base=R.sheet(doc,{mode:'axes'}),solved=R.sheet(doc,{mode:'axes',solution:true});for(const svg of [base,solved]){assert.equal((svg.match(/data-axis=/g)||[]).length,3);assert.match(svg,/data-purpose="drawing-area"/);}assert.match(base,/data-sheet-kind="exercise"/);assert.match(solved,/data-sheet-kind="solution"/);assert.ok(solved.length>base.length);
});
test('Catalán traduce láminas y errores, y se puede volver a castellano conservando el título propio',()=>{
  I.setLanguage('ca');const ca=R.sheet(doc,{mode:'change'});assert.match(ca,/Canvi de pla/);assert.match(ca,/Alçat/);assert.match(ca,/Perfil dret/);assert.match(ca,/Mòdul/);assert.match(ca,/Ejercicio &lt;A&gt; &amp; B/);
  assert.notEqual(I.t('Selecciona al menos una vista.'),'Selecciona al menos una vista.');I.setLanguage('es');assert.match(R.sheet(doc,{mode:'change'}),/Cambio de plano/);
});
test('Las proyecciones exportan vectores finitos y respetan el control de ocultas',()=>{
  for(const camera of Object.values(G.CAMERAS)){const a=R.exportPiece(doc,camera),b=R.exportPiece(doc,camera,{hidden:true});assert.doesNotMatch(a+b,/NaN|Infinity|undefined/);assert.doesNotMatch(a,/data-kind="hidden"/);assert.match(b,/<svg/);}
});
