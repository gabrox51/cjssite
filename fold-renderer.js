import earcut from './earcut.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),triCache=new WeakMap();
function inds(poly){let n=triCache.get(poly);if(!n){n=earcut(poly.flat());triCache.set(poly,n)}return n}
function makeGL(canvas){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,preserveDrawingBuffer:true,premultipliedAlpha:false});if(!gl)return null;
 const vs=`attribute vec3 aPos;attribute vec2 aUV;attribute vec3 aColor;attribute float aOuter;
 varying vec2 vUV;varying vec3 vColor;varying float vOuter;
 void main(){gl_Position=vec4(aPos,1.);vUV=aUV;vColor=aColor;vOuter=aOuter;}`;
 const fs=`precision mediump float;varying vec2 vUV;varying vec3 vColor;varying float vOuter;uniform sampler2D uArt;uniform sampler2D uCuts;uniform float uHasArt;uniform float uArtScale;uniform vec2 uShift;uniform vec3 uInk;
 void main(){vec3 rgb=vColor;vec2 auv=(vUV-vec2(.5)-uShift)/uArtScale+vec2(.5);if(uHasArt>.5&&vOuter>.5&&auv.x>=0.&&auv.x<=1.&&auv.y>=0.&&auv.y<=1.){vec4 a=texture2D(uArt,auv);rgb=mix(rgb,a.rgb,a.a);}if(vUV.x>=0.&&vUV.x<=1.&&vUV.y>=0.&&vUV.y<=1.){float c=texture2D(uCuts,vUV).a;rgb=mix(rgb,uInk,c*.68);}gl_FragColor=vec4(rgb,1.);}`;
 const shader=(type,s)=>{const x=gl.createShader(type);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x};
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 const spec=[['aPos',3,0],['aUV',2,3],['aColor',3,5],['aOuter',1,8]];for(const [name,size,offset] of spec){const k=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,size,gl.FLOAT,false,36,offset*4)}const uni=name=>gl.getUniformLocation(program,name);
 const artTex=gl.createTexture(),cutTex=gl.createTexture();let lastArt,lastCut;
 function tex(slot,t,image){gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);if(image)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,0]))}
 tex(0,artTex,null);tex(1,cutTex,null);gl.uniform1i(uni('uArt'),0);gl.uniform1i(uni('uCuts'),1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 return {name:'WebGL · profundidade real',resize(W,H,dpr){canvas.width=Math.max(1,Math.round(W*dpr));canvas.height=Math.max(1,Math.round(H*dpr));gl.viewport(0,0,canvas.width,canvas.height)},render(faces,settings){if(gl.isContextLost())return false;const {W,H,vb,art,cuts,artScale,shift,ink}=settings;if(lastArt!==art){tex(0,artTex,art);lastArt=art}if(lastCut!==cuts){tex(1,cutTex,cuts);lastCut=cuts}const zz=faces.flatMap(f=>f.q.map(p=>p[2])),min=Math.min(...zz),max=Math.max(...zz),range=Math.max(1,max-min),arr=[];
 for(const f of faces)for(const k of inds(f.poly)){const p=f.q[k],v=f.poly[k];arr.push(p[0]/W*2-1,1-p[1]/H*2,1-2*(p[2]-min)/range*.995-.0025,(v[0]-vb[0])/vb[2],(v[1]-vb[1])/vb[3],f.rgb[0]/255,f.rgb[1]/255,f.rgb[2]/255,f.exterior?1:0)}
 gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.DYNAMIC_DRAW);gl.uniform1f(uni('uHasArt'),art?1:0);gl.uniform1f(uni('uArtScale'),artScale);gl.uniform2f(uni('uShift'),shift[0],shift[1]);gl.uniform3f(uni('uInk'),ink[0]/255,ink[1]/255,ink[2]/255);gl.drawArrays(gl.TRIANGLES,0,arr.length/9);return true}};
}
function makeCPU(canvas){
 const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw Error('Visualização 3D indisponível.');let depth,image,artOld,cutOld,artData,cutData;
 function data(c){if(!c)return null;let x=c.getContext('2d',{willReadFrequently:true});return {w:c.width,h:c.height,p:x.getImageData(0,0,c.width,c.height).data}}
 const sample=(m,u,v)=>{if(!m||u<0||u>1||v<0||v>1)return -1;return (clamp(Math.floor(v*m.h),0,m.h-1)*m.w+clamp(Math.floor(u*m.w),0,m.w-1))*4};
 return {name:'Canvas · profundidade real',resize(W,H,dpr){let k=Math.min(dpr,720/Math.max(W,H));canvas.width=Math.max(1,Math.floor(W*k));canvas.height=Math.max(1,Math.floor(H*k));image=ctx.createImageData(canvas.width,canvas.height);depth=new Float32Array(canvas.width*canvas.height)},render(faces,s){if(!image)return true;const {W,H,vb,art,cuts,artScale,shift,ink}=s,w=canvas.width,h=canvas.height,sx=w/W,sy=h/H,pix=image.data;pix.fill(0);depth.fill(-Infinity);if(artOld!==art){artData=data(art);artOld=art}if(cutOld!==cuts){cutData=data(cuts);cutOld=cuts}
  for(const f of faces){const idx=inds(f.poly),pts=f.q.map(p=>[p[0]*sx,p[1]*sy,p[2]]),uv=f.poly.map(p=>[(p[0]-vb[0])/vb[2],(p[1]-vb[1])/vb[3]]);for(let t=0;t<idx.length;t+=3){const [i,j,k]=idx.slice(t,t+3),a=pts[i],b=pts[j],c=pts[k],u=uv[i],v=uv[j],q=uv[k],den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-7)continue;const xmin=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),xmax=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0]))),ymin=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),ymax=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1]))),dA=(b[1]-c[1])/den,dB=(c[1]-a[1])/den;
  for(let y=ymin;y<=ymax;y++){let wa=((b[1]-c[1])*(xmin+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den,wb=((c[1]-a[1])*(xmin+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den;
   for(let x=xmin;x<=xmax;x++,wa+=dA,wb+=dB){let wc=1-wa-wb;if(wa<-.0001||wb<-.0001||wc<-.0001)continue;const z=wa*a[2]+wb*b[2]+wc*c[2],p=y*w+x;if(z+1e-5<depth[p])continue;depth[p]=z;let uu=wa*u[0]+wb*v[0]+wc*q[0],vv=wa*u[1]+wb*v[1]+wc*q[1],r=f.rgb[0],g=f.rgb[1],bl=f.rgb[2];if(f.exterior&&artData){const ar=sample(artData,(uu-.5-shift[0])/artScale+.5,(vv-.5-shift[1])/artScale+.5);if(ar>=0){const al=artData.p[ar+3]/255;r=r*(1-al)+artData.p[ar]*al;g=g*(1-al)+artData.p[ar+1]*al;bl=bl*(1-al)+artData.p[ar+2]*al}}const ci=sample(cutData,uu,vv);if(ci>=0){const al=cutData.p[ci+3]/255*.68;r=r*(1-al)+ink[0]*al;g=g*(1-al)+ink[1]*al;bl=bl*(1-al)+ink[2]*al}let o=p*4;pix[o]=r;pix[o+1]=g;pix[o+2]=bl;pix[o+3]=255;}
  }
 }}
 ctx.putImageData(image,0,0);return true}
 }
}
export function createRenderer(canvas){let gl=null;try{gl=makeGL(canvas)}catch(e){console.warn('WebGL init:',e.message)}if(gl)return gl;
// If initializing WebGL acquired the context before failing, use a fresh
// canvas. For the usual unavailable-WebGL case the existing canvas works.
try{return makeCPU(canvas)}catch(e){throw Error('Não foi possível iniciar a renderização 3D. Reabra a página.')}
}
