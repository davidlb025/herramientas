(function(root){
  'use strict';
  const G=typeof module!=='undefined'&&module.exports?require('./geometry.js'):root.AxoGeo,Generator=typeof module!=='undefined'&&module.exports?require('./generator.js'):root.AxoGenerator;
  function validate(quantity,geometry){if(!Number.isInteger(quantity)||quantity<1||quantity>100)throw Error('Elige entre 1 y 100 láminas.');Generator.validate(geometry);}
  function create(source,geometry,index,baseSeed,{randomDirections=false,angles={}}={}){
    const seed=String(baseSeed).slice(0,40)+'-'+String(index).padStart(3,'0'),result=Generator.generate({...geometry,seed}),document=G.validate({...result.document,unit:source.unit,name:source.name.slice(0,72)+' · '+String(index).padStart(3,'0')}),rng=Generator.random(seed+'-direcciones');
    return{document,angles:Object.fromEntries(['front','top','right','left','back','bottom'].map(key=>[key,randomDirections?55+Math.floor(rng()*15)*5:angles[key]??90])),hiddenLines:result.hiddenLines};
  }
  const table=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
  function zip(files){const encoder=new TextEncoder(),parts=[],central=[];let offset=0,centralSize=0;
    for(const file of files){const name=encoder.encode(file.name),data=encoder.encode(file.text);let crc=0xffffffff;for(const byte of data)crc=table[(crc^byte)&255]^(crc>>>8);crc=(crc^0xffffffff)>>>0;const local=new Uint8Array(30+name.length),lv=new DataView(local.buffer);lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x800,true);lv.setUint16(12,0x21,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,name.length,true);local.set(name,30);const entry=new Uint8Array(46+name.length),cv=new DataView(entry.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(14,0x21,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);entry.set(name,46);parts.push(local,data);central.push(entry);offset+=local.length+data.length;centralSize+=entry.length;}
    const end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);return new Blob([...parts,...central,end],{type:'application/zip'});
  }
  const api={validate,create,zip};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AxoBatch=api;
})(globalThis);
