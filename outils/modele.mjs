// Modèle externe -> maillage léger, squelette et contour. Usage : node modele.mjs <dossier des .glb> <dossier de sortie> <id...>
// Repère du jeu : avant = +x, haut = +y, droite = +z. Lancer matiere.mjs avant (textures dans c/).
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {weld,simplify,unwrap} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import * as watlas from 'watlas';import sharp from 'sharp';import fs from 'fs';import CORPS from './corps.mjs';
await MeshoptSimplifier.ready;await watlas.Initialize();const [,,src,dst,...ids]=process.argv,io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
// HANGAR=<triangles> : seulement « -h », la version du hangar, sans contour ; ses textures viennent de peinture.mjs (HANGAR=1)
// Deux versions : détaillée (cartes, gros plans) et « -b » pour le combat vu de haut
for(const id of ids)for(const [suffixe,NA,NB,NC,Q] of process.env.HANGAR?[['-h',+process.env.HANGAR,1400,600,0]]:[['',12000,3500,1200,1024],['-b',5000,1400,600,512]]){const M=CORPS[id],X=M.x||{},bin=fs.readFileSync(`${src}/${id}.glb`);
const load=async(n,only)=>{const d=await io.readBinary(new Uint8Array(bin)),p=d.getRoot().listMeshes()[0].listPrimitives()[0];for(const a of ['TANGENT','TEXCOORD_0',...(only?['NORMAL']:[])])p.setAttribute(a,null);await d.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:n/(p.getIndices().getCount()/3),error:.05}));if(!only)await d.transform(unwrap({watlas,overwrite:true}));const g=k=>p.getAttribute(k)?.getArray(),turn=A=>{if(!A)return null;const o=new Float32Array(A.length);for(let i=0;i<A.length;i+=3){o[i]=A[i+2];o[i+1]=A[i+1];o[i+2]=-A[i]}return o};return{P:turn(g('POSITION')),N:turn(g('NORMAL')),U:g('TEXCOORD_0'),I:Uint32Array.from(p.getIndices().getArray())}};
const A=await load(NA),B=await load(NB,1),C=await load(NC,1);
const edge=y=>{const b=M.bord;if(y>=b[0][0])return b[0][1];for(let i=1;i<b.length;i++)if(y>=b[i][0]){const t=(y-b[i][0])/(b[i-1][0]-b[i][0]);return b[i][1]+(b[i-1][1]-b[i][1])*t}return 9};
// Ailes tombantes : tout ce qui est plus en arrière que cette ligne [y, x] suit le corps
const seuil=y=>{const b=M.ailes;if(y>=b[0][0])return b[0][1];for(let i=1;i<b.length;i++)if(y>=b[i][0]){const t=(y-b[i][0])/(b[i-1][0]-b[i][0]);return b[i][1]+(b[i-1][1]-b[i][1])*t}return b[b.length-1][1]};
// Deux os par sommet, avec un fondu court à chaque articulation
const mix=(y,c,h)=>Math.max(0,Math.min(1,(c+h-y)/(2*h)));
const bone=(x,y,z)=>{const s=z>0?0:1,a=Math.abs(z),t=M.tete;
 if(t&&y>t[0]&&y<t[2]&&a<t[1]&&x>t[3]&&!(M.hautG&&z>0&&a>.105))return[1,1,0];
 if(M.ailes&&x<seuil(y))return[0,0,0];
 const top=s&&M.hautG||M.haut,back=y>M.co[0]+.03&&x<M.dos[0]&&a<M.dos[1];
 if(M.basque&&y<-.02&&y>M.basque[2]&&x<-.008&&a>.1)return[0,0,1];
 if(a>edge(y)&&y<top&&!back)return[2+s*2,3+s*2,mix(y,M.co[0],.018)];
 if(M.basque&&y<M.ha[0]+.02&&y>M.basque[2]&&(x<M.basque[0]||a>M.basque[1]))return[0,0,1]; // longues basques : elles suivent le bassin, pas les jambes
 if(y<M.ha[0]+.02&&a>.01&&!(a<M.pan[0]&&y>M.pan[1])){const L=6+s*3;if(y>M.ge[0]+.03)return[0,L,mix(y,M.ha[0]-.01,.03)];if(y>M.ch[0]+.03)return[L,L+1,mix(y,M.ge[0],.02)];return[L+1,L+2,mix(y,M.ch[0],.018)]}
 return[0,0,0]};
const rig=m=>{const n=m.P.length/3,o=new Uint8Array(n*2),w=new Uint8Array(n);for(let i=0;i<n;i++){const [p,q,k]=bone(m.P[i*3],m.P[i*3+1],m.P[i*3+2]);o[i*2]=p;o[i*2+1]=q;w[i]=Math.round(k*255)}return{o,w}};
const norm=m=>{const N=new Float32Array(m.P.length),P=m.P;for(let i=0;i<m.I.length;i+=3){const [a,b,c]=[0,1,2].map(j=>m.I[i+j]*3),u=[0,1,2].map(k=>P[b+k]-P[a+k]),v=[0,1,2].map(k=>P[c+k]-P[a+k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const q of [a,b,c])for(let k=0;k<3;k++)N[q+k]+=n[k]}for(let i=0;i<N.length;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;for(let k=0;k<3;k++)N[i+k]/=l}return N};
// Faces parasites : jamais de pont entre un bras et une jambe, ni entre un avant-bras et le corps
const patch=[],clean=(m,k)=>{const g=i=>{const b=k.w[i]>127?k.o[i*2+1]:k.o[i*2];return b>5?3:b>3?2:b>1?1:0},I=[];for(let i=0;i<m.I.length;i+=3){const t=[m.I[i],m.I[i+1],m.I[i+2]],q=t.map(g),arm=q.some(x=>x===1||x===2);if(arm&&new Set(q).size>1&&(q.includes(3)||Math.min(...t.map(v=>m.P[v*3+1]))<M.co[0]+.02)){if(m===A)for(const side of new Set(q))patch.push([t,q,side]);continue}I.push(...t)}m.I=Uint32Array.from(I)};
const nb=norm(B),ra=rig(A),rb=rig(B),rc=rig(C),T=suffixe?.0032:.002;
for(const [m,k] of [[A,ra],[B,rb],[C,rc]])clean(m,k);
// Là où une main touchait une jambe, la face est gardée des deux côtés : pas de trou une fois les membres séparés
for(const [t,q,side] of patch){const ref=t[q.indexOf(side)],I=[...A.I];for(const v of t){I.push(A.P.length/3);A.P=Float32Array.from([...A.P,...A.P.slice(v*3,v*3+3)]);A.N=Float32Array.from([...A.N,...A.N.slice(v*3,v*3+3)]);A.U=Float32Array.from([...A.U,...A.U.slice(v*2,v*2+2)]);ra.o=Uint8Array.from([...ra.o,ra.o[ref*2],ra.o[ref*2+1]]);ra.w=Uint8Array.from([...ra.w,ra.w[ref]])}A.I=Uint32Array.from(I)}
const na=A.P.length/3,nbv=B.P.length/3,n=na+nbv,pos=[...A.P],nor=[...A.N,...nb],uv=[...A.U,...new Array(nbv*2).fill(0)],idx=[...A.I];for(let i=0;i<B.P.length;i++)pos.push(B.P[i]+nb[i]*T);if(suffixe==='-h')idx.length=A.I.length;else for(let i=0;i<B.I.length;i+=3)idx.push(B.I[i]+na,B.I[i+2]+na,B.I[i+1]+na);
if(n>65535)throw Error('trop de sommets');
const q16=a=>Int16Array.from(a,v=>Math.round(Math.max(-1,Math.min(1,v))*32767)),xyz=(a,k,s)=>[X[k]||0,a[0],a[1]*s];
const J=[[0,(M.ha[0]+.05),0],[0,M.tete?M.tete[0]:.3,0]];for(const s of [1,-1])J.push(xyz(M.ep,'ep',s),xyz(M.co,'co',s));for(const s of [1,-1])J.push(xyz(M.ha,'ha',s),xyz(M.ge,'ge',s),xyz(M.ch,'ch',s));
const parts=[new Uint32Array([n,na,idx.length,C.P.length/3,C.I.length,M.canon?1:0]),new Float32Array([...J.flat(),...(M.canon||xyz(M.ma,'ma',1))]),q16(pos),q16(uv),q16(C.P),Uint16Array.from(idx),Uint16Array.from(C.I),Int8Array.from(nor,v=>Math.round(Math.max(-1,Math.min(1,v))*127)),Uint8Array.from([...ra.o,...rb.o]),Uint8Array.from([...ra.w,...rb.w]),rc.o,rc.w];
fs.writeFileSync(`${dst}/${id}${suffixe}.bin`,Buffer.concat(parts.map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength))));if(!Q){console.log(id+suffixe,A.I.length/3,'triangles',n,'sommets',fs.statSync(`${dst}/${id}${suffixe}.bin`).size>>10,'Ko');continue}
// Texture refaite pour le maillage léger : chaque point prend la couleur du sommet détaillé le plus proche, de même orientation
const hd=(await io.readBinary(new Uint8Array(bin))).getRoot().listMeshes()[0].listPrimitives()[0],HP=hd.getAttribute('POSITION').getArray(),HN=hd.getAttribute('NORMAL').getArray(),HU=hd.getAttribute('TEXCOORD_0').getArray(),ct=await sharp(`c/${id}.webp`).removeAlpha().raw().toBuffer(),G=.008,D=140,cell=new Map();
for(let i=0;i<HP.length/3;i++){const k=((HP[i*3+2]/G+D|0)*D*2+(HP[i*3+1]/G+D|0))*D*2+(-HP[i*3]/G+D|0);let c=cell.get(k);if(!c)cell.set(k,c=[]);c.push(i)}
const tx=Buffer.alloc(Q*Q*3),set=new Uint8Array(Q*Q),U=A.U,nm=Buffer.alloc(Q*Q*3,128);for(let q=2;q<nm.length;q+=3)nm[q]=255;const cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
for(let i=0;i<A.I.length;i+=3){const t=[A.I[i],A.I[i+1],A.I[i+2]],[ax,ay,bx,by,cx,cy]=t.flatMap(v=>[U[v*2]*Q-.5,U[v*2+1]*Q-.5]),ar=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(Math.abs(ar)<1e-9)continue;const V3=v=>[A.P[v*3],A.P[v*3+1],A.P[v*3+2]],[p0,p1,p2]=t.map(V3),e1=p1.map((v,k)=>v-p0[k]),e2=p2.map((v,k)=>v-p0[k]),du=[bx-ax,cx-ax],dv=[by-ay,cy-ay];
for(let y=Math.max(0,Math.floor(Math.min(ay,by,cy)));y<=Math.min(Q-1,Math.max(ay,by,cy)+1);y++)for(let x=Math.max(0,Math.floor(Math.min(ax,bx,cx)));x<=Math.min(Q-1,Math.max(ax,bx,cx)+1);x++){const u=((bx-x)*(cy-y)-(cx-x)*(by-y))/ar,v=((cx-x)*(ay-y)-(ax-x)*(cy-y))/ar,w=1-u-v;if(u<-.02||v<-.02||w<-.02)continue;const at=B=>[0,1,2].map(k=>B[t[0]*3+k]*u+B[t[1]*3+k]*v+B[t[2]*3+k]*w),p=at(A.P),n=at(A.N),a=p[0]/G+D|0,b=p[1]/G+D|0,c=p[2]/G+D|0;let m=9,j=-1;
for(let R=1;R<4&&j<0;R++)for(let e=-R;e<=R;e++)for(let f=-R;f<=R;f++)for(let g=-R;g<=R;g++)for(const h of cell.get(((a+e)*D*2+b+f)*D*2+c+g)||[]){const d=(HP[h*3+2]-p[0])**2+(HP[h*3+1]-p[1])**2+(-HP[h*3]-p[2])**2+(HN[h*3+2]*n[0]+HN[h*3+1]*n[1]-HN[h*3]*n[2]<.1?1e-4:0);if(d<m){m=d;j=h}}
if(j<0)continue;const q=y*Q+x,s=(Math.min(1023,HU[j*2+1]*1024|0)*1024+Math.min(1023,HU[j*2]*1024|0))*3;ct.copy(tx,q*3,s,s+3);set[q]=1;
// Relief : normale du modèle détaillé, dans le repère de three.js (getTangentFrame)
const ln=Math.hypot(...n)||1,nn=n.map(v=>v/ln),qa=cr(e2,nn),qb=cr(nn,e1),T3=qa.map((v,k)=>v*du[0]+qb[k]*du[1]),B3=qa.map((v,k)=>v*dv[0]+qb[k]*dv[1]),sc=1/Math.sqrt(Math.max(dt(T3,T3),dt(B3,B3))||1),tt=T3.map(v=>v*sc),bb=B3.map(v=>v*sc),hn=[HN[j*3+2],HN[j*3+1],-HN[j*3]],de=dt(tt,cr(bb,nn));if(Math.abs(de)>.05){const r=[dt(hn,cr(bb,nn))/de,dt(tt,cr(hn,nn))/de,dt(tt,cr(bb,hn))/de];r[2]=Math.max(.15,r[2]);const l=Math.hypot(...r);r.forEach((v,k)=>{nm[q*3+k]=Math.round((v/l*.5+.5)*255)})}}}
// Nettoyage : un point isolé prend la couleur de ses voisins ; puis débord autour des îlots
{const o=Buffer.from(tx);for(let y=1;y<Q-1;y++)for(let x=1;x<Q-1;x++){const q=y*Q+x;if(!set[q])continue;const L=[];for(const d of [-Q-1,-Q,-Q+1,-1,0,1,Q-1,Q,Q+1])if(set[q+d])L.push(q+d);let b=1e9,k=q;for(const i of L){let s=0;for(const j of L)s+=Math.abs(o[i*3]-o[j*3])+Math.abs(o[i*3+1]-o[j*3+1])+Math.abs(o[i*3+2]-o[j*3+2]);if(s<b){b=s;k=i}}o.copy(tx,q*3,k*3,k*3+3)}}
for(let n=0;n<6;n++){const add=[];for(let q=0;q<Q*Q;q++)if(!set[q]){const j=[q-1,q+1,q-Q,q+Q].find(i=>i>=0&&i<Q*Q&&set[i]);if(j!==undefined)add.push([q,j])}for(const [q,j] of add){tx.copy(tx,q*3,j*3,j*3+3);nm.copy(nm,q*3,j*3,j*3+3);set[q]=1}}
await sharp(nm,{raw:{width:Q,height:Q,channels:3}}).webp({quality:88,smartSubsample:true}).toFile(`${dst}/${id}${suffixe}-n.webp`);
await sharp(tx,{raw:{width:Q,height:Q,channels:3}}).webp({quality:84}).toFile(`${dst}/${id}${suffixe}.webp`);
console.log(id+suffixe,A.I.length/3,'+',B.I.length/3,'+',C.I.length/3,'triangles',fs.statSync(`${dst}/${id}${suffixe}.bin`).size>>10,'Ko +',fs.statSync(`${dst}/${id}${suffixe}.webp`).size>>10,'Ko')}
