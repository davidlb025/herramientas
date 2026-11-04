(function(root){
  'use strict';
  const G=typeof module!=='undefined'&&module.exports?require('./geometry.js'):root.Geo,EPS=1e-6;
  const cross2=(a,b)=>a[0]*b[1]-a[1]*b[0],key=p=>p.map(v=>Math.round(v/EPS)).join(':');
  function surface(points){
    const origin=points[0];let normal;
    for(let i=1;i<points.length-1;i++){const n=G.cross(G.sub(points[i],origin),G.sub(points[i+1],origin));if(G.length(n)>EPS){normal=G.unit(n);break;}}
    if(!normal)return null;
    const u=G.unit(G.sub(points.find(p=>G.length(G.sub(p,origin))>EPS),origin)),v=G.cross(normal,u),project=p=>{const q=G.sub(p,origin);return[G.dot(q,u),G.dot(q,v)];};
    return{origin,normal,project,polygon:points.map(project)};
  }
  function inside(p,polygon){
    let hit=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const a=polygon[j],b=polygon[i],d=G.sub(b,a),q=G.sub(p,a),length=G.length(d);
      if(length>EPS&&Math.abs(cross2(d,q))<EPS*length&&G.dot(q,d)>=-EPS&&G.dot(q,d)<=length*length+EPS)return true;
      if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
    }
    return hit;
  }
  function intervals(origin,direction,face){
    const p=face.project(origin),d=G.sub(face.project(G.add(origin,direction)),p),dd=G.dot(d,d),cuts=[];
    if(dd<EPS*EPS)return[];
    for(let i=0;i<face.polygon.length;i++){
      const a=face.polygon[i],b=face.polygon[(i+1)%face.polygon.length],edge=G.sub(b,a),q=G.sub(a,p),den=cross2(d,edge);
      if(Math.abs(den)>EPS*G.length(edge)){
        const t=cross2(q,edge)/den,u=cross2(q,d)/den;if(u>=-EPS&&u<=1+EPS)cuts.push(t);
      }else if(Math.abs(cross2(q,d))<=EPS*Math.sqrt(dd))cuts.push(G.dot(q,d)/dd,G.dot(G.sub(b,p),d)/dd);
    }
    const ts=cuts.sort((a,b)=>a-b).filter((t,i,a)=>!i||t-a[i-1]>EPS),out=[];
    for(let i=1;i<ts.length;i++)if(inside(G.add(p,G.mul(d,(ts[i-1]+ts[i])/2)),face.polygon))out.push([ts[i-1],ts[i]]);
    return out;
  }
  function cuts(entities){
    const meshes=entities.filter(e=>e.visible).map(e=>{const m=G.mesh(e);return{...m,surfaces:(G.planar(e)?[m.vertices.map((_,i)=>i)]:m.faces).map(f=>surface(f.map(i=>m.vertices[i]))).filter(Boolean)};}),segments=[],points=[],seenSegments=new Set(),pointMap=new Map();
    function point(p,ids){const k=key(p),old=pointMap.get(k);if(old){for(const id of ids)old.entities.add(id);}else{const item={p,entities:new Set(ids)};pointMap.set(k,item);points.push(item);}}
    function segment(a,b,ids){if(G.length(G.sub(a,b))<=EPS)return;const k=[key(a),key(b)].sort().join('|')+'|'+ids.join('|');if(!seenSegments.has(k)){seenSegments.add(k);segments.push({a,b,entities:ids});}}
    for(let i=0;i<meshes.length;i++)for(let j=0;j<i;j++){
      const a=meshes[j],b=meshes[i],ids=[a.entity.id,b.entity.id];
      if(a.entity.type==='line'||b.entity.type==='line'){
        const line=a.entity.type==='line'?a:b,other=line===a?b:a,[p,q]=line.vertices,d=G.sub(q,p);
        if(other.entity.type==='line'){
          const [r,s]=other.vertices,v=G.sub(s,r),n=G.cross(d,v),nn=G.dot(n,n);if(nn<=EPS*EPS*G.dot(d,d)*G.dot(v,v))continue;
          const w=G.sub(r,p),t=G.dot(G.cross(w,v),n)/nn,u=G.dot(G.cross(w,d),n)/nn,hit=G.lerp(p,q,t);
          if(t>=-EPS&&t<=1+EPS&&u>=-EPS&&u<=1+EPS&&G.length(G.sub(hit,G.lerp(r,s,u)))<=EPS)point(hit,ids);
        }else for(const face of other.surfaces){
          const den=G.dot(d,face.normal);if(Math.abs(den)<=EPS*G.length(d))continue;
          const t=G.dot(G.sub(face.origin,p),face.normal)/den,hit=G.lerp(p,q,t);
          if(t>=-EPS&&t<=1+EPS&&inside(face.project(hit),face.polygon))point(hit,ids);
        }
      }else if(G.planar(a.entity)||G.planar(b.entity))for(const fa of a.surfaces)for(const fb of b.surfaces){
        const axis=G.cross(fa.normal,fb.normal),dd=G.dot(axis,axis);if(dd<=EPS*EPS)continue;
        const origin=G.mul(G.add(G.mul(G.cross(fb.normal,axis),G.dot(fa.normal,fa.origin)),G.mul(G.cross(axis,fa.normal),G.dot(fb.normal,fb.origin))),1/dd),direction=G.unit(axis);
        for(const [lo,hi]of intervals(origin,direction,fa))for(const [from,to]of intervals(origin,direction,fb)){
          const start=Math.max(lo,from),end=Math.min(hi,to);if(end-start>EPS)segment(G.add(origin,G.mul(direction,start)),G.add(origin,G.mul(direction,end)),ids);
        }
      }
    }
    return{segments,points:points.map(p=>({...p,entities:[...p.entities]}))};
  }
  function drawing(cuts,scene,camera,transform,options={}){
    const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])),n=x=>Number(x.toFixed(4)),ink='#a43d32',suffix={top:'',front:"'",right:"''",left:"'''",back:"''''",bottom:"'''''"}[options.viewKey]||'',triangles=scene.triangles||[],marks=new Map();let out='';
    function marker(p,label,ids){const q=transform(p),k=q.map(v=>Math.round(v/EPS)).join(':'),hidden=triangles.some(t=>{const z=G.depthAt(p,...t);return z!==null&&z>p[2]+1e-5;}),old=marks.get(k);if(old){old.labels.add(label+suffix);old.hidden=old.hidden&&hidden;}else marks.set(k,{q,labels:new Set([label+suffix]),hidden,ids});}
    cuts.segments.forEach((cut,i)=>{
      const a=G.project(cut.a,camera),b=G.project(cut.b,camera);
      if(Math.hypot(b[0]-a[0],b[1]-a[1])<EPS){marker(a,'i'+(i+1),cut.entities);return;}
      for(const s of G.segmentVisibility(a,b,triangles)){
        const p=transform(s.a),q=transform(s.b);out+=`<path data-purpose="cut-axis" data-entities="${esc(cut.entities.join(' '))}" d="M${n(p[0])} ${n(p[1])}L${n(q[0])} ${n(q[1])}" fill="none" stroke="${ink}" stroke-width=".55"${s.hidden?' stroke-dasharray="2 1"':''}/>`;
      }
    });
    cuts.points.forEach((cut,i)=>marker(G.project(cut.p,camera),'P'+(i+1),cut.entities));
    const bb=options.labelBounds,placed=[];
    for(const {q,labels,hidden,ids}of marks.values()){
      const label=[...labels].join(' / '),width=label.length*1.65,candidates=[[q[0]+2,q[1]-2],[q[0]+2,q[1]+4],[q[0]-width-2,q[1]-2],[q[0]-width-2,q[1]+4]].map(([x,y])=>bb?[Math.max(bb.x+1.5,Math.min(bb.x+bb.w-width-1.5,x)),Math.max(bb.y+(bb.labelTop??3),Math.min(bb.y+bb.h-1.5,y))]:[x,y]),[x,y]=candidates.find(([x,y])=>!placed.some(r=>x<r.x+r.w+1&&x+width+1>r.x&&y-3<r.y+1&&y+1>r.y-3))||candidates[0];placed.push({x,y,w:width});
      out+=`<circle data-purpose="cut-point" data-entities="${esc(ids.join(' '))}" cx="${n(q[0])}" cy="${n(q[1])}" r="1" fill="${hidden?'#fff':ink}" stroke="${ink}" stroke-width=".4"/><text data-purpose="cut-label" x="${n(x)}" y="${n(y)}" font-size="2.8" fill="${ink}" stroke="#fff" stroke-width="1" paint-order="stroke">${esc(label)}</text>`;
    }
    return out;
  }
  const api={cuts,drawing};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Solution=api;
})(globalThis);
