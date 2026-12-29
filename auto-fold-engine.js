const EPS=1e-8, TAU=2*Math.PI;
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function flattenCurve(p0,p1,p2,p3,out,tol,depth=0){const d=sub(p3,p0),l=Math.hypot(...d),err=l>EPS?Math.max(Math.abs(cross(d,sub(p1,p0)))/l,Math.abs(cross(d,sub(p2,p0)))/l):Math.max(dist(p0,p1),dist(p0,p2));if(err<=tol||depth>=10){out.push(p3);return}const a=lerp(p0,p1,.5),b=lerp(p1,p2,.5),c=lerp(p2,p3,.5),d1=lerp(a,b,.5),e=lerp(b,c,.5),m=lerp(d1,e,.5);flattenCurve(p0,a,d1,m,out,tol,depth+1);flattenCurve(m,e,c,p3,out,tol,depth+1)}
function flattenArc(p,end,rx,ry,angle,large,sweep,out,tol){
 rx=Math.abs(rx);ry=Math.abs(ry);if(rx<EPS||ry<EPS){out.push(end);return}if(dist(p,end)<EPS)return;
 const phi=angle*Math.PI/180,cp=Math.cos(phi),sp=Math.sin(phi),dx=(p[0]-end[0])/2,dy=(p[1]-end[1])/2,x=cp*dx+sp*dy,y=-sp*dx+cp*dy;
 let lambda=x*x/(rx*rx)+y*y/(ry*ry);if(lambda>1){let k=Math.sqrt(lambda);rx*=k;ry*=k}
 let factor=(large===sweep?-1:1)*Math.sqrt(Math.max(0,(rx*rx*ry*ry-rx*rx*y*y-ry*ry*x*x)/(rx*rx*y*y+ry*ry*x*x||EPS))),cx=factor*rx*y/ry,cy=-factor*ry*x/rx;
 const center=[cp*cx-sp*cy+(p[0]+end[0])/2,sp*cx+cp*cy+(p[1]+end[1])/2],u=[(x-cx)/rx,(y-cy)/ry],v=[(-x-cx)/rx,(-y-cy)/ry];
 let start=Math.atan2(u[1],u[0]),delta=Math.atan2(cross(u,v),dot(u,v));if(!sweep&&delta>0)delta-=TAU;if(sweep&&delta<0)delta+=TAU;
 const step=2*Math.acos(Math.max(-1,Math.min(1,1-tol/Math.max(rx,ry)))),n=Math.max(2,Math.min(256,Math.ceil(Math.abs(delta)/Math.max(.025,step))));
 for(let i=1;i<n;i++){let t=start+delta*i/n,ax=rx*Math.cos(t),ay=ry*Math.sin(t);out.push([center[0]+cp*ax-sp*ay,center[1]+sp*ax+cp*ay])}out.push(end)
}
export function flattenPath(d,tol=.5){
 const tokens=d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)||[],out=[];let i=0,p=[0,0],start=p,lastC=null,lastQ=null,cmd='',line=null;
 const number=()=>{if(i>=tokens.length||/^[a-zA-Z]$/.test(tokens[i]))throw Error('Traçado SVG incompleto.');const n=+tokens[i++];if(!Number.isFinite(n))throw Error('Coordenada inválida.');return n};
 const point=rel=>{const x=number(),y=number();return[x+(rel?p[0]:0),y+(rel?p[1]:0)]};
 const push=q=>{if(!line){line=[p];out.push(line)}if(dist(p,q)>EPS)line.push(q);p=q};
 while(i<tokens.length){if(/^[a-zA-Z]$/.test(tokens[i]))cmd=tokens[i++];if(!cmd)throw Error('Traçado SVG sem comando');let c=cmd.toUpperCase(),rel=c!==cmd;
  if(c==='Z'){if(line&&dist(p,start)>EPS)line.push(start);p=start;cmd='';lastC=lastQ=null;continue}
  if(c==='M'){p=point(rel);start=p;line=[p];out.push(line);cmd=rel?'l':'L';lastC=lastQ=null;continue}
  if(c==='L')push(point(rel));else if(c==='H')push([number()+(rel?p[0]:0),p[1]]);else if(c==='V')push([p[0],number()+(rel?p[1]:0)]);
  else if(c==='C'||c==='S'){let q1=c==='C'?point(rel):lastC?[2*p[0]-lastC[0],2*p[1]-lastC[1]]:p,q2=point(rel),q3=point(rel);if(!line){line=[p];out.push(line)}flattenCurve(p,q1,q2,q3,line,tol);p=q3;lastC=q2;lastQ=null;continue}
  else if(c==='Q'||c==='T'){let q=c==='Q'?point(rel):lastQ?[2*p[0]-lastQ[0],2*p[1]-lastQ[1]]:p,r=point(rel);if(!line){line=[p];out.push(line)}flattenCurve(p,lerp(p,q,2/3),lerp(r,q,2/3),r,line,tol);p=r;lastQ=q;lastC=null;continue}
  else if(c==='A'){const rx=number(),ry=number(),a=number(),large=number(),sweep=number(),end=point(rel);if(![0,1].includes(large)||![0,1].includes(sweep))throw Error('Arco SVG inválido.');if(!line){line=[p];out.push(line)}flattenArc(p,end,rx,ry,a,large,sweep,line,tol);p=end;lastC=lastQ=null;continue}
  else throw Error('Comando '+c+' não suportado. Converta arcos em curvas Bézier antes de exportar.');lastC=lastQ=null;
 }
 return out.filter(l=>l.length>1)
}
const bbox=pts=>{let a=[Infinity,Infinity,-Infinity,-Infinity];for(const [x,y] of pts){a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
class Weld{constructor(tol){this.tol=tol;this.p=[];this.grid=new Map()}id(p){const nx=Math.floor(p[0]/this.tol),ny=Math.floor(p[1]/this.tol);let best=-1,ds=this.tol;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const k of this.grid.get((nx+i)+','+(ny+j))||[]){const d=dist(p,this.p[k]);if(d<=ds){best=k;ds=d}}if(best!==-1)return best;const id=this.p.length;this.p.push(p.slice());const key=nx+','+ny;const arr=this.grid.get(key)||[];arr.push(id);this.grid.set(key,arr);return id}}
function proj(p,a,b){const v=sub(b,a),m=dot(v,v);if(m<EPS)return null;const t=dot(sub(p,a),v)/m;return {t,p:lerp(a,b,t),d:dist(p,lerp(a,b,t))}}
function signedArea(p){let v=0;for(let i=0;i<p.length;i++)v+=cross(p[i],p[(i+1)%p.length]);return v/2}
function centroid(p){const a=signedArea(p);let x=0,y=0;for(let i=0;i<p.length;i++){const j=(i+1)%p.length,k=cross(p[i],p[j]);x+=(p[i][0]+p[j][0])*k;y+=(p[i][1]+p[j][1])*k}return Math.abs(a)>EPS?[x/(6*a),y/(6*a)]:p[0]}
export function inside(point,poly){let ok=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let a=poly[i],b=poly[j];if((a[1]>point[1])!==(b[1]>point[1])&&point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0])ok=!ok}return ok}
function detectParts(paths,opts={}){
 if(paths.length>1500)throw Error('Muitos traçados. Exporte apenas a faca, sem a arte.');
 let all=[];for(const path of paths)for(const p of flattenPath(path.d,opts.curveTol||.45))all.push({points:p,kind:path.kind});const B=bbox(all.flatMap(x=>x.points)),diag=Math.hypot(B[2]-B[0],B[3]-B[1]);if(!Number.isFinite(diag)||diag<=0)throw Error('Faca vazia.');
 const tol=opts.joinTol??Math.max(.12,diag*.00175),weld=new Weld(tol),segments=[];
 for(const line of all){const ids=line.points.map(p=>weld.id(p));for(let i=1;i<ids.length;i++)if(ids[i]!==ids[i-1])segments.push({a:ids[i-1],b:ids[i],kind:line.kind,splits:[0,1]})}
 if(segments.length>5000)throw Error('Muitos segmentos para a dobra automática no navegador. Simplifique a faca.');
 const points=weld.p,deg=new Array(points.length).fill(0);for(const e of segments){deg[e.a]++;deg[e.b]++}
 // Join dangling endpoints to nearby edges: small engraving gaps are common in cut files.
 for(let k=0;k<points.length;k++)if(deg[k]===1){let r=null;for(const edge of segments){if(edge.a===k||edge.b===k)continue;const q=proj(points[k],points[edge.a],points[edge.b]);if(q&&q.t>1e-5&&q.t<1-1e-5&&q.d<=tol*1.35&&(!r||q.d<r.d))r=q}if(r)points[k]=r.p}
 // Fully node segments, including touching/overlapping collinear strokes.
 for(let i=0;i<segments.length;i++){
  const e=segments[i],a=points[e.a],b=points[e.b],r=sub(b,a),rr=dot(r,r);if(rr<EPS)continue;
  for(let j=i+1;j<segments.length;j++){
   const f=segments[j],c=points[f.a],d=points[f.b];if(Math.max(a[0],b[0])+tol*.1<Math.min(c[0],d[0])||Math.max(c[0],d[0])+tol*.1<Math.min(a[0],b[0])||Math.max(a[1],b[1])+tol*.1<Math.min(c[1],d[1])||Math.max(c[1],d[1])+tol*.1<Math.min(a[1],b[1]))continue;
   const s=sub(d,c),ss=dot(s,s),ca=sub(c,a),den=cross(r,s);if(ss<EPS)continue;
   if(Math.abs(den)>1e-9*Math.sqrt(rr*ss)){let t=cross(ca,s)/den,u=cross(ca,r)/den;if(t>=-1e-7&&t<=1+1e-7&&u>=-1e-7&&u<=1+1e-7){e.splits.push(Math.max(0,Math.min(1,t)));f.splits.push(Math.max(0,Math.min(1,u)))}}
   else if(Math.abs(cross(ca,r))/Math.sqrt(rr)<tol*.1){for(const v of [c,d]){const q=proj(v,a,b);if(q.t>0&&q.t<1)e.splits.push(q.t)}for(const v of [a,b]){const q=proj(v,c,d);if(q.t>0&&q.t<1)f.splits.push(q.t)}}
  }
 }
 const nodes=new Weld(Math.max(.02,tol*.08)),edges=new Map(),key=(a,b)=>a<b?a+','+b:b+','+a;for(const e of segments){const ts=[...new Set(e.splits.map(t=>Math.round(t*1e8)/1e8))].sort((a,b)=>a-b);for(let i=1;i<ts.length;i++){let a=nodes.id(lerp(points[e.a],points[e.b],ts[i-1])),b=nodes.id(lerp(points[e.a],points[e.b],ts[i]));if(a===b)continue;let k=key(a,b),prev=edges.get(k);if(!prev||e.kind==='crease')edges.set(k,{a,b,kind:e.kind,faces:[]})}}
 const adj=nodes.p.map(()=>new Set());for(const e of edges.values()){adj[e.a].add(e.b);adj[e.b].add(e.a)}
 const queue=[];for(let k=0;k<adj.length;k++)if(adj[k].size===1)queue.push(k);while(queue.length){let a=queue.pop();if(adj[a].size!==1)continue;let b=[...adj[a]][0];adj[a].delete(b);adj[b].delete(a);edges.delete(key(a,b));if(adj[b].size===1)queue.push(b)}
 const rings=adj.map((s,a)=>[...s].sort((i,j)=>Math.atan2(nodes.p[i][1]-nodes.p[a][1],nodes.p[i][0]-nodes.p[a][0])-Math.atan2(nodes.p[j][1]-nodes.p[a][1],nodes.p[j][0]-nodes.p[a][0])));
 const seen=new Set(),faces=[];
 for(const e of edges.values())for(const [initialA,initialB] of [[e.a,e.b],[e.b,e.a]]){let a=initialA,b=initialB,ring=[],walk=[],valid=false;for(let i=0;i<edges.size*2+5;i++){const k=a+'>'+b;if(seen.has(k)){valid=a===initialA&&b===initialB;break}seen.add(k);ring.push(nodes.p[a]);walk.push(key(a,b));const neighbors=rings[b],idx=neighbors.indexOf(a);if(idx<0)break;const c=neighbors[(idx-1+neighbors.length)%neighbors.length];a=b;b=c}
  let area=signedArea(ring);if(valid&&ring.length>=3&&area>Math.max(1,diag*diag*.000015)){let id=faces.length;faces.push({id,poly:ring,area,center:centroid(ring),bbox:bbox(ring),neighbors:[]});for(const k of walk){const e=edges.get(k);if(e&&!e.faces.includes(id))e.faces.push(id)}}
 }
 const links=new Map();for(const e of edges.values()){if(e.kind!=='crease'||e.faces.length!==2)continue;const [a,b]=e.faces,k=key(a,b),l=links.get(k)||{a,b,lines:[]};l.lines.push([nodes.p[e.a],nodes.p[e.b]]);links.set(k,l)}
 for(const l of links.values()){const all=l.lines.flat(),line=l.lines.reduce((a,b)=>dist(...a)>dist(...b)?a:b),u=sub(line[1],line[0]),len=Math.hypot(...u),dir=u.map(x=>x/len);const ordered=all.map(p=>({p,t:dot(sub(p,line[0]),dir)})).sort((a,b)=>a.t-b.t);l.hinge=[ordered[0].p,ordered.at(-1).p];const maxDev=Math.max(...all.map(p=>Math.abs(cross(dir,sub(p,line[0])))));if(maxDev>tol*2)continue;l.len=dist(...l.hinge);if(l.len<tol)continue;faces[l.a].neighbors.push({id:l.b,hinge:l.hinge,len:l.len});faces[l.b].neighbors.push({id:l.a,hinge:l.hinge,len:l.len})}
 const used=new Set(),groups=[];for(const f of faces){if(used.has(f.id))continue;let q=[f.id],ids=[];used.add(f.id);while(q.length){const k=q.shift();ids.push(k);for(const p of faces[k].neighbors)if(!used.has(p.id)){used.add(p.id);q.push(p.id)}}if(ids.length<3)continue;const fs=ids.map(k=>faces[k]),area=fs.reduce((a,v)=>a+v.area,0),box=bbox(fs.flatMap(f=>f.poly)),center=[(box[0]+box[2])/2,(box[1]+box[3])/2];groups.push({faces:fs,area,box,center})}
 groups.sort((a,b)=>a.center[0]-b.center[0]||a.center[1]-b.center[1]);for(const g of groups){let best=g.faces[0],score=-Infinity;const maxArea=Math.max(...g.faces.map(f=>f.area));for(const f of g.faces){let substantial=f.neighbors.filter(n=>faces[n.id].area>maxArea*.12),degree=substantial.length,rect=f.area/Math.max(1,(f.bbox[2]-f.bbox[0])*(f.bbox[3]-f.bbox[1])),central=dist(f.center,g.center)/Math.hypot(g.box[2]-g.box[0],g.box[3]-g.box[1]);const minNeighbor=substantial.length?Math.min(...substantial.map(n=>faces[n.id].area))/maxArea:0;let v=Math.min(4,degree)*10+rect*9+Math.sqrt(f.area/maxArea)*4+minNeighbor*9-central*3;if(v>score){score=v;best=f}}g.root=best.id;g.cycles=g.faces.reduce((a,f)=>a+f.neighbors.length,0)/2-(g.faces.length-1)}
 return {groups,faces,segments:segments.length,tolerance:tol,bounds:B}
}
// A few CAD exports encode a gusset's score as separate black dashes. Only
// infer a virtual hinge when several collinear dashes lie inside an already
// detected cyclic corner panel; isolated cuts and ventilation slots stay cuts.
function dashedHinges(paths,result){
 const raw=[];for(const p of paths)if(p.kind==='cut'){try{let a=flattenPath(p.d,.4);if(a.length===1&&a[0].length===2){const [u,v]=a[0],l=dist(u,v);if(l>result.tolerance*1.8)raw.push({u,v,l,mid:lerp(u,v,.5)})}}catch{}}
 const out=[];for(const g of result.groups)if(g.cycles>0){const maxArea=Math.max(...g.faces.map(f=>f.area));for(const f of g.faces){if(f.neighbors.length!==2||f.area>maxArea*.65||f.area/Math.max(1,(f.bbox[2]-f.bbox[0])*(f.bbox[3]-f.bbox[1]))>.82)continue;
  const candidates=raw.filter(x=>inside(x.mid,f.poly)&&x.l<Math.sqrt(f.area)*.35);let best=null;
  for(const c of candidates){let axis=sub(c.v,c.u).map(x=>x/c.l),col=candidates.filter(d=>Math.abs(cross(axis,sub(d.v,d.u)))/d.l<.04&&Math.abs(cross(axis,sub(d.mid,c.mid)))<result.tolerance*.5);if(col.length>=3&&(!best||col.length>best.col.length))best={axis,org:c.u,col}}
  if(!best)continue;const {axis,org,col}=best,ts=col.flatMap(x=>[dot(sub(x.u,org),axis),dot(sub(x.v,org),axis)]).sort((a,b)=>a-b),span=ts.at(-1)-ts[0];if(span<Math.sqrt(f.area)*.35)continue;
  const hits=[];for(let i=0;i<f.poly.length;i++){const a=f.poly[i],b=f.poly[(i+1)%f.poly.length],v=sub(b,a),den=cross(axis,v);if(Math.abs(den)<EPS)continue;const t=cross(sub(a,org),v)/den,w=cross(sub(a,org),axis)/den;if(w>=-1e-7&&w<=1+1e-7)hits.push(t)}
  let left=hits.filter(t=>t<=ts[0]+result.tolerance).sort((a,b)=>b-a)[0],right=hits.filter(t=>t>=ts.at(-1)-result.tolerance).sort((a,b)=>a-b)[0];if(left===undefined||right===undefined||right-left<span*.85||right-left>span*1.8)continue;
  const a=[org[0]+left*axis[0],org[1]+left*axis[1]],b=[org[0]+right*axis[0],org[1]+right*axis[1]];out.push({kind:'crease',virtual:true,d:'M '+a.join(' ')+' L '+b.join(' ')});
 }}
 return out;
}
export function analyze(paths,opts={}){const initial=detectParts(paths,opts),virtualCreases=dashedHinges(paths,initial);if(!virtualCreases.length)return {...initial,virtualCreases:[]};const improved=detectParts([...paths,...virtualCreases],opts);if(improved.groups.length!==initial.groups.length||improved.faces.length<initial.faces.length)return {...initial,virtualCreases:[]};return {...improved,virtualCreases}}

const identity=()=>[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
const matMul=(a,b)=>{let r=new Array(16).fill(0);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)r[i*4+j]+=a[i*4+k]*b[k*4+j];return r};
export const matPoint=(m,p)=>[m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+m[3],m[4]*p[0]+m[5]*p[1]+m[6]*p[2]+m[7],m[8]*p[0]+m[9]*p[1]+m[10]*p[2]+m[11]];
function axisRot(a,b,angle){
 const ux=b[0]-a[0],uz=b[1]-a[1],l=Math.hypot(ux,uz)||1,x=ux/l,z=uz/l,c=Math.cos(angle),s=Math.sin(angle),v=1-c;
 const m=[c+x*x*v,-z*s,x*z*v,0,z*s,c,-x*s,0,z*x*v,x*s,c+z*z*v,0,0,0,0,1],p=[a[0],0,a[1]],q=matPoint(m,p);m[3]=p[0]-q[0];m[7]=-q[1];m[11]=p[2]-q[2];return m
}
const rectScore=f=>f.area/Math.max(1,(f.bbox[2]-f.bbox[0])*(f.bbox[3]-f.bbox[1]));
export function buildTree(group,root=group.root){
 const map=new Map(group.faces.map(f=>[f.id,f])),order=[],seen=new Set([root]),depth=new Map([[root,0]]),rootFace=map.get(root);if(!rootFace)throw Error('Face de base inválida.');
 const q=[root];while(q.length){const parent=q.shift(),p=map.get(parent),next=p.neighbors.filter(n=>!seen.has(n.id)).sort((a,b)=>map.get(b.id).area-map.get(a.id).area||b.len-a.len);for(const n of next){if(seen.has(n.id))continue;const child=map.get(n.id),d=depth.get(parent)+1,side=cross(sub(n.hinge[1],n.hinge[0]),sub(child.center,n.hinge[0])),sign=side>0?-1:1;let angle=90;
  // Corner gussets with two wall hinges are overconstrained; render a tucked
  // approximation by selecting a spanning tree, not a claim of rigid closure.
  const connectedRootWalls=child.neighbors.filter(x=>depth.get(x.id)===1).length;
  if(group.cycles>0&&d>1&&connectedRootWalls>=2&&rectScore(child)<.78)angle=155;
  const l={parent,child:n.id,depth:d,hinge:n.hinge,sign,angle,defaultAngle:angle,role:'Face '+(n.id+1)};order.push(l);seen.add(n.id);depth.set(n.id,d);q.push(n.id);
 }}
 // A rectangular face approximately as large as the bottom, attached to one
 // of its raised walls, is a plausible lid. Small flaps are not lids.
 const candidates=order.filter(l=>l.depth===2&&map.get(l.child).area>=rootFace.area*.67&&rectScore(map.get(l.child))>.78).sort((a,b)=>map.get(b.child).area-map.get(a.child).area);
 const lid=candidates[0]?.child??null;if(lid!==null)order.find(x=>x.child===lid).role='Tampa provável';
 const t={root,order,lid,map,closureError:0};
 calibrateWalls(t,group);
 closeGussets(t,group);
 return t;
}
export function foldMatrices(tree,progress=1,lidOpen=0){
 const m=new Map([[tree.root,identity()]]);for(const j of tree.order){let degrees=j.angle;if(j.child===tree.lid)degrees-=lidOpen;const rot=axisRot(j.hinge[0],j.hinge[1],j.sign*degrees*Math.PI/180*progress);m.set(j.child,matMul(m.get(j.parent),rot))}return m
}

// Taper calibration for a rectangular base: wall expansion along one side
// determines the outward lean of the neighboring side. This aligns top
// corners instead of forcing all walls vertical.
function calibrateWalls(tree,group){
 const root=tree.map.get(tree.root),walls=tree.order.filter(j=>j.depth===1);
 if(walls.length!==4||rectScore(root)<.9)return;
 const info=walls.map(j=>{let f=tree.map.get(j.child),[a,b]=j.hinge,line=sub(b,a),len=Math.hypot(...line),u=line.map(x=>x/len),sgn=Math.sign(cross(u,sub(f.center,a)))||1;const proj=f.poly.map(p=>({along:dot(sub(p,a),u),height:sgn*cross(u,sub(p,a))})),h=Math.max(...proj.map(p=>p.height)),far=proj.filter(p=>p.height>=h-Math.max(1.5,h*.03));return{j,u,h,delta:(Math.max(...far.map(p=>p.along))-Math.min(...far.map(p=>p.along))-len)/2}});
 for(const a of info){const neighbors=info.filter(b=>Math.abs(dot(a.u,b.u))<.3);if(neighbors.length!==2||a.h<1)continue;const shift=(neighbors[0].delta+neighbors[1].delta)/2;if(Math.abs(shift)<=a.h*.42)a.j.angle=a.j.defaultAngle=Math.acos(Math.max(-.4,Math.min(.4,shift/a.h)))*180/Math.PI}
 // The lid and distal flaps should end horizontal despite a tapered wall.
 for(const j of tree.order.filter(j=>j.depth===2)){const parent=info.find(w=>w.j.child===j.parent);if(!parent)continue;const a=sub(j.hinge[1],j.hinge[0]),l=Math.hypot(...a),u=a.map(x=>x/l);if(Math.abs(dot(u,parent.u))>.94){const distToBase=Math.abs(cross(parent.u,sub(j.hinge[0],parent.j.hinge[0])));if(distToBase>parent.h*.72)j.angle=j.defaultAngle=180-parent.j.angle}}
}
function closeGussets(tree,group){
 const byChild=new Map(tree.order.map(j=>[j.child,j])),paired=new Set(),root=tree.map.get(tree.root),margin=Math.min(root.bbox[2]-root.bbox[0],root.bbox[3]-root.bbox[1])*.22;
 for(const f of group.faces)for(const n of f.neighbors){if(f.id>=n.id)continue;const a=byChild.get(f.id),b=byChild.get(n.id);if(!a||!b||a.parent===b.parent||a.parent===n.id||b.parent===f.id||a.depth!==2||b.depth!==2||paired.has(a.child)||paired.has(b.child)||f.area>root.area*.72||tree.map.get(n.id).area>root.area*.72)continue;
   const fixed=foldMatrices(tree),ma=fixed.get(a.parent),mb=fixed.get(b.parent);if(!ma||!mb)continue;const cA=tree.map.get(a.child).center,cB=tree.map.get(b.child).center,l=Math.max(n.len,1);
   function evalAngle(j,m,angle,p){return matPoint(matMul(m,axisRot(j.hinge[0],j.hinge[1],j.sign*angle*Math.PI/180)),[p[0],0,p[1]])}
   function penalty(p){return Math.max(0,root.bbox[0]-margin-p[0],p[0]-root.bbox[2]-margin)**2+Math.max(0,root.bbox[1]-margin-p[2],p[2]-root.bbox[3]-margin)**2+Math.max(0,-p[1])**2}
   function cost(x,y){let e=0;for(const h of n.hinge){const u=evalAngle(a,ma,x,h),v=evalAngle(b,mb,y,h);e+=u.reduce((s,z,i)=>s+(z-v[i])**2,0)}const ca=evalAngle(a,ma,x,cA),cb=evalAngle(b,mb,y,cB);return (e+.7*(penalty(ca)+penalty(cb)))/(l*l)+.000025*(Math.abs(x-135)+Math.abs(y-135))}
   let best={x:a.angle,y:b.angle,v:Infinity};for(let x=-180;x<=180;x+=15)for(let y=-180;y<=180;y+=15){let v=cost(x,y);if(v<best.v)best={x,y,v}}
   for(const step of [5,1,.2]){const prev=best;for(let x=prev.x-3*step;x<=prev.x+3*step+.001;x+=step)for(let y=prev.y-3*step;y<=prev.y+3*step+.001;y+=step){if(Math.abs(x)>180||Math.abs(y)>180)continue;let v=cost(x,y);if(v<best.v)best={x,y,v}}}
   if(best.v<.1){a.angle=a.defaultAngle=best.x;b.angle=b.defaultAngle=best.y;paired.add(a.child);paired.add(b.child);tree.closureError=Math.max(tree.closureError,Math.sqrt(best.v)*l)}
 }
}
