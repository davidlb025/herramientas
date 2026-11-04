const test=require('node:test'),assert=require('node:assert/strict'),G=require('../geometry.js'),B=require('../batch.js');
const Generator=require('../generator.js');
const b=(id,position,size)=>({id,type:'box',position,size,turn:0});
test('Aristas ocultas coincidentes con contornos visibles no cuentan como ocultas',()=>{
  const box=b('box',[0,0,0],[2,2,2]),views=G.hiddenLineViews([box]);assert.equal(views.front.length,0);assert.equal(views.top.length,0);
  const scene={segments:[{a:[0,0,-1],b:[4,0,-1],hidden:true,block:box},{a:[1,0,1],b:[3,0,1],hidden:false,block:box}]},hidden=G.distinctHidden(scene);assert.equal(hidden.length,2);assert.deepEqual(hidden.map(s=>[s.a[0],s.b[0]]),[[0,1],[3,4]]);
});
test('Los voladizos pueden tener ocultas reales en ambas vistas manteniendo unión y apoyo',()=>{
  const blocks=[b('base',[0,2,0],[1,1,1]),b('puente',[0,1,1],[2,2,1]),b('frente',[1,0,0],[1,1,2])],views=G.hiddenLineViews(blocks);assert.ok(views.front.length);assert.ok(views.top.length);assert.ok(G.connectivity(blocks).connected);assert.ok(blocks.every(block=>G.supported(block,blocks,false)));assert.equal(G.supported(blocks[1],blocks,true),false);
});
test('Cada lámina del lote tiene documento independiente y direcciones reproducibles',()=>{
  const source={format:'axonometria-blocks',version:1,name:'Mi colección',unit:15,blocks:[]},snapshot=JSON.stringify(source),geometry={count:6,ramps:1,footprint:6,height:4,connected:true,support:true,hiddenLines:false},a=B.create(source,geometry,1,'lote',{randomDirections:true}),b=B.create(source,geometry,2,'lote',{randomDirections:true});
  assert.notDeepEqual(a.document,b.document);assert.notDeepEqual(a.angles,b.angles);assert.deepEqual(a,B.create(source,geometry,1,'lote',{randomDirections:true}));assert.equal(a.document.unit,15);assert.equal(JSON.stringify(source),snapshot);assert.throws(()=>B.validate(0,geometry));assert.throws(()=>B.validate(101,geometry));
});
test('Se pueden generar ocultas en ambas vistas sin incluir ninguna rampa',()=>{
  const result=Generator.generate({count:10,ramps:0,footprint:6,height:5,connected:true,support:true,overhangs:true,hiddenLines:true,seed:'sin-rampas'});assert.equal(result.document.blocks.filter(b=>b.type==='ramp').length,0);assert.deepEqual(result.hiddenLines,{front:true,top:true});
});
test('ZIP conserva texto UTF-8 y el directorio de todos los documentos',async()=>{
  const blob=B.zip([{name:'001-làmina.svg',text:'<svg>Alçat</svg>'},{name:'001.axonometria.json',text:'{"unit":20}'}]),bytes=Buffer.from(await blob.arrayBuffer());assert.equal(bytes.readUInt32LE(0),0x04034b50);assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);assert.equal(bytes.readUInt16LE(bytes.length-12),2);assert.ok(bytes.includes(Buffer.from('Alçat')));assert.ok(bytes.includes(Buffer.from('001-làmina.svg')));
});
