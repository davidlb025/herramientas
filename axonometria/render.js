(function(root){
  'use strict';
  const G=root.AxoGeo,n=x=>Number(x.toFixed(4)),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  function paths(scene,transform,{hidden=false,stroke=1.5,selection=null}={}){
    const groups=new Map();
    for(const s of [...G.distinctHidden(scene),...scene.segments.filter(s=>!s.hidden)]){if(s.hidden&&!hidden)continue;const key=(s.hidden?'h':'v')+(s.block.id===selection?'s':''),a=transform(s.a),b=transform(s.b);let group=groups.get(key);if(!group){group={hidden:s.hidden,selected:s.block.id===selection,d:''};groups.set(key,group);}group.d+=`M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`;}
    return[...groups.values()].sort((a,b)=>Number(b.hidden)-Number(a.hidden)).map(p=>`<path data-kind="${p.hidden?'hidden':'visible'}"${p.selected?' data-selected':''} d="${p.d}" fill="none" stroke="${p.selected?'#936e18':p.hidden?'#8b99a5':'#334d62'}" stroke-width="${n(p.hidden?stroke*.7:stroke)}"${p.hidden?` stroke-dasharray="${n(stroke*3)} ${n(stroke*2.2)}"`:''} stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  }
  function ghost(block,camera,transform,valid){const m=G.mesh(block);return`<g data-purpose="placement-preview"${valid?'':' data-invalid'} fill="none" stroke="${valid?'#315d8b':'#b03a46'}" stroke-width="1.5" stroke-dasharray="5 3">${m.edges.map(e=>{const a=transform(G.project(e.a,camera)),b=transform(G.project(e.b,camera));return`<path d="M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}"/>`;}).join('')}</g>`;}
  function grid(camera,transform){let d='';for(let i=0;i<=16;i++)for(const [a,b]of [[[i,0,0],[i,16,0]],[[0,i,0],[16,i,0]]]){const p=transform(G.project(a,camera)),q=transform(G.project(b,camera));d+=`M${n(p[0])} ${n(p[1])}L${n(q[0])} ${n(q[1])}`;}return`<path d="${d}" fill="none" stroke="#dfe7ed" stroke-width=".7"/>`;}
  function compass(camera){const center=[43,45];return`<svg viewBox="0 0 90 80">${G.USER_AXES.map(axis=>{const p=G.project(axis.world,camera),end=[center[0]+p[0]*27,center[1]+p[1]*27];return`<path data-axis="${axis.name}" d="M${center}L${n(end[0])} ${n(end[1])}" stroke="var(--compass-${axis.name.toLowerCase()},${axis.color})" stroke-width="1.5"/><text x="${n(end[0]+3)}" y="${n(end[1]-3)}" fill="var(--compass-${axis.name.toLowerCase()},${axis.color})" font-size="10" font-family="Segoe UI,Arial">${axis.name}</text>`;}).join('')}<circle cx="43" cy="45" r="2" fill="#596977"/></svg>`;}
  class SolidRenderer{
    constructor(canvas){
      this.canvas=canvas;const gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true});this.gl=gl;
      if(!gl){this.ctx=canvas.getContext('2d');return;}
      const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('No se pudo preparar el dibujo 3D.');return s;};
      const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec3 position;attribute vec3 color;varying vec3 vColor;void main(){gl_Position=vec4(position,1.0);vColor=color;}'));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 vColor;void main(){gl_FragColor=vec4(vColor,1.0);}'));gl.linkProgram(program);gl.useProgram(program);this.program=program;this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
      for(const [name,offset]of [['position',0],['color',12]]){const location=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,3,gl.FLOAT,false,24,offset);}
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
      canvas.addEventListener('webglcontextlost',event=>event.preventDefault());
    }
    render(model,camera,transform,width,height,selection,show=true){
      const canvas=this.canvas,dpr=Math.min(devicePixelRatio||1,2),W=Math.round(width*dpr),H=Math.round(height*dpr);if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
      const color=tri=>{const normal=tri.face.normal,shade=.68+.24*Math.max(0,normal[2])+.10*Math.max(0,G.dot(normal,G.unit([-.7,-1,1]))),base=tri.block.id===selection?[.88,.72,.39]:[.69,.79,.86];return base.map(c=>Math.min(1,c*shade));};
      if(!this.gl){const ctx=this.ctx;if(!ctx)return;ctx.clearRect(0,0,W,H);if(!show)return;ctx.setTransform(dpr,0,0,dpr,0,0);const faces=model.triangles.map(t=>({...t,p:t.points.map(p=>G.project(p,camera))})).sort((a,b)=>G.mean(a.p)[2]-G.mean(b.p)[2]);for(const tri of faces){const ps=tri.p.map(transform);ctx.beginPath();ps.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle='rgb('+color(tri).map(c=>Math.round(c*255)).join(',')+')';ctx.fill();}ctx.setTransform(1,0,0,1,0,0);return;}
      const gl=this.gl;gl.viewport(0,0,W,H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(!show)return;
      const data=[];for(const tri of model.triangles){const rgb=color(tri);for(const point of tri.points){const p=G.project(point,camera),q=transform(p);data.push(q[0]/width*2-1,1-q[1]/height*2,-p[2]/50,...rgb);}}
      gl.useProgram(this.program);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,data.length/6);
    }
  }
  function svgDocument(content,width,height,title='Axonometría'){return`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><rect width="${width}" height="${height}" fill="#fff"/>${content}</svg>`;}
  function exportPiece(doc,camera,options={}){const b=G.bounds(doc.blocks,camera),scale=Math.min(860/b.width,580/b.height),transform=p=>[460+(p[0]-b.center[0])*scale,340+(p[1]-b.center[1])*scale],model=G.build(doc.blocks,!!options.seams);return svgDocument(paths(G.scene(model,camera),transform,{hidden:!!options.hidden,stroke:1.7}),920,680,doc.name);}
  root.AxoRender={paths,ghost,grid,compass,SolidRenderer,svgDocument,exportPiece,esc};
})(globalThis);
