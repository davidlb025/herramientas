(function(root){
  'use strict';
  const EPS=1e-7,add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a),unit=a=>mul(a,1/(length(a)||1)),lerp=(a,b,t)=>add(a,mul(sub(b,a),t)),mean=ps=>mul(ps.reduce(add,[0,0,0]),1/ps.length),cross2=(a,b)=>a[0]*b[1]-a[1]*b[0];
  function basis(d,up=[0,0,1]){d=unit(d);if(Math.abs(dot(d,up))>.99)up=[0,1,0];const right=unit(cross(up,d));return{right,up:unit(cross(d,right)),d};}
  // Files keep their original [width, depth, height] storage. User axes are X/Y/Z.
  const userCoordinates=p=>[p[0],p[2],p[1]],worldCoordinates=userCoordinates;
  const USER_AXES=[{name:'X',world:[1,0,0],color:'#28789b'},{name:'Y',world:[0,0,1],color:'#c66b35'},{name:'Z',world:[0,1,0],color:'#9463a8'}];
  const CAMERAS={iso:basis([1,1,1]),dimetric:basis([1,1,.68]),cavalier:{right:[-1,.3535533906,0],up:[0,-.3535533906,1],d:unit([.3535533906,1,.3535533906])},front:basis([0,-1,0]),top:basis([0,0,1],[0,1,0]),right:basis([1,0,0])};
  Object.assign(CAMERAS,{left:basis([-1,0,0]),back:basis([0,1,0]),bottom:basis([0,0,-1],[0,-1,0])});
  const project=(p,c)=>[dot(p,c.right),-dot(p,c.up),dot(p,c.d)];
  function unproject(p,c){const rows=[c.right,mul(c.up,-1),c.d],a=cross(rows[1],rows[2]),b=cross(rows[2],rows[0]),d=cross(rows[0],rows[1]),det=dot(rows[0],a);return mul(add(add(mul(a,p[0]),mul(b,p[1])),mul(d,p[2])),1/det);}
  function mesh(block){
    const [w,d,h]=block.size,[x,y,z]=block.position;let vertices,faces;
    if(block.type==='ramp'){
      vertices=[[0,0,0],[w,0,0],[w,d,0],[0,d,0],[w,0,h],[w,d,h]];
      faces=[[0,3,2,1],[1,2,5,4],[0,1,4],[3,5,2],[0,4,5,3]];
      const turn=block.turn||0;
      vertices=vertices.map(([a,b,c])=>turn===1?[w-b*w/d,a*d/w,c]:turn===2?[w-a,d-b,c]:turn===3?[b*w/d,d-a*d/w,c]:[a,b,c]);
    }else{
      vertices=[[0,0,0],[w,0,0],[w,d,0],[0,d,0],[0,0,h],[w,0,h],[w,d,h],[0,d,h]];
      faces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
    }
    vertices=vertices.map(p=>add(p,[x,y,z]));const center=mean(vertices);
    const surfaces=faces.map((ids,index)=>{let points=ids.map(i=>vertices[i]),normal=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));if(dot(normal,sub(mean(points),center))<0){ids=[...ids].reverse();points=ids.map(i=>vertices[i]);normal=mul(normal,-1);}return{ids,points,normal,origin:points[0],block,index};});
    const pairs=new Map();for(const f of surfaces)for(let i=0;i<f.ids.length;i++){const pair=[f.ids[i],f.ids[(i+1)%f.ids.length]],key=[...pair].sort((a,b)=>a-b).join(':');if(!pairs.has(key))pairs.set(key,{a:vertices[pair[0]],b:vertices[pair[1]],block});}
    return{block,vertices,surfaces,edges:[...pairs.values()]};
  }
  const contains=(m,p,tolerance=EPS)=>m.surfaces.every(f=>dot(f.normal,sub(p,f.origin))<=tolerance);
  function overlap(a,b){return[0,1,2].every(i=>Math.min(a.position[i]+a.size[i],b.position[i]+b.size[i])-Math.max(a.position[i],b.position[i])>EPS);}
  const area=p=>p.reduce((s,a,i)=>s+cross2(a,p[(i+1)%p.length]),0)/2;
  function clipPolygon(subject,clip){
    let out=subject;const sign=Math.sign(area(clip));
    for(let i=0;i<clip.length&&out.length;i++){
      const a=clip[i],b=clip[(i+1)%clip.length],edge=sub(b,a),input=out;out=[];
      for(let j=0;j<input.length;j++){
        const p=input[j],q=input[(j+1)%input.length],dp=sign*cross2(edge,sub(p,a)),dq=sign*cross2(edge,sub(q,a));
        if(dp>=-EPS)out.push(p);if((dp>EPS&&dq<-EPS)||(dp<-EPS&&dq>EPS))out.push(lerp(p,q,dp/(dp-dq)));
      }
    }
    return out;
  }
  function contact(a,b){
    const ma=a.surfaces?a:mesh(a),mb=b.surfaces?b:mesh(b);
    for(const fa of ma.surfaces)for(const fb of mb.surfaces){
      if(dot(fa.normal,fb.normal)>-1+EPS||Math.abs(dot(fa.normal,sub(fa.origin,fb.origin)))>EPS)continue;
      const drop=fa.normal.map(Math.abs).indexOf(Math.max(...fa.normal.map(Math.abs))),axes=[0,1,2].filter(i=>i!==drop),p=points=>points.map(q=>axes.map(i=>q[i])),intersection=clipPolygon(p(fa.points),p(fb.points));
      if(intersection.length>=3&&Math.abs(area(intersection))>EPS)return true;
    }
    return false;
  }
  function connectivity(blocks){
    const meshes=blocks.map(mesh),links=blocks.map(()=>[]);
    for(let i=0;i<meshes.length;i++)for(let j=0;j<i;j++)if(contact(meshes[i],meshes[j])){links[i].push(j);links[j].push(i);}
    const visited=new Set();let groups=0;
    for(let i=0;i<blocks.length;i++)if(!visited.has(i)){groups++;const todo=[i];while(todo.length){const k=todo.pop();if(visited.has(k))continue;visited.add(k);todo.push(...links[k]);}}
    return{connected:blocks.length>0&&groups===1,groups,links};
  }
  function supported(block,others,full=true){
    if(block.position[2]===0)return true;
    // Integer grid cells give exact coverage by horizontal rectangular tops.
    // An inclined face cannot support a horizontal base over its full area.
    const supports=others.filter(b=>b.id!==block.id&&b.type!=='ramp'&&Math.abs(b.position[2]+b.size[2]-block.position[2])<EPS);
    for(let x=0;x<block.size[0];x++)for(let y=0;y<block.size[1];y++){
      const p=add(block.position,[x+.5,y+.5,0]),covered=supports.some(b=>[0,1].every(i=>p[i]>b.position[i]&&p[i]<b.position[i]+b.size[i]));if(!full&&covered)return true;if(full&&!covered)return false;
    }
    return full;
  }
  function validate(input){
    if(!input||input.format!=='axonometria-blocks'||input.version!==1||!Array.isArray(input.blocks)||input.blocks.length>80)throw Error('El archivo no es una pieza válida (máximo 80 bloques).');
    const ids=new Set(),blocks=input.blocks.map(b=>{
      if(!b||!['cube','box','ramp'].includes(b.type)||typeof b.id!=='string'||b.id.length>80||ids.has(b.id))throw Error('Hay bloques con datos no válidos.');ids.add(b.id);
      for(const k of ['position','size'])if(!Array.isArray(b[k])||b[k].length!==3||b[k].some(v=>!Number.isInteger(v)||v<(k==='size'?1:0)||v>(k==='size'?8:15)))throw Error('Usa coordenadas de 0 a 15 y tamaños enteros de 1 a 8.');
      if(b.position.some((p,i)=>p+b.size[i]>16)||!Number.isInteger(b.turn??0)||(b.turn??0)<0||(b.turn??0)>3)throw Error('La pieza debe caber en la rejilla de 16 × 16 × 16.');
      if(b.type==='cube'&&b.size.some(v=>v!==b.size[0]))throw Error('Un cubo debe tener las tres dimensiones iguales.');
      return{id:b.id,type:b.type,position:[...b.position],size:[...b.size],turn:b.turn||0};
    });
    for(let i=0;i<blocks.length;i++)for(let j=0;j<i;j++)if(overlap(blocks[i],blocks[j]))throw Error('Dos bloques ocupan el mismo espacio.');
    if(!Number.isInteger(input.unit)||input.unit<1||input.unit>100)throw Error('El módulo debe medir entre 1 y 100 mm.');
    return{format:'axonometria-blocks',version:1,name:String(input.name||'Mi pieza').slice(0,80),unit:input.unit,blocks,...(typeof input.seed==='string'?{seed:input.seed.slice(0,50)}:{})};
  }
  function validPlacement(block,blocks){
    if(block.position.some((p,i)=>p<0||p+block.size[i]>16))return{ok:false,reason:'Fuera de la rejilla de 16 × 16 × 16.'};
    if(blocks.some(b=>b.id!==block.id&&overlap(b,block)))return{ok:false,reason:'Ese espacio ya está ocupado.'};return{ok:true};
  }
  function boundaryEdges(meshes,seams=false){
    const surfaces=meshes.flatMap(m=>m.surfaces),edges=[],seen=new Set(),pointKey=p=>p.map(v=>Math.round(v*1e6)).join(',');
    for(const m of meshes)for(const edge of m.edges){
      const ts=[0,1];for(const f of surfaces){const da=dot(f.normal,sub(edge.a,f.origin)),db=dot(f.normal,sub(edge.b,f.origin));if(da*db<0){const t=da/(da-db);if(t>EPS&&t<1-EPS)ts.push(t);}}
      ts.sort((a,b)=>a-b);
      for(let i=1;i<ts.length;i++){
        if(ts[i]-ts[i-1]<EPS)continue;const a=lerp(edge.a,edge.b,ts[i-1]),b=lerp(edge.a,edge.b,ts[i]),mid=lerp(a,b,.5);
        if(!seams){
          const tangent=unit(sub(b,a)),u=unit(cross(tangent,Math.abs(tangent[2])<.9?[0,0,1]:[0,1,0])),v=cross(tangent,u),angles=[0,Math.PI*2];
          for(const f of surfaces)if(Math.abs(dot(f.normal,sub(mid,f.origin)))<EPS){const A=dot(f.normal,u),B=dot(f.normal,v);if(Math.hypot(A,B)>EPS){const theta=(Math.atan2(-A,B)+Math.PI*2)%(Math.PI*2);angles.push(theta,(theta+Math.PI)%(Math.PI*2));}}
          angles.sort((a,b)=>a-b);let occupied=0,transitions=0;const states=[];
          for(let k=1;k<angles.length;k++)if(angles[k]-angles[k-1]>EPS){const theta=(angles[k]+angles[k-1])/2,p=add(mid,mul(add(mul(u,Math.cos(theta)),mul(v,Math.sin(theta))),1e-5)),inside=meshes.some(other=>contains(other,p,1e-9));states.push(inside);if(inside)occupied+=angles[k]-angles[k-1];}
          states.forEach((s,k)=>{if(s!==states[(k+1)%states.length])transitions++;});
          if(occupied>Math.PI*2-EPS||occupied<EPS||transitions===2&&Math.abs(occupied-Math.PI)<EPS)continue;
        }
        const key=[pointKey(a),pointKey(b)].sort().join('|');if(!seen.has(key)){seen.add(key);edges.push({a,b,block:edge.block});}
      }
    }
    return edges;
  }
  function build(blocks,seams=false){const meshes=blocks.map(mesh),triangles=meshes.flatMap(m=>m.surfaces.flatMap(f=>f.points.slice(1,-1).map((p,i)=>({points:[f.points[0],p,f.points[i+2]],face:f,block:m.block}))));return{meshes,triangles,edges:boundaryEdges(meshes,seams)};}
  function bounds(blocks,c=CAMERAS.iso){const points=blocks.flatMap(b=>mesh(b).vertices.map(p=>project(p,c)));if(!points.length)return{min:[-2,-2,0],max:[2,2,1],center:[0,0,0],width:4,height:4};const min=[0,1,2].map(i=>Math.min(...points.map(p=>p[i]))),max=[0,1,2].map(i=>Math.max(...points.map(p=>p[i])));return{min,max,center:mul(add(min,max),.5),width:Math.max(.5,max[0]-min[0]),height:Math.max(.5,max[1]-min[1])};}
  function depthAt(p,a,b,c){const den=cross2(sub(b,a),sub(c,a));if(Math.abs(den)<EPS)return null;const u=cross2(sub(p,a),sub(c,a))/den,v=cross2(sub(b,a),sub(p,a))/den;return u>=-EPS&&v>=-EPS&&u+v<=1+EPS?a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]):null;}
  function splitVisible(a,b,triangles){
    const cuts=[0,1],d=sub(b,a),segments=[];
    for(const tri of triangles){
      for(let i=0;i<3;i++){const p=tri[i],q=tri[(i+1)%3],edge=sub(q,p),den=cross2(d,edge);if(Math.abs(den)>EPS){const t=cross2(sub(p,a),edge)/den,u=cross2(sub(p,a),d)/den;if(t>EPS&&t<1-EPS&&u>=-EPS&&u<=1+EPS)cuts.push(t);}}
      const [p,q,r]=tri,den=cross2(sub(q,p),sub(r,p));if(Math.abs(den)>EPS){const dep=x=>{const u=cross2(sub(x,p),sub(r,p))/den,v=cross2(sub(q,p),sub(x,p))/den;return p[2]+u*(q[2]-p[2])+v*(r[2]-p[2])-x[2];},da=dep(a),db=dep(b);if(da*db<0)cuts.push(da/(da-db));}
    }
    cuts.sort((a,b)=>a-b);let run;
    for(let i=1;i<cuts.length;i++)if(cuts[i]-cuts[i-1]>EPS){const mid=lerp(a,b,(cuts[i]+cuts[i-1])/2),hidden=triangles.some(tri=>{const z=depthAt(mid,...tri);return z!==null&&z>mid[2]+1e-6;}),end=lerp(a,b,cuts[i]);if(run&&run.hidden===hidden)run.b=end;else{run={a:lerp(a,b,cuts[i-1]),b:end,hidden};segments.push(run);}}
    return segments;
  }
  function scene(model,c){
    const triangles=model.triangles.map(t=>t.points.map(p=>project(p,c))),masks=triangles.filter(t=>Math.abs(cross2(sub(t[1],t[0]),sub(t[2],t[0])))>EPS).map(points=>({points,min:[0,1].map(i=>Math.min(...points.map(p=>p[i]))),max:[0,1,2].map(i=>Math.max(...points.map(p=>p[i])))}));
    const segments=model.edges.flatMap(e=>{
      const a=project(e.a,c),b=project(e.b,c);if(Math.hypot(b[0]-a[0],b[1]-a[1])<EPS)return[];
      const min=[0,1,2].map(i=>Math.min(a[i],b[i])),max=[0,1].map(i=>Math.max(a[i],b[i])),candidates=masks.filter(t=>t.max[2]>min[2]+EPS&&[0,1].every(i=>t.min[i]<=max[i]+EPS&&t.max[i]>=min[i]-EPS)).map(t=>t.points);
      return splitVisible(a,b,candidates).map(s=>({...s,block:e.block}));
    });return{triangles,segments};
  }
  function rayTriangle(origin,direction,points){const [a,b,c]=points,u=sub(b,a),v=sub(c,a),p=cross(direction,v),det=dot(u,p);if(Math.abs(det)<EPS)return null;const q=sub(origin,a),s=dot(q,p)/det;if(s<-EPS||s>1+EPS)return null;const r=cross(q,u),t=dot(direction,r)/det;if(t<-EPS||s+t>1+EPS)return null;const distance=dot(v,r)/det;return distance>EPS?distance:null;}
  function distinctHidden(scene){
    const visible=scene.segments.filter(s=>!s.hidden),out=[],seen=new Set();
    for(const s of scene.segments){
      if(!s.hidden)continue;const d=sub(s.b,s.a).slice(0,2),dd=dot(d,d),len=Math.sqrt(dd);if(len<1e-6)continue;const covered=[];
      for(const v of visible){const direction=sub(v.b,v.a).slice(0,2),q=sub(v.a,s.a).slice(0,2);if(Math.abs(cross2(d,direction))>1e-6*len*Math.max(1,length(direction))||Math.abs(cross2(d,q))>1e-6*len)continue;
        const a=dot(q,d)/dd,b=dot(sub(v.b,s.a).slice(0,2),d)/dd,lo=Math.max(0,Math.min(a,b)),hi=Math.min(1,Math.max(a,b));if(hi-lo>EPS)covered.push([lo,hi]);
      }
      let at=0;const intervals=[];for(const [lo,hi]of covered.sort((a,b)=>a[0]-b[0])){if(lo>at+EPS)intervals.push([at,lo]);at=Math.max(at,hi);}if(at<1-EPS)intervals.push([at,1]);
      for(const [lo,hi]of intervals){if((hi-lo)*len<1e-5)continue;const a=lerp(s.a,s.b,lo),b=lerp(s.a,s.b,hi),key=[a,b].map(p=>p.slice(0,2).map(v=>Math.round(v*1e6)).join(':')).sort().join('|');if(!seen.has(key)){seen.add(key);out.push({...s,a,b});}}
    }
    return out;
  }
  function hiddenLineViews(blocks,views=['front','top']){const model=build(blocks);return Object.fromEntries(views.map(key=>[key,distinctHidden(scene(model,CAMERAS[key]))]));}
  function raycast(model,origin,direction){let nearest=null;for(const tri of model.triangles){const distance=rayTriangle(origin,direction,tri.points);if(distance!==null&&(!nearest||distance<nearest.distance))nearest={...tri,distance,point:add(origin,mul(direction,distance))};}return nearest;}
  function rampVisible(block,blocks,c=CAMERAS.iso){
    if(block.type!=='ramp')return true;const m=mesh(block),face=m.surfaces[4];if(dot(face.normal,c.d)<=1e-5)return false;
    const center=mean(face.points),model=buildForRays(blocks),samples=[center,...face.points.map(p=>lerp(p,center,.18))];
    return samples.some(p=>!raycast(model,add(p,mul(c.d,1e-5)),c.d));
  }
  function buildForRays(blocks){return{triangles:blocks.map(mesh).flatMap(m=>m.surfaces.flatMap(f=>f.points.slice(1,-1).map((p,i)=>({points:[f.points[0],p,f.points[i+2]],face:f,block:m.block}))))};}
  const api={EPS,add,sub,mul,dot,cross,length,unit,lerp,mean,basis,CAMERAS,project,unproject,mesh,contains,overlap,contact,connectivity,supported,validate,validPlacement,boundaryEdges,build,bounds,depthAt,scene,raycast,rampVisible,buildForRays,distinctHidden,hiddenLineViews,userCoordinates,worldCoordinates,USER_AXES};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AxoGeo=api;
})(globalThis);
