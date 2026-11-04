(function(root){
  'use strict';
  const G=typeof module!=='undefined'&&module.exports?require('./geometry.js'):root.AxoGeo;
  function random(seed){let state=2166136261;for(const c of String(seed)){state^=c.charCodeAt(0);state=Math.imul(state,16777619);}return()=>{state+=0x6d2b79f5;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
  function validate(options){
    const {count,ramps,footprint,height,hiddenLines=false}=options;
    if(!Number.isInteger(count)||count<1||count>40)throw Error('Elige entre 1 y 40 bloques.');
    if(!Number.isInteger(ramps)||ramps<0||ramps>Math.min(12,count))throw Error('Las rampas deben estar entre 0 y 12 y no superar el total.');
    if(!Number.isInteger(footprint)||footprint<3||footprint>12||!Number.isInteger(height)||height<1||height>10)throw Error('La base admite de 3 a 12 módulos y la altura de 1 a 10.');
    if(hiddenLines&&(count<2||height<2))throw Error('Para incluir líneas ocultas en alzado y planta, usa al menos 2 bloques y 2 módulos de altura.');
    if(hiddenLines&&options.support!==false&&!options.overhangs)throw Error('Las líneas ocultas en planta requieren permitir voladizos.');
    if(count>footprint*footprint*height)throw Error('No hay espacio para tantos bloques. Amplía la base o la altura.');
  }
  function generate(options){
    validate(options);const seed=String(options.seed||Date.now().toString(36)).slice(0,50),rng=random(seed),integer=(a,b)=>a+Math.floor(rng()*(b-a+1)),pick=a=>a[integer(0,a.length-1)],{count,ramps,footprint,height,connected=true,support=true,overhangs=false,hiddenLines=false}=options;
    for(let restart=0;restart<160;restart++){
      const blocks=[];let failed=false;
      for(let i=0;i<count;i++){
        const ramp=i>=count-ramps;
        const type=ramp?'ramp':rng()<.48?'cube':'box',size=type==='cube'?[1,1,1]:ramp?pick([[2,1,1],[1,2,1],[1,1,1],[1,1,2]]):pick([[2,1,1],[1,2,1],[1,1,2],[2,2,1]]);
        if(size[2]>height){failed=true;break;}
        const block={id:'b'+(i+1),type,size:[...size],position:[0,0,0],turn:ramp?integer(0,3):0};let placed=false;
        for(let attempt=0;attempt<360;attempt++){
          if(!blocks.length)block.position=[Math.floor((footprint-size[0])/2),Math.floor((footprint-size[1])/2),0];
          else if(!connected&&rng()<.35)block.position=[integer(0,footprint-size[0]),integer(0,footprint-size[1]),0];
          else{
            const parent=pick(blocks),axis=pick([0,0,1,1,2]),side=axis===2?1:pick([-1,1]);
            block.position=[0,1,2].map(k=>k===axis?side>0?parent.position[k]+parent.size[k]:parent.position[k]-size[k]:integer(parent.position[k]-size[k]+1,parent.position[k]+parent.size[k]-1));
            if(axis!==2&&support&&parent.position[2]===0)block.position[2]=0;
          }
          if(block.position.some((p,k)=>p<0||p+size[k]>(k===2?height:footprint))||!G.validPlacement(block,blocks).ok)continue;
          if(connected&&blocks.length&&!blocks.some(other=>G.contact(block,other)))continue;
          if(support&&!G.supported(block,blocks,!overhangs))continue;
          placed=true;break;
        }
        if(!placed){failed=true;break;}blocks.push(block);
      }
      if(failed)continue;
      const hidden=G.hiddenLineViews(blocks),hasFront=hidden.front.length>0,hasTop=hidden.top.length>0;
      if(hiddenLines?!(hasFront&&hasTop):hasFront||hasTop)continue;
      const document=G.validate({format:'axonometria-blocks',version:1,name:'Pieza '+seed,unit:20,blocks,seed});
      return{document,hiddenLines:{front:hasFront,top:hasTop}};
    }
    throw Error('No cabe una pieza con esas condiciones. Amplía la base o la altura, o reduce los bloques.');
  }
  const api={random,validate,generate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AxoGenerator=api;
})(globalThis);
