import * as pdfjs from './pdfjs/pdf.min.js';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('./pdfjs/pdf.worker.min.js',import.meta.url).href;
const $=id=>document.getElementById(id), {OPS}=pdfjs;
let doc,loadingTask,page,current=0,token=0,paths=[],vp,sourceName='',artCanvas=document.createElement('canvas'),texture=document.createElement('canvas'),ctx=$('bag').getContext('2d'),yaw=-.34,pitch=-.26,flat=false,mode='bag';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
const fmt=n=>Number(n.toFixed(3));
function pathD(data,m){
 let d=[],i=0;const pt=()=>{const x=data[i++],y=data[i++];if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('Coordenada inválida');return [fmt(m[0]*x+m[2]*y+m[4]),fmt(m[1]*x+m[3]*y+m[5])].join(' ')};
 while(i<data.length){const op=data[i++];if(op===0)d.push('M '+pt());else if(op===1)d.push('L '+pt());else if(op===2)d.push('C '+pt()+' '+pt()+' '+pt());else if(op===3)d.push('Q '+pt()+' '+pt());else if(op===4)d.push('Z');else throw Error('Traçado não reconhecido')}
 return d.join(' ');
}
function normalizedColor(s){if(typeof s==='string'){const c=document.createElement('canvas').getContext('2d');c.fillStyle='#000';c.fillStyle=s;return c.fillStyle.toLowerCase()}if(Array.isArray(s)||ArrayBuffer.isView(s)){const vals=Array.from(s).map(x=>Math.round(x<=1?x*255:x));return '#'+vals.slice(0,3).map(x=>clamp(x,0,255).toString(16).padStart(2,'0')).join('')}return '#000000'}
async function vectorPaths(p){
 const list=await p.getOperatorList(),base=p.getViewport({scale:1}).transform;let matrix=[1,0,0,1,0,0],color='#000000',stack=[],out=[],count=0;
 const strokeOps=new Set([OPS.stroke,OPS.closeStroke,OPS.fillStroke,OPS.eoFillStroke,OPS.closeFillStroke,OPS.closeEOFillStroke]);
 const save=()=>stack.push([matrix.slice(),color]);const restore=()=>{if(stack.length)[matrix,color]=stack.pop()};
 for(let i=0;i<list.fnArray.length;i++){
  const op=list.fnArray[i],a=list.argsArray[i]||[];
  if(op===OPS.save||op===OPS.beginGroup){save();if(op===OPS.beginGroup&&a[0]?.matrix?.length===6)matrix=mul(matrix,a[0].matrix)}
  else if(op===OPS.restore||op===OPS.endGroup)restore();
  else if(op===OPS.transform&&a.length===6)matrix=mul(matrix,a);
  else if(op===OPS.paintFormXObjectBegin){save();if(a[0]?.length===6)matrix=mul(matrix,a[0])}
  else if(op===OPS.paintFormXObjectEnd)restore();
  else if(op===OPS.setStrokeRGBColor)color=normalizedColor(a[0]);
  else if(op===OPS.setStrokeTransparent)color='transparent';
  else if(op===OPS.constructPath&&strokeOps.has(a[0])&&a[1]?.[0]?.length&&color!=='transparent'){
   count+=a[1][0].length;if(out.length>=10000||count>300000)throw Error('PDF com traçados demais. Exporte apenas a faca.');
   let d=pathD(a[1][0],mul(base,matrix));if([OPS.closeStroke,OPS.closeFillStroke,OPS.closeEOFillStroke].includes(a[0])&&!d.endsWith('Z'))d+=' Z';if(d)out.push({d,color});
  }
 }
 return out;
}
function showError(e){$('status').textContent=e?.message||String(e);$('status').style.color='#a32121'}
async function loadFile(bytes,name,initial){
 const old=loadingTask;const my=++token;$('status').style.color='';$('status').textContent='Abrindo PDF…';$('result').hidden=true;
 if(bytes.byteLength>30*1024*1024)throw Error('Use um PDF de até 30 MB.');
 const task=pdfjs.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,useWasm:false});const next=await task.promise;
 if(my!==token){await task.destroy();return}if(old)await old.destroy().catch(()=>{});doc=next;loadingTask=task;sourceName=name;
 $('pageSelect').replaceChildren(...Array.from({length:doc.numPages},(_,i)=>Object.assign(document.createElement('option'),{value:String(i+1),textContent:'Página '+(i+1)})));$('pageSelect').disabled=false;
 await openPage(Math.min(initial||1,doc.numPages));
}
async function openPage(n){
 const my=++token;const p=await doc.getPage(n);$('status').textContent='Lendo página '+n+'…';
 const v=p.getViewport({scale:1}),s=Math.min(2,2000/Math.max(v.width,v.height)),display=p.getViewport({scale:s});
 const c=document.createElement('canvas');c.width=Math.round(display.width);c.height=Math.round(display.height);
 await p.render({canvasContext:c.getContext('2d'),viewport:display,background:'rgb(255,255,255)'}).promise;
 let extracted=[];try{extracted=await vectorPaths(p)}catch(e){$('status').textContent='Arte renderizada; não foi possível ler os traçados: '+e.message;}
 if(my!==token)return;current=n;page=p;vp=v;paths=extracted;artCanvas=c;
 $('pageSelect').value=String(n);let view=$('pdfview');view.width=c.width;view.height=c.height;view.getContext('2d').drawImage(c,0,0);
 $('result').hidden=false;$('status').textContent=sourceName+' · página '+n+' de '+doc.numPages;
 const colors=[...new Set(paths.map(p=>p.color))];let red=colors.find(c=>/^#[a-f\d]{6}$/.test(c)&&parseInt(c.slice(1,3),16)>110&&parseInt(c.slice(3,5),16)<100&&parseInt(c.slice(5,7),16)<120),black=colors.find(c=>/^#[a-f\d]{6}$/.test(c)&&Math.max(parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16))<75);
 for(const [id,def] of [['cutColor',black],['foldColor',red]]){
  const sel=$(id);sel.replaceChildren(Object.assign(document.createElement('option'),{value:'',textContent:'Selecione a cor'}),...colors.map(c=>Object.assign(document.createElement('option'),{value:c,textContent:c+' ('+paths.filter(p=>p.color===c).length+' traços)'})));sel.value=def||'';
 }
 $('notice').classList.toggle('warning',!(red&&black));$('notice').textContent=red&&black?'Traços vetoriais em preto e vermelho encontrados. Confira a seleção antes de exportar a faca.':'Não encontramos corte e vinco em cores separadas nesta página. Se for a arte aberta de uma sacola, use a montagem visual pelas quatro faces.';
 setMode(red&&black?'cut':'bag');flat=false;yaw=-.34;pitch=-.26;updateTexture();updateControls();draw();
}
function updateControls(){if(!vp)return;const f=+$('ratio').value/100,side=1-f,w=vp.width,h=vp.height;const W=fmt(w*f/2*25.4/72),D=fmt(w*side/2*25.4/72),H=fmt(h*25.4/72);$('ratio-label').textContent=(f*100).toFixed(1)+'%';$('size').textContent='Página: '+(w*25.4/72).toFixed(1)+' × '+(h*25.4/72).toFixed(1)+' mm. Faces estimadas (sem descontar abas): '+W.toFixed(1)+' × '+D.toFixed(1)+' × '+H.toFixed(1)+' mm. Confirme a escala.';const cuts=[f/2,.5,.5+f/2];$('guides').replaceChildren(...cuts.map(p=>{let d=document.createElement('div');d.style.left=(p*100)+'%';return d}),...[['Frente',f/4],['Lateral',f/2+side/4],['Verso',.5+f/4],['Lateral',.5+f/2+side/4]].map(([n,p])=>{let e=document.createElement('span');e.textContent=n;e.style.left=(p*100)+'%';return e}));draw()}
function updateTexture(){const w=artCanvas.width,h=artCanvas.height;texture.width=w;texture.height=h;const g=texture.getContext('2d',{willReadFrequently:true});g.drawImage(artCanvas,0,0);if($('mat').value==='kraft'&&$('white-ink').checked){const im=g.getImageData(0,0,w,h),d=im.data;for(let i=0;i<d.length;i+=4){const v=Math.min(d[i],d[i+1],d[i+2]);if(v>=247)d[i+3]=0;else if(v>225&&Math.max(d[i],d[i+1],d[i+2])-v<25)d[i+3]=Math.round(255*(247-v)/22)}g.putImageData(im,0,0)}draw()}
function setMode(m){mode=m;$('bag-controls').hidden=m!=='bag';$('cut-controls').hidden=m!=='cut';$('guides').hidden=m!=='bag';$('mode-bag').classList.toggle('active',m==='bag');$('mode-cut').classList.toggle('active',m==='cut');if(m==='cut')showCuts();else draw()}
function svgData(){const cut=$('cutColor').value,fold=$('foldColor').value;if(!cut||!fold||cut===fold)return null;const a=paths.filter(p=>p.color===cut),b=paths.filter(p=>p.color===fold);if(!a.length||!b.length)return null;let width=vp.width,height=vp.height;return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+fmt(width)+' '+fmt(height)+'" width="'+fmt(width*25.4/72)+'mm" height="'+fmt(height*25.4/72)+'mm"><g id="corte" stroke="#000000" fill="none">'+a.map(p=>'<path d="'+p.d+'"/>').join('')+'</g><g id="vinco" stroke="#ed1c24" fill="none">'+b.map(p=>'<path d="'+p.d+'"/>').join('')+'</g></svg>'}
function showCuts(){const v=$('line-preview');v.replaceChildren();if(!vp)return;v.setAttribute('viewBox','0 0 '+vp.width+' '+vp.height);const cut=$('cutColor').value,fold=$('foldColor').value;for(const p of paths){if(p.color!==cut&&p.color!==fold)continue;let e=document.createElementNS('http://www.w3.org/2000/svg','path');e.setAttribute('d',p.d);e.setAttribute('fill','none');e.setAttribute('stroke',p.color===cut?'#1e2a24':'#d72b2b');e.setAttribute('stroke-width','1.25');e.setAttribute('vector-effect','non-scaling-stroke');v.append(e)}const svg=svgData();$('export').disabled=$('open-lab').disabled=$('open-auto').disabled=!svg;$('cutStatus').textContent=svg?'Corte e vinco separados. Confira a faca antes de usar.':paths.length+' traço(s) vetorial(is) encontrado(s). Selecione cores diferentes de corte e vinco. Se elas não existirem, este PDF contém apenas a arte.'}
function project(x,y,z,scale,W,H){const c=Math.cos(yaw),s=Math.sin(yaw),rx=x*c-z*s,rz=x*s+z*c,cp=Math.cos(pitch),sp=Math.sin(pitch);return [W/2+rx*scale,H/2-(y*cp+rz*sp)*scale,rz*cp-y*sp]}
function draw(){if(!vp||mode!=='bag')return;const can=$('bag'),r=can.getBoundingClientRect();if(r.width<=0||r.height<=0)return;let W=r.width,H=r.height,dpr=Math.min(2,devicePixelRatio||1);if(can.width!==Math.round(W*dpr)||can.height!==Math.round(H*dpr)){can.width=Math.round(W*dpr);can.height=Math.round(H*dpr)}ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);const f=+$('ratio').value/100,h=vp.height/vp.width,w=f/2,d=(1-f)/2,paper=$('mat').value==='kraft'?'#b98d5d':'#f1efe6';
 const scale=Math.min(W/(w+d)*.78,H/h*.73);const P=(x,y,z)=>project(x,y,z,scale,W,H);
 if(flat){const iw=Math.min(W*.94,H*.82*vp.width/vp.height),ih=iw*vp.height/vp.width;ctx.fillStyle=paper;ctx.fillRect((W-iw)/2,(H-ih)/2,iw,ih);ctx.drawImage(texture,(W-iw)/2,(H-ih)/2,iw,ih);ctx.strokeStyle='#3b694f';ctx.setLineDash([5,5]);for(const x of [f/2,.5,.5+f/2]){ctx.beginPath();ctx.moveTo((W-iw)/2+iw*x,(H-ih)/2);ctx.lineTo((W-iw)/2+iw*x,(H+ih)/2);ctx.stroke()}ctx.setLineDash([]);return}
 let p=[[-w/2,h/2,d/2],[w/2,h/2,d/2],[w/2,h/2,-d/2],[-w/2,h/2,-d/2]],b=p.map(v=>[v[0],-h/2,v[2]]),faces=[];
 for(let i=0;i<4;i++){let j=(i+1)%4,q=[p[i],p[j],b[j],b[i]].map(v=>P(...v));faces.push({q,z:q.reduce((a,v)=>a+v[2],0)/4,i})}let floor=b.map(v=>P(...v));faces.push({q:floor,z:floor.reduce((a,v)=>a+v[2],0)/4,i:-1});faces.sort((a,b)=>a.z-b.z);
 ctx.save();ctx.translate(W/2,H/2+h*scale*.48);ctx.scale(1,.18);let gr=ctx.createRadialGradient(0,0,0,0,0,W*.32);gr.addColorStop(0,'#564b3d55');gr.addColorStop(1,'#564b3d00');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,W*.32,0,Math.PI*2);ctx.fill();ctx.restore();
 const bounds=[0,f/2,.5,.5+f/2,1];for(const face of faces){const q=face.q;ctx.beginPath();ctx.moveTo(q[0][0],q[0][1]);q.slice(1).forEach(v=>ctx.lineTo(v[0],v[1]));ctx.closePath();const cross=(q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0]),outside=cross>0;ctx.fillStyle=face.i===-1?($('mat').value==='kraft'?'#8c6844':'#c3c3ba'):outside?paper:($('mat').value==='kraft'?'#9e7851':'#d9d8cc');ctx.fill();ctx.strokeStyle='#635c4c35';ctx.lineWidth=.8;ctx.stroke();
 if(face.i>=0&&outside){const i=face.i,x0=Math.round(bounds[i]*texture.width),x1=Math.round(bounds[i+1]*texture.width),tw=x1-x0;if(tw<=0)continue;ctx.save();ctx.clip();ctx.transform((q[1][0]-q[0][0])/tw,(q[1][1]-q[0][1])/tw,(q[3][0]-q[0][0])/texture.height,(q[3][1]-q[0][1])/texture.height,q[0][0],q[0][1]);ctx.drawImage(texture,x0,0,tw,texture.height,0,0,tw,texture.height);ctx.restore()}
 if(face.i===1||face.i===3){ctx.beginPath();ctx.moveTo((q[0][0]+q[1][0])/2,(q[0][1]+q[1][1])/2);ctx.lineTo((q[3][0]+q[2][0])/2,(q[3][1]+q[2][1])/2);ctx.strokeStyle='#6b574329';ctx.stroke()}
 }
}
$('file').onchange=async e=>{const f=e.target.files[0];if(f)try{await loadFile(new Uint8Array(await f.arrayBuffer()),f.name)}catch(err){showError(err)}};
$('demo').onclick=async()=>{try{const r=await fetch('arte-sacola-exemplo.pdf');if(!r.ok)throw Error('Amostra não disponível');await loadFile(new Uint8Array(await r.arrayBuffer()),'Arte de sacola CJS - exemplo.pdf',1)}catch(e){showError(e)}};
$('demo-cut').onclick=async()=>{try{const r=await fetch('faca-teste-generica.pdf');if(!r.ok)throw Error('Amostra não disponível');await loadFile(new Uint8Array(await r.arrayBuffer()),'Faca genérica de teste.pdf',1)}catch(e){showError(e)}};
$('pageSelect').onchange=()=>openPage(+$('pageSelect').value).catch(showError);
$('mode-bag').onclick=()=>setMode('bag');$('mode-cut').onclick=()=>setMode('cut');$('ratio').oninput=updateControls;$('mat').onchange=updateTexture;$('white-ink').onchange=updateTexture;$('cutColor').onchange=$('foldColor').onchange=showCuts;
$('export').onclick=()=>{const svg=svgData();if(!svg)return;const u=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'})),a=document.createElement('a');a.href=u;a.download='faca-pdf.svg';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
$('open-lab').onclick=()=>{const svg=svgData();if(!svg)return;try{sessionStorage.setItem('cjs-pdf-svg',svg);location.href='caixas.html?pdf=1'}catch(e){showError(e)}};
$('open-auto').onclick=()=>{const svg=svgData();if(!svg)return;try{sessionStorage.setItem('cjs-auto-svg',svg);location.href='auto.html?pdf=1'}catch(e){showError(e)}};
$('reset').onclick=()=>{flat=false;yaw=-.34;pitch=-.26;draw()};$('back').onclick=()=>{flat=false;yaw=Math.PI-.34;pitch=-.26;draw()};$('side').onclick=()=>{flat=false;yaw=Math.PI/2;pitch=-.16;draw()};$('flat').onclick=()=>{flat=!flat;draw()};
let pointer=null;const bag=$('bag');bag.onpointerdown=e=>{bag.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY}};bag.onpointermove=e=>{if(!pointer)return;flat=false;yaw+=(e.clientX-pointer.x)*.014;pitch=clamp(pitch+(e.clientY-pointer.y)*.012,-1.3,1.3);pointer={x:e.clientX,y:e.clientY};draw()};bag.onpointerup=bag.onpointercancel=()=>pointer=null;new ResizeObserver(draw).observe(bag);

