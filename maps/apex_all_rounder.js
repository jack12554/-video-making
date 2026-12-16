/**
 * Apex 3D All-Rounder Map - city, airport, transport hub, park, village, mountains.
 * World only (controls, HUD, camera, renderer removed). Needs THREE r128 + THREE.GLTFLoader for houses/cars.
 *
 *   const world = createApexAllRounder(scene, { baseUrl: CDN_BASE });   // CDN_BASE ends with "/"
 *   await world.ready;                       // houses + cars loaded
 *   world.update(dt, elapsed, camera);       // every frame (camera keeps the sky centred)
 *
 * Renderer: outputEncoding = sRGBEncoding, toneMapping = ACESFilmicToneMapping (exposure 1.14),
 * shadowMap PCFSoft. Camera near=1, far=4200.
 * Options: addLights, setAtmosphere, includeHouses, includeCars (all default true), baseUrl.
 */
(function (global) {
'use strict';
function createApexAllRounder(scene, options) {
const opts=Object.assign({addLights:true,setAtmosphere:true,includeHouses:true,includeCars:true,baseUrl:'https://cdn.jsdelivr.net/gh/jack12554/Roblox-video-creator@main/'},options||{});
const root=new THREE.Group();root.name='ApexAllRounder';scene.add(root);
const sc=root,COLL=[];let TP=null,time=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,PI=Math.PI;
const dAng=(a,b)=>{let d=(b-a)%(PI*2);if(d>PI)d-=PI*2;if(d<-PI)d+=PI*2;return d};
const P=80;

/* Zone centers */
const VX=-660,VZ=-60,VR=175,PX=VX-72,PZ=VZ+64,VH=6.0;
const APX=700,APZ=-180;
const HSITES=[{x:-260,z:-480},{x:-500,z:-260},{x:600,z:270}];
const HINFO=[{sx:-4.5,sz:2.5,fy:.05,w:22,d:32},{sx:1,sz:1,fy:.69,w:28,d:17},{sx:-1.5,sz:5.5,fy:-.09,w:37,d:22}];
const TRX=-40,TRZ=590;
const PKX=560,PKZ=480;
const MTX=-80,MTZ=-610;
const origSetHex=THREE.Color.prototype.setHex;
THREE.Color.prototype.setHex=function(h){origSetHex.call(this,h);return this.convertSRGBToLinear()};
if(opts.setAtmosphere){scene.background=new THREE.Color(0x9bc4ec);scene.fog=new THREE.FogExp2(0x9bc4ec,.00014);}
if(opts.addLights){
const hemi=new THREE.HemisphereLight(0xcbe0ff,0x353b42,.68);
const sun=new THREE.DirectionalLight(0xfff3de,1.35);
sun.position.set(420,680,320);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-950,right:950,top:950,bottom:-950,near:50,far:2400});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias=-.0005;sun.shadow.normalBias=.06;
root.add(hemi,sun,sun.target);
}
/* procedural textures */
function noiseTex(base,amp,rep,lines){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  g.fillStyle=base;g.fillRect(0,0,256,256);
  for(let i=0;i<40;i++){g.fillStyle=Math.random()<.5?'rgba(0,0,0,.06)':'rgba(255,255,255,.05)';g.beginPath();g.arc(Math.random()*256,Math.random()*256,15+Math.random()*45,0,PI*2);g.fill()}
  const id=g.getImageData(0,0,256,256),d=id.data;
  for(let i=0;i<d.length;i+=4){const v=(Math.random()-.5)*amp;d[i]+=v;d[i+1]+=v;d[i+2]+=v}
  g.putImageData(id,0,0);
  if(lines){g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=2;g.strokeRect(1,1,254,254);g.beginPath();g.moveTo(128,0);g.lineTo(128,256);g.moveTo(0,128);g.lineTo(256,128);g.stroke()}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;t.encoding=THREE.sRGBEncoding;return t;
}

function facade(wall,kind){
  const mk=()=>{const c=document.createElement('canvas');c.width=c.height=512;const q=c.getContext('2d');q.scale(4,4);return[c,q]},[c,g]=mk(),r=Math.random;
  g.fillStyle=wall;g.fillRect(0,0,128,128);
  if(kind==0)for(let y=0;y<128;y+=4){g.fillStyle='rgba(0,0,0,.22)';g.fillRect(0,y,128,1);for(let x=(y/4%2)*6;x<128;x+=12)g.fillRect(x,y,1,4)}
  else for(let n=0;n<400;n++){g.fillStyle='rgba('+(r()<.5?'0,0,0':'255,255,255')+','+r()*.08+')';g.fillRect(r()*128,r()*128,2,2)}
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const x=i*32+(kind==2?3:5),y=j*32+(kind==2?3:6),w=kind==2?26:22,t=kind==2?26:18,lit=r()<.35,gr=g.createLinearGradient(0,y,0,y+t);
    gr.addColorStop(0,lit?'#f6dca0':'#3a4f66');gr.addColorStop(1,lit?'#e8c37a':'#141b24');
    g.fillStyle=gr;g.fillRect(x,y,w,t);g.fillStyle='rgba(255,255,255,.26)';g.fillRect(x-1,y+t,w+2,2);
  }
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.encoding=THREE.sRGBEncoding;
  return new THREE.MeshStandardMaterial({map:t,roughness:kind==2?.24:.8,metalness:kind==2?.52:.05});
}

function makeSignMat(text,fg,bg,w,h,fontSize){
  const c=document.createElement('canvas');c.width=w||256;c.height=h||128;const g=c.getContext('2d');
  g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.strokeStyle=fg;g.lineWidth=6;g.strokeRect(6,6,c.width-12,c.height-12);
  g.fillStyle=fg;g.font=`700 ${fontSize||34}px system-ui,Arial Narrow,sans-serif`;g.textAlign='center';g.textBaseline='middle';
  g.fillText(text,c.width/2,c.height/2+2);
  const tx=new THREE.CanvasTexture(c);tx.encoding=THREE.sRGBEncoding;tx.anisotropy=4;
  return new THREE.MeshStandardMaterial({map:tx,emissiveMap:tx,emissive:0xffffff,emissiveIntensity:.18,roughness:.6});
}

/* shared mesh builders & chunk merging */
const m4=new THREE.Matrix4(),inst=(g,m,n)=>{const o=new THREE.InstancedMesh(g,m,n);o.frustumCulled=false;sc.add(o);return o};
const add=(g,geo,m,x,y,z,cs)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);if(cs!==0)o.castShadow=true;o.receiveShadow=true;g.add(o);return o};
const CH=new Map();
function reg(o,x,z){
  const i=Math.round(x/P),j=Math.round(z/P),k=i*128+j;
  let c=CH.get(k);if(!c){c={objs:[]};CH.set(k,c)}c.objs.push(o);
}
function regZone(key,o){
  let c=CH.get(key);if(!c){c={objs:[]};CH.set(key,c)}c.objs.push(o);
}
function mergeInto(bk,mesh){
  const g=mesh.geometry,mt=mesh.material,mw=mesh.matrixWorld,nm=new THREE.Matrix3().getNormalMatrix(mw),
        pa=g.attributes.position,na=g.attributes.normal,ua=g.attributes.uv,
        ix=g.index?g.index.array:Array.from({length:pa.count},(_,i)=>i),parts=new Map();
  if(Array.isArray(mt)){
    for(const gr of g.groups){const k=mt[gr.materialIndex];if(!parts.has(k))parts.set(k,[]);const a=parts.get(k);for(let i=gr.start;i<gr.start+gr.count;i++)a.push(ix[i])}
  }else parts.set(mt,Array.from(ix));
  const v=new THREE.Vector3();
  for(const[m,idx]of parts){
    const key=m.uuid+(mesh.castShadow?'c':'n');let b=bk.get(key);
    if(!b){b={m,cast:mesh.castShadow,p:[],n:[],u:[],i:[],v:0};bk.set(key,b)}
    for(let k=0;k<pa.count;k++){
      v.fromBufferAttribute(pa,k).applyMatrix4(mw);b.p.push(v.x,v.y,v.z);
      v.fromBufferAttribute(na,k).applyMatrix3(nm).normalize();b.n.push(v.x,v.y,v.z);
      if(ua)b.u.push(ua.getX(k),ua.getY(k));else b.u.push(0,0);
    }
    for(const i of idx)b.i.push(i+b.v);
    b.v+=pa.count;
  }
}
function bkMeshes(bk,recv,parent){
  for(const b of bk.values()){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(b.u,2));
    g.setIndex(new THREE.BufferAttribute(b.v>65000?new Uint32Array(b.i):new Uint16Array(b.i),1));
    const m=new THREE.Mesh(g,b.m);m.castShadow=b.cast;m.receiveShadow=recv;parent.add(m);
  }
}
function buildChunks(){
  for(const c of CH.values()){
    const grp=new THREE.Group(),bk=new Map();
    for(const o of c.objs){o.updateMatrixWorld(true);o.traverse(m=>{if(m.isMesh)mergeInto(bk,m)})}
    bkMeshes(bk,true,grp);sc.add(grp);
  }
}
function mergeBody(c){
  const bk=new Map(),ms=[];c.sh.updateMatrixWorld(true);c.sh.traverse(m=>{if(m.isMesh)ms.push(m)});
  for(const m of ms)mergeInto(bk,m);for(const m of ms)m.parent.remove(m);bkMeshes(bk,false,c.sh);
}

/* materials */
const mats=[facade('#8a4a3a',0),facade('#6f4b3d',0),facade('#8d9095',1),facade('#a8a79f',1),facade('#b3a68c',1),facade('#2f4a63',2),facade('#23384d',2)];
const roofM=new THREE.MeshStandardMaterial({color:0x555a62,roughness:1});
const dkM=new THREE.MeshStandardMaterial({color:0x3a3f47,roughness:.7});
const acM=new THREE.MeshStandardMaterial({color:0x9a9fa6,roughness:.8});
const redM=new THREE.MeshBasicMaterial({color:0xff2a2a});
const grnM=new THREE.MeshBasicMaterial({color:0x2bff6e});
const ambM=new THREE.MeshBasicMaterial({color:0xffbe3b});
const lampM=new THREE.MeshStandardMaterial({color:0xffe6b0,emissive:0xffd890,emissiveIntensity:.2});
const hwM=new THREE.MeshStandardMaterial({color:0x22303f,metalness:.6,roughness:.15});
const asM=new THREE.MeshStandardMaterial({color:0x2a2d33,roughness:.9,metalness:0,map:noiseTex('#d8d8d8',46,80,0)});
const roadM=new THREE.MeshStandardMaterial({color:0x6b6052,roughness:1,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
const hwyM=new THREE.MeshStandardMaterial({color:0x30343b,roughness:.88,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5});
const cTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');for(let i=0;i<16;i++){g.fillStyle=i%2?'#cfcfcf':'#a9a9a9';g.fillRect(i*4,0,4,64)}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;return t})();
const conM=[0xb5392e,0x2b5fa8,0xd49a2a,0x3f7d4e,0x777d86,0xe7e7e7].map(c=>new THREE.MeshStandardMaterial({color:c,map:cTex,roughness:.6,metalness:.3}));
const SGM=[['NOVA CAFE','#ff4fa3','#2a0a1a'],['PULSE FM','#35e0ff','#04202a'],['BYTE BURGER','#ffd23a','#2a1a04'],['APEX TOWER','#ff6a3a','#1f0d06'],['SKYLINE HOTEL','#9a7bff','#120a2a'],['METRO BANK','#4dff9a','#04200f']].map(([t,fg,bg])=>makeSignMat(t,fg,bg,256,128,34));
const sgG=new THREE.PlaneGeometry(1,1);

/* ===== TERRAIN HEIGHTFIELD ===== */
function sstep(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function boxW(x,z,x0,x1,z0,z1,pad){
  const dx=Math.max(x0-x,0,x-x1),dz=Math.max(z0-z,0,z-z1);
  return 1-sstep(0,pad,Math.hypot(dx,dz));
}
function nzf(x,z){return Math.sin(x*.0065+1.3)*Math.cos(z*.0075)+.55*Math.sin(x*.015+z*.012+2)+.25*Math.sin(x*.032-z*.028)}

const PEAKS=[
  [-170,-860,290,158],[230,-840,280,144],[-630,-720,310,152],[610,-810,270,126],
  [-950,360,300,136],[-580,860,290,124],[1020,-540,260,128],[980,680,280,118],
  [-920,-340,250,112],[400,880,260,96]
];
function rawHills(x,z){
  const L=Math.max(Math.abs(x),Math.abs(z));
  const n=.5+.5*clamp(nzf(x,z)/1.65,-1,1);
  let h=sstep(385,490,L)*(4+6*Math.sin(x*.025)*Math.cos(z*.022))+sstep(410,920,L)*(14+44*n);
  for(const[px,pz,rad,ht]of PEAKS){
    const d=Math.hypot(x-px,z-pz);
    if(d<rad){
      const t=1-d/rad,ridge=1+.18*Math.sin(Math.atan2(z-pz,x-px)*5+d*.03);
      h=Math.max(h,ht*t*t*(2-t)*ridge);
    }
  }
  h+=sstep(1040,1220,L)*55;
  return h;
}
function vilW(x,z){return 1-sstep(VR*.75,VR*1.32,Math.hypot(x-VX,z-VZ))}
function airW(x,z){return boxW(x,z,445,950,-550,165,75)}
function trW(x,z){return boxW(x,z,-330,250,435,750,70)}
function pkW(x,z){return boxW(x,z,415,725,335,645,75)}
function cityW(x,z){return boxW(x,z,-385,385,-385,385,55)}

function baseH(x,z){
  let h=rawHills(x,z);
  const wc=cityW(x,z);if(wc>0)h=lerp(h,0,wc);
  const wa=airW(x,z);if(wa>0)h=lerp(h,.2,wa);
  const wt=trW(x,z);if(wt>0)h=lerp(h,.2,wt);
  const wp=pkW(x,z);if(wp>0){
    const lk=1-sstep(38,54,Math.hypot(x-PKX,z-PKZ));
    h=lerp(h,.4-2.8*lk,wp);
  }
  const wv=vilW(x,z);if(wv>0){
    const pd=1-sstep(9,18,Math.hypot(x-PX,z-PZ));
    h=lerp(h,VH-3.2*pd,wv);
  }
  for(const q of HSITES){
    if(q.h===undefined)q.h=rawHills(q.x,q.z);
    const w=1-sstep(32,60,Math.hypot(x-q.x,z-q.z));
    if(w>0)h=lerp(h,q.h-.35,w);
  }
  return h;
}

const RDP=[];
function addPath(pts,isHwy){
  const res=[];
  for(let i=0;i<pts.length-1;i++){
    const[x0,z0]=pts[i],[x1,z1]=pts[i+1],dist=Math.hypot(x1-x0,z1-z0),st=Math.max(2,Math.ceil(dist/14));
    for(let k=0;k<(i==pts.length-2?st+1:st);k++){
      const t=k/st,x=lerp(x0,x1,t),z=lerp(z0,z1,t);
      res.push([x,z,baseH(x,z)]);
    }
  }
  RDP.push({pts:res,hwy:!!isHwy});
}
addPath([[-360,-40],[-430,-42],[-510,-52],[-575,-60]],false);
addPath([[360,-40],[440,-40],[495,-110],[495,-180]],true);
addPath([[-40,360],[-40,455]],true);
addPath([[40,360],[40,455]],true);
addPath([[360,280],[420,330],[455,395]],true);
addPath([[500,150],[500,250],[500,340]],true);
addPath([[245,510],[340,500],[420,490]],true);
addPath([[-40,-360],[-45,-440],[-115,-495],[-145,-555],[-80,-608]],false);

function nearRoad(x,z){
  let bd=1e9,bl=0;
  for(const rd of RDP){
    const p=rd.pts;
    for(let i=0;i<p.length-1;i++){
      const A=p[i],B=p[i+1],dx=B[0]-A[0],dz=B[1]-A[1],den=dx*dx+dz*dz||1;
      const t=clamp(((x-A[0])*dx+(z-A[1])*dz)/den,0,1),d=Math.hypot(x-A[0]-dx*t,z-A[1]-dz*t);
      if(d<bd){bd=d;bl=A[2]+(B[2]-A[2])*t}
    }
  }
  return[bd,bl];
}
function H(x,z){
  if(Math.abs(x)<370&&Math.abs(z)<370)return 0;
  const b=baseH(x,z),[d,l]=nearRoad(x,z);
  return d>26?b:lerp(l,b,sstep(5.5,26,d));
}

/* Terrain Mesh */
{
  const g=new THREE.PlaneGeometry(2600,2600,220,220);g.rotateX(-PI/2);
  const pa=g.attributes.position,col=new Float32Array(pa.count*3);
  const cGrass=new THREE.Color(0x47773c),cMeadow=new THREE.Color(0x6b8c42),cHill=new THREE.Color(0x7c7457),
        cRock=new THREE.Color(0x6d6a68),cSnow=new THREE.Color(0xeef4fa),cPark=new THREE.Color(0x3f843a),
        cVil=new THREE.Color(0x5d8d3e),cSand=new THREE.Color(0xc9ba92),tc=new THREE.Color();
  for(let i=0;i<pa.count;i++){
    const x=pa.getX(i),z=pa.getZ(i),h=H(x,z),L=Math.max(Math.abs(x),Math.abs(z));
    pa.setY(i,h-.16*(1-sstep(365,395,L)));
    tc.copy(cGrass).lerp(cMeadow,sstep(4,24,h)).lerp(cHill,sstep(22,52,h)).lerp(cRock,sstep(48,82,h)).lerp(cSnow,sstep(86,112,h));
    const wv=vilW(x,z);if(wv>0)tc.lerp(cVil,wv*.85);
    const wp=pkW(x,z);if(wp>0){tc.lerp(cPark,wp*.9);const dLk=Math.hypot(x-PKX,z-PKZ);if(dLk<56&&dLk>36)tc.lerp(cSand,.55)}
    const j=.93+Math.random()*.14;
    col[i*3]=tc.r*j;col[i*3+1]=tc.g*j;col[i*3+2]=tc.b*j;
  }
  g.setAttribute('color',new THREE.BufferAttribute(col,3));g.computeVertexNormals();TP=pa;
  const t=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,map:noiseTex('#dedede',65,140,0)}));
  t.receiveShadow=true;sc.add(t);
}

/* Connecting Roads */
for(const rd of RDP){
  const p=rd.pts,pos=[],idx=[],hw=rd.hwy?7.5:5.0;
  for(let i=0;i<p.length;i++){
    const A=p[Math.max(0,i-1)],B=p[Math.min(p.length-1,i+1)];
    let dx=B[0]-A[0],dz=B[1]-A[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
    for(const s of[-hw,hw]){const x=p[i][0]-dz*s,z=p[i][1]+dx*s;pos.push(x,H(x,z)+.14,z)}
    if(i)idx.push(2*i-2,2*i-1,2*i,2*i-1,2*i+1,2*i);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,rd.hwy?hwyM:roadM);m.receiveShadow=true;sc.add(m);
}

/* ===== 1. EXPANDED CITY ===== */
{
  const as=new THREE.Mesh(new THREE.PlaneGeometry(780,780),asM);as.rotation.x=-PI/2;as.receiveShadow=true;sc.add(as);
  const sw=inst(new THREE.BoxGeometry(64,.3,64),new THREE.MeshStandardMaterial({color:0x7b7f86,roughness:.95,map:noiseTex('#d0d0d0',34,16,1)}),81);sw.receiveShadow=true;
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){m4.makeTranslation(i*P,.15,j*P);sw.setMatrixAt((i+4)*9+j+4,m4)}
  const dz=inst(new THREE.BoxGeometry(.25,.02,4),new THREE.MeshBasicMaterial({color:0xe8e2c0}),1200),
        dx=inst(new THREE.BoxGeometry(4,.02,.25),new THREE.MeshBasicMaterial({color:0xe8e2c0}),1200);
  let nz=0,nx=0;
  for(let k=-5;k<5;k++){
    const c=(k+.5)*P;
    for(let s=-372;s<372;s+=8){
      const m=((s%P)+P)%P;if(Math.abs(m-40)<10)continue;
      if(nz<1200){m4.makeTranslation(c,.04,s);dz.setMatrixAt(nz++,m4)}
      if(nx<1200){m4.makeTranslation(s,.04,c);dx.setMatrixAt(nx++,m4)}
    }
  }
  dz.count=nz;dx.count=nx;
}

const PARKARR=[[2,1],[-2,-2],[-2,2],[3,-2],[-3,3],[3,3]],PARKS=new Set(PARKARR.map(([i,j])=>i*16+j)),PKM={};
function roofProps(x,z,w,h){
  const g=new THREE.Group();g.position.set(x,h+.3,z);
  add(g,new THREE.BoxGeometry(.28,11,.28),dkM,w*.15,5.5,-w*.1);
  add(g,new THREE.SphereGeometry(.42,8,6),redM,w*.15,11.2,-w*.1,0);
  add(g,new THREE.BoxGeometry(3.2,1.6,2.6),acM,-w*.2,.8,w*.12);
  add(g,new THREE.BoxGeometry(2.4,1.3,2.4),acM,w*.2,.65,w*.25);
  reg(g,x,z);
}
function addSign(x,z,w,h,a,b){
  const m=SGM[(Math.random()*SGM.length)|0],sw=w*.74,sh=sw*.5,fx=Math.random()<.5,o=new THREE.Mesh(sgG,m);
  o.position.set(x+(fx?a*(w/2+.08):0),Math.max(sh/2+3,Math.min(h-sh/2-1,8+Math.random()*h*.52)),z+(fx?0:b*(w/2+.08)));
  o.rotation.y=fx?(a>0?PI/2:-PI/2):(b>0?0:PI);o.scale.set(sw,sh,1);reg(o,x,z);
}
function mkPark(i,j){
  if(!PKM.g){
    const m=(c,r)=>new THREE.MeshStandardMaterial({color:c,roughness:r==null?1:r});
    Object.assign(PKM,{
      g:new THREE.MeshStandardMaterial({color:0x4a7c3a,roughness:1,map:noiseTex('#d6d6d6',50,16,0)}),
      p:m(0xb9ad93),s:m(0x9a9a98),
      w:new THREE.MeshStandardMaterial({color:0x3a86b0,roughness:.06,metalness:.2,emissive:0x0a2a3a,emissiveIntensity:.3}),
      t:m(0x4b3626),l:[0x3f7d3a,0x4f8a3f,0x2f6b3a,0x7a9a3a].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1,flatShading:true})),
      f:m(0xd94f8a,.9),cyl:new THREE.CylinderGeometry(1,1,1,14),ico:new THREE.IcosahedronGeometry(1,0)
    });
  }
  const M=PKM,x0=i*P,z0=j*P,g=new THREE.Group();g.position.set(x0,.3,z0);let o;
  add(g,new THREE.PlaneGeometry(60,60).rotateX(-PI/2),M.g,0,.04,0,0);
  add(g,new THREE.PlaneGeometry(60,3.6).rotateX(-PI/2),M.p,0,.07,0,0);
  add(g,new THREE.PlaneGeometry(3.6,60).rotateX(-PI/2),M.p,0,.075,0,0);
  add(g,new THREE.CircleGeometry(9,20).rotateX(-PI/2),M.p,0,.09,0,0);
  o=add(g,M.cyl,M.s,0,.45,0);o.scale.set(5,.9,5);add(g,new THREE.CircleGeometry(4.3,20).rotateX(-PI/2),M.w,0,.93,0,0);
  o=add(g,M.cyl,M.s,0,1.4,0);o.scale.set(.55,2.2,.55);o=add(g,M.cyl,M.s,0,2.6,0);o.scale.set(1.7,.35,1.7);
  for(let k=0;k<10;k++){const a=k/10*PI*2;add(g,new THREE.BoxGeometry(.9,.25,.9),M.f,Math.cos(a)*6.6,.2,Math.sin(a)*6.6,0)}
  for(let n=0,t=0;n<14&&t<160;t++){
    const px=Math.random()*52-26,pz=Math.random()*52-26;if(Math.abs(px)<4.5||Math.abs(pz)<4.5||Math.hypot(px,pz)<12)continue;n++;
    const sc2=.9+Math.random()*.6;
    o=add(g,M.cyl,M.t,px,1.2*sc2,pz);o.scale.set(.26,2.4*sc2,.26);
    o=add(g,M.ico,M.l[(Math.random()*4)|0],px,3.6*sc2,pz);o.scale.set(2*sc2,1.8*sc2,2*sc2);
  }
  reg(g,x0,z0);
}
function mkCentralPlaza(){
  const g=new THREE.Group();g.position.set(0,.3,0);
  const st=new THREE.MeshStandardMaterial({color:0xc8c4ba,roughness:.9,map:noiseTex('#d2cec4',30,10,1)});
  const gld=new THREE.MeshStandardMaterial({color:0xd8a842,metalness:.7,roughness:.25});
  const wt=new THREE.MeshStandardMaterial({color:0x3288b5,roughness:.06,metalness:.25,emissive:0x0a2b3d,emissiveIntensity:.35});
  add(g,new THREE.PlaneGeometry(60,60).rotateX(-PI/2),st,0,.04,0,0);
  add(g,new THREE.CylinderGeometry(11,12,.9,24),st,0,.45,0);
  add(g,new THREE.CircleGeometry(10.2,24).rotateX(-PI/2),wt,0,.92,0,0);
  add(g,new THREE.CylinderGeometry(2.8,3.6,6,8),st,0,3.5,0);
  add(g,new THREE.CylinderGeometry(1.1,2.5,24,8),st,0,18,0);
  add(g,new THREE.ConeGeometry(1.4,6,8),gld,0,33,0);
  add(g,new THREE.SphereGeometry(.7,10,8),lampM,0,36.4,0,0);
  reg(g,0,0);
}

const wallC=[0xe8dcc4,0xd9b99b,0xc9d3c0,0xb8c7d9,0xe0c9c0],
      rfM=[0x8b3a2e,0x4a4f58,0x6b4a35].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.9,flatShading:true})),
      dorM=new THREE.MeshStandardMaterial({color:0x4a2f20,roughness:.8}),
      lawnM=new THREE.MeshStandardMaterial({color:0x3f6e3b,roughness:1});

function house(x,z){
  const w=9+Math.random()*3,d=8+Math.random()*2,g=new THREE.Group(),rot=(Math.random()*4)|0,
        wm=new THREE.MeshStandardMaterial({color:wallC[(Math.random()*5)|0],roughness:.95});
  g.position.set(x,.3,z);g.rotation.y=rot*PI/2;
  add(g,new THREE.PlaneGeometry(24,24).rotateX(-PI/2),lawnM,0,.03,0,0);
  add(g,new THREE.BoxGeometry(w,3.8,d),wm,0,1.9,0);
  const rf=add(g,new THREE.ConeGeometry(.5,2.4,4),rfM[(Math.random()*3)|0],0,5,0);rf.rotation.y=PI/4;rf.scale.set(w*1.5,1,d*1.5);
  add(g,new THREE.BoxGeometry(1,2.1,.1),dorM,-w*.2,1.05,d/2+.03,0);
  COLL.push([x,z,Math.max(w,d)/2]);
  reg(g,x,z);
}

mkCentralPlaza();
for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
  if(i==0&&j==0)continue;
  if(PARKS.has(i*16+j)){mkPark(i,j);continue}
  const d=Math.hypot(i,j);
  for(const a of[-1,1])for(const b of[-1,1]){
    if(Math.random()<.18)continue;
    const x=i*P+a*16,z=j*P+b*16;
    if(d>=3.3&&Math.random()<.42){house(x,z);continue}
    const w=14+Math.random()*10,h=d<2.1?50+Math.random()*65:d<3.1?22+Math.random()*38:10+Math.random()*16;
    const g=new THREE.BoxGeometry(w,h,w),uv=g.attributes.uv;
    for(let u=0;u<uv.count;u++)uv.setXY(u,uv.getX(u)*w/16,uv.getY(u)*h/16);
    const m=mats[d<2.1&&Math.random()<.45?5+((Math.random()*2)|0):(Math.random()*mats.length)|0];
    const o=new THREE.Mesh(g,[m,m,roofM,roofM,m,m]);o.position.set(x,h/2+.3,z);o.castShadow=o.receiveShadow=true;COLL.push([x,z,w/2,w/2,h+1]);
    reg(o,x,z);
    if(d<3.4&&h>=18&&Math.random()<.5)addSign(x,z,w,h,a,b);
    if(h>45)roofProps(x,z,w,h);
  }
}

/* City trees & crosswalks */
{
  const cw=new THREE.MeshBasicMaterial({color:0xe8e2c0}),zA=inst(new THREE.BoxGeometry(.8,.02,2.6),cw,1600),xA=inst(new THREE.BoxGeometry(2.6,.02,.8),cw,1600);
  let n1=0,n2=0;
  for(let a=-5;a<5;a++)for(let b=-5;b<5;b++){
    const cx=(a+.5)*P,cz=(b+.5)*P;
    for(const sg of[-1,1])for(let u=-6;u<=6;u+=2){
      if(n1<1600){m4.makeTranslation(cx+u,.045,cz+sg*10.5);zA.setMatrixAt(n1++,m4)}
      if(n2<1600){m4.makeTranslation(cx+sg*10.5,.045,cz+u);xA.setMatrixAt(n2++,m4)}
    }
  }
  zA.count=n1;xA.count=n2;
}
{
  const trI=inst(new THREE.CylinderGeometry(.2,.28,2.4,5),new THREE.MeshStandardMaterial({color:0x4b3626}),500),
        lfI=inst(new THREE.IcosahedronGeometry(1.7,0),new THREE.MeshStandardMaterial({color:0x2f6b3a,flatShading:true}),500);
  trI.castShadow=lfI.castShadow=true;let n=0;
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)for(let k=0;k<6;k++){
    if(n>=500)break;
    const e=k%4,t=Math.random()*50-25,x=i*P+(e==0?30.5:e==1?-30.5:t),z=j*P+(e==2?30.5:e==3?-30.5:t);
    m4.makeTranslation(x,1.4,z);trI.setMatrixAt(n,m4);m4.makeTranslation(x,3.6,z);lfI.setMatrixAt(n++,m4);
  }
  trI.count=lfI.count=n;
}

/* Ambient moving city cars */
const CSM={};
function carShared(col){
  if(!CSM.gl){Object.assign(CSM,{
    gl:new THREE.MeshStandardMaterial({color:0x0e1319,metalness:.8,roughness:.12}),
    dk:new THREE.MeshStandardMaterial({color:0x14171c,roughness:.7}),
    pms:{}
  })}
  if(!CSM.pms[col])CSM.pms[col]=new THREE.MeshPhysicalMaterial({color:col,metalness:.65,roughness:.35,clearcoat:.9,clearcoatRoughness:.08});
  return Object.assign({pm:CSM.pms[col]},CSM);
}
const DECO_CARS=[{L:4.3,W:1.85,H:.58,cab:.5,R:.33},{L:4.5,W:2,H:.52,cab:.44,R:.35},{L:4.6,W:1.95,H:.92,cab:.68,R:.4}];
function buildDecoCar(c,col){
  const g=new THREE.Group(),sh=new THREE.Group();g.add(sh);
  const SM=carShared(col),r=c.R;
  const bx=(w,h,l,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),m);o.position.set(x,y,z);o.castShadow=true;sh.add(o)};
  bx(c.W,c.H,c.L,SM.pm,0,r+c.H/2,0);
  bx(c.W*.84,c.cab,c.L*.5,SM.gl,0,r+c.H+c.cab/2,-c.L*.06);
  bx(c.W*.88,c.cab*.08,c.L*.46,SM.pm,0,r+c.H+c.cab,-c.L*.06);
  mergeBody({sh});return g;
}
const AI=[];
for(let n=0;n<16;n++){
  const c=DECO_CARS[n%3],o={
    ax:Math.random()<.5?0:1,d:Math.random()<.5?1:-1,
    c:(Math.floor(Math.random()*10)-5+.5)*P,s:Math.random()*680-340,
    sp:8+Math.random()*5,h:0,g:buildDecoCar(c,[0x9aa3ad,0x3a4a6a,0x8a2f2f,0xddd,0x2f4a3a,0xd49a2a][n%6])
  };
  sc.add(o.g);AI.push(o);
}
function aiPos(o){return o.ax?[o.c+4*o.d,o.s]:[o.s,o.c-4*o.d]}
function aiUp(dt){
  for(const o of AI){
    const sp=o.s;o.s+=o.d*o.sp*dt;
    const q1=Math.floor(sp/P-.5),q2=Math.floor(o.s/P-.5);
    if(q1!=q2&&Math.random()<.3){const nc=(Math.max(q1,q2)+.5)*P;o.s=o.c;o.c=nc;o.ax^=1;o.d=Math.random()<.5?1:-1}
    if(Math.abs(o.s)>360)o.d=-o.d;
    const[x,z]=aiPos(o),th=o.ax?(o.d>0?0:PI):(o.d>0?PI/2:-PI/2);
    if(!o.init){o.g.position.set(x,0,z);o.h=th;o.init=1}
    o.g.position.x=lerp(o.g.position.x,x,Math.min(1,dt*3));
    o.g.position.z=lerp(o.g.position.z,z,Math.min(1,dt*3));
    o.h+=dAng(o.h,th)*Math.min(1,dt*4);o.g.rotation.y=o.h;
  }
}

/* ===== 2. INTERNATIONAL AIRPORT & RUNWAY ===== */
let radarDish=null,windSock=null;
function buildAirport(){
  const G=new THREE.Group();G.position.y=.2;
  const conc=new THREE.MeshStandardMaterial({color:0x666b72,roughness:.92,map:noiseTex('#c8c8c8',35,28,0)});
  const rwyM=new THREE.MeshStandardMaterial({color:0x23262c,roughness:.88,map:noiseTex('#d0d0d0',30,20,0)});
  const wht=new THREE.MeshBasicMaterial({color:0xf2f4f8});
  const yel=new THREE.MeshBasicMaterial({color:0xf5c842});
  const termWall=new THREE.MeshStandardMaterial({color:0xdce3ec,roughness:.55,metalness:.15});
  const glassM=new THREE.MeshStandardMaterial({color:0x224466,roughness:.12,metalness:.85,emissive:0x6098c8,emissiveIntensity:.18});
  const hangM=new THREE.MeshStandardMaterial({color:0x99a3b0,map:cTex,roughness:.65,metalness:.3});
  const planeW=new THREE.MeshStandardMaterial({color:0xf2f5f9,roughness:.35,metalness:.2});
  const planeB=new THREE.MeshStandardMaterial({color:0x1b5ec2,roughness:.4,metalness:.25});
  const planeR=new THREE.MeshStandardMaterial({color:0xc9302c,roughness:.4,metalness:.25});

  add(G,new THREE.PlaneGeometry(460,680).rotateX(-PI/2),conc,705,.04,-190,0);
  add(G,new THREE.PlaneGeometry(42,620).rotateX(-PI/2),rwyM,820,.08,-190,0);
  add(G,new THREE.PlaneGeometry(.7,610).rotateX(-PI/2),wht,800.5,.1,-190,0);
  add(G,new THREE.PlaneGeometry(.7,610).rotateX(-PI/2),wht,839.5,.1,-190,0);
  for(let z=-465;z<=85;z+=18)add(G,new THREE.PlaneGeometry(.9,9).rotateX(-PI/2),wht,820,.1,z,0);
  for(const tz of[-488,108])for(let k=-4;k<=4;k++){
    if(k==0)continue;
    add(G,new THREE.PlaneGeometry(2.4,16).rotateX(-PI/2),wht,820+k*3.8,.1,tz,0);
  }
  const mkNum=t=>{const c=document.createElement('canvas');c.width=128;c.height=128;const q=c.getContext('2d');q.fillStyle='#f2f4f8';q.font='700 92px system-ui,sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText(t,64,68);const tx=new THREE.CanvasTexture(c);tx.encoding=THREE.sRGBEncoding;return new THREE.MeshBasicMaterial({map:tx,transparent:true})};
  add(G,new THREE.PlaneGeometry(16,16).rotateX(-PI/2),mkNum('36'),820,.11,88,0);
  add(G,new THREE.PlaneGeometry(16,16).rotateX(-PI/2).rotateY(PI),mkNum('18'),820,.11,-468,0);

  add(G,new THREE.PlaneGeometry(18,560).rotateX(-PI/2),rwyM,720,.07,-190,0);
  add(G,new THREE.PlaneGeometry(.45,550).rotateX(-PI/2),yel,720,.095,-190,0);
  for(const tz of[-455,-265,-85,75]){
    add(G,new THREE.PlaneGeometry(100,16).rotateX(-PI/2),rwyM,770,.075,tz,0);
    add(G,new THREE.PlaneGeometry(92,.45).rotateX(-PI/2),yel,770,.095,tz,0);
  }
  for(let z=-495;z<=115;z+=30){
    const m=z<-470?grnM:z>90?redM:ambM;
    add(G,new THREE.BoxGeometry(.6,.6,.6),m,798,.35,z,0);
    add(G,new THREE.BoxGeometry(.6,.6,.6),m,842,.35,z,0);
  }

  /* Terminal */
  const tx=530,tz=-180;
  add(G,new THREE.BoxGeometry(36,15,175),termWall,tx,7.5,tz);
  add(G,new THREE.BoxGeometry(44,1.8,184),dkM,tx+2,15.6,tz);
  add(G,new THREE.BoxGeometry(36.4,8,168),glassM,tx,8.5,tz,0);
  add(G,new THREE.BoxGeometry(10,.8,70),dkM,tx-23,5.2,tz);
  const apSign=makeSignMat('APEX INTERNATIONAL AIRPORT','#ffb347','#0d1826',512,96,36);
  add(G,new THREE.BoxGeometry(1.2,6,48),[apSign,apSign,dkM,dkM,dkM,dkM],tx-18.5,18.8,tz,0);
  add(G,new THREE.BoxGeometry(1.2,6,48),[apSign,apSign,dkM,dkM,dkM,dkM],tx+18.5,18.8,tz,0);
  for(const jz of[-238,-180,-122]){
    add(G,new THREE.BoxGeometry(28,3.2,3.6),termWall,tx+30,4.8,jz);
    add(G,new THREE.CylinderGeometry(.45,.45,3.4,8),dkM,tx+41,1.7,jz);
  }

  /* ATC Tower + Radar */
  const cx=558,cz=-330;
  add(G,new THREE.CylinderGeometry(4.2,6.4,34,8),termWall,cx,17,cz);
  add(G,new THREE.CylinderGeometry(7.2,5.0,6.5,8),glassM,cx,37,cz);
  add(G,new THREE.CylinderGeometry(8.2,7.6,1.6,8),dkM,cx,41,cz);
  add(G,new THREE.SphereGeometry(.6,8,6),redM,cx,48.5,cz,0);
  add(G,new THREE.CylinderGeometry(.25,.25,7,6),dkM,cx,45,cz);
  radarDish=new THREE.Group();radarDish.position.set(cx,.2+43.5,cz);
  add(radarDish,new THREE.BoxGeometry(7,1.4,.5),wht,0,0,0);
  add(radarDish,new THREE.BoxGeometry(.4,2.2,.4),dkM,0,-1.1,0);
  sc.add(radarDish);

  /* Hangars */
  for(const hz of[-425,-488]){
    const hx=610;
    add(G,new THREE.BoxGeometry(44,14,42),hangM,hx,7,hz);
    const roof=add(G,new THREE.CylinderGeometry(21,21,44,16,1,false,0,PI),hangM,hx,14,hz);
    roof.rotation.z=PI/2;
    add(G,new THREE.BoxGeometry(.8,11,30),dkM,hx+22.1,5.5,hz,0);
  }

  /* Windsock */
  add(G,new THREE.CylinderGeometry(.18,.22,8,8),wht,760,4,-20);
  windSock=new THREE.Group();windSock.position.set(760,8.2,-20);
  const cone=new THREE.Mesh(new THREE.ConeGeometry(.75,4.2,10,1,true).rotateZ(-PI/2),new THREE.MeshStandardMaterial({color:0xff5a1f,roughness:.7,side:THREE.DoubleSide}));
  cone.position.x=2.1;windSock.add(cone);sc.add(windSock);

  /* Airplanes */
  function addPlane(x,z,ry,scP,accent){
    const p=new THREE.Group();p.position.set(x,0,z);p.rotation.y=ry;p.scale.setScalar(scP);
    add(p,new THREE.CylinderGeometry(2.1,2.1,30,14).rotateX(PI/2),planeW,0,4.2,0);
    add(p,new THREE.SphereGeometry(2.1,12,10),planeW,0,4.2,15);
    add(p,new THREE.ConeGeometry(2.1,8,12).rotateX(-PI/2),planeW,0,4.2,-19);
    add(p,new THREE.BoxGeometry(2.6,.9,2.2),glassM,0,5.0,13.6,0);
    const wL=add(p,new THREE.BoxGeometry(15,.45,4.6),planeW,-8.2,3.7,-1);wL.rotation.y=-.26;
    const wR=add(p,new THREE.BoxGeometry(15,.45,4.6),planeW,8.2,3.7,-1);wR.rotation.y=.26;
    for(const s of[-1,1])add(p,new THREE.CylinderGeometry(1.05,1.0,4.2,10).rotateX(PI/2),dkM,s*6.2,2.7,1.2);
    const fin=add(p,new THREE.BoxGeometry(.45,7.2,5.2),accent,0,8.0,-17.2);fin.rotation.x=-.25;
    add(p,new THREE.BoxGeometry(11,.32,2.8),accent,0,4.6,-18.5);
    G.add(p);
  }
  addPlane(618,-238,-PI/2,1.0,planeB);
  addPlane(618,-180,-PI/2,1.05,planeR);
  addPlane(618,-122,-PI/2,1.0,planeB);
  addPlane(635,-24,-PI*.3,0.68,planeR);
  addPlane(820,55,PI,1.08,planeB);

  regZone('airport',G);
}

/* ===== 3. TRANSPORT & LOGISTICS HUB ===== */
function buildTransportHub(){
  const G=new THREE.Group();G.position.y=.2;
  const conc=new THREE.MeshStandardMaterial({color:0x60656d,roughness:.94,map:noiseTex('#c6c6c6',40,26,0)});
  const whM=new THREE.MeshStandardMaterial({color:0xb5bcc4,map:cTex,roughness:.72,metalness:.25});
  const roofWh=new THREE.MeshStandardMaterial({color:0x4b525c,roughness:.85});
  const yelM=new THREE.MeshStandardMaterial({color:0xf0b429,roughness:.5,metalness:.3});
  const busCols=[0xe67e22,0x2574a9,0x27ae60,0xc0392b,0xd4ac0d];
  const glassM=new THREE.MeshStandardMaterial({color:0x1a2e40,roughness:.15,metalness:.8});
  const trkRed=new THREE.MeshStandardMaterial({color:0xb83227,roughness:.45,metalness:.3});
  const trkBlu=new THREE.MeshStandardMaterial({color:0x23599c,roughness:.45,metalness:.3});
  const trlWht=new THREE.MeshStandardMaterial({color:0xe8ecf0,roughness:.65});
  const railM=new THREE.MeshStandardMaterial({color:0x7c828c,metalness:.8,roughness:.35});
  const wdM=new THREE.MeshStandardMaterial({color:0x5a3e28,roughness:.95});

  add(G,new THREE.PlaneGeometry(580,320).rotateX(-PI/2),conc,-40,.04,590,0);

  /* Bus Terminal */
  const bx=-210,bz=520;
  add(G,new THREE.BoxGeometry(74,1.2,38),roofWh,bx,7.2,bz);
  add(G,new THREE.BoxGeometry(52,5.8,14),whM,bx,2.9,bz-10);
  add(G,new THREE.BoxGeometry(46,3.2,14.3),glassM,bx,3.2,bz-10,0);
  for(let px=bx-34;px<=bx+34;px+=17){
    add(G,new THREE.CylinderGeometry(.35,.35,7,8),dkM,px,3.5,bz+16);
    add(G,new THREE.CylinderGeometry(.35,.35,7,8),dkM,px,3.5,bz-16);
  }
  const hubSign=makeSignMat('CENTRAL TRANSPORT HUB','#ffb347','#141b24',512,96,40);
  add(G,new THREE.BoxGeometry(36,4.2,1),[dkM,dkM,dkM,dkM,hubSign,hubSign],bx,9.6,bz-18,0);

  for(let i=0;i<5;i++){
    const b=new THREE.Group();b.position.set(bx-24+i*12,0,bz+8);
    const bm=new THREE.MeshStandardMaterial({color:busCols[i],roughness:.45,metalness:.25});
    add(b,new THREE.BoxGeometry(2.6,2.8,10.5),bm,0,1.9,0);
    add(b,new THREE.BoxGeometry(2.66,1.1,9.2),glassM,0,2.4,.2,0);
    G.add(b);
  }

  /* Container Yard + Gantry Cranes */
  const cGeo=new THREE.BoxGeometry(12,2.9,2.8);
  for(let row=0;row<4;row++){
    const rz=495+row*34;
    for(let col=0;col<5;col++){
      const cx=-52+col*38;
      for(let lane=0;lane<2;lane++){
        const cz=rz+lane*5.5,stacks=1+((row+col+lane)%3);
        for(let st=0;st<stacks;st++)add(G,cGeo,conM[(row*5+col*3+st+lane)%conM.length],cx,1.45+st*2.9,cz);
      }
    }
  }
  for(const gx of[-32,68]){
    add(G,new THREE.BoxGeometry(1.6,18,1.6),yelM,gx-14,9,545);
    add(G,new THREE.BoxGeometry(1.6,18,1.6),yelM,gx+14,9,545);
    add(G,new THREE.BoxGeometry(1.6,18,1.6),yelM,gx-14,9,585);
    add(G,new THREE.BoxGeometry(1.6,18,1.6),yelM,gx+14,9,585);
    add(G,new THREE.BoxGeometry(36,2.2,3.2),yelM,gx,18.2,565);
    add(G,new THREE.BoxGeometry(2.2,2.2,44),yelM,gx-14,17.2,565);
    add(G,new THREE.BoxGeometry(2.2,2.2,44),yelM,gx+14,17.2,565);
    add(G,new THREE.BoxGeometry(4.5,2.4,4.5),dkM,gx+2,16.2,565);
  }

  /* Warehouses & Semi-Trucks */
  for(const wx of[-200,-60,85]){
    const wz=670;
    add(G,new THREE.BoxGeometry(92,11,42),whM,wx,5.5,wz);
    add(G,new THREE.BoxGeometry(95,1.2,45),roofWh,wx,11.4,wz);
    for(let dx=-30;dx<=30;dx+=15)add(G,new THREE.BoxGeometry(5.5,4.8,.3),dkM,wx+dx,2.4,wz-21.1,0);
  }
  const addTruck=(x,z,cabM)=>{
    const t=new THREE.Group();t.position.set(x,0,z);
    add(t,new THREE.BoxGeometry(2.7,3.6,11.5),trlWht,0,2.5,-2);
    add(t,new THREE.BoxGeometry(2.6,3.0,3.2),cabM,0,2.1,5.6);
    add(t,new THREE.BoxGeometry(2.4,1.1,1.2),glassM,0,2.7,6.65,0);
    G.add(t);
  };
  addTruck(-215,634,trkRed);addTruck(-185,634,trkBlu);
  addTruck(-75,634,trkBlu);addTruck(-45,634,trkRed);
  addTruck(70,634,trkRed);addTruck(100,634,trkBlu);

  /* Freight Rail & Train */
  const rz=728;
  add(G,new THREE.BoxGeometry(540,.18,.28),railM,-40,.22,rz-1.1,0);
  add(G,new THREE.BoxGeometry(540,.18,.28),railM,-40,.22,rz+1.1,0);
  for(let rx=-305;rx<=225;rx+=3.2)add(G,new THREE.BoxGeometry(.4,.12,3.4),wdM,rx,.08,rz,0);
  add(G,new THREE.BoxGeometry(16,4.2,3.3),trkRed,-140,2.4,rz);
  add(G,new THREE.BoxGeometry(16.2,.9,3.4),yelM,-140,1.2,rz);
  for(let w=0;w<5;w++){
    const wx=-118+w*18.5;
    add(G,new THREE.BoxGeometry(16,3.4,3.1),conM[w%conM.length],wx,2.2,rz);
    add(G,new THREE.BoxGeometry(16.4,.5,3.2),dkM,wx,.7,rz);
  }

  /* Helipad & Helicopter */
  const hx=195,hz=535;
  add(G,new THREE.CylinderGeometry(14,14.5,.35,24),dkM,hx,.18,hz);
  add(G,new THREE.RingGeometry(10.5,11.6,24).rotateX(-PI/2),yelM,hx,.38,hz,0);
  add(G,new THREE.PlaneGeometry(1.6,10).rotateX(-PI/2),yelM,hx-3,.39,hz,0);
  add(G,new THREE.PlaneGeometry(1.6,10).rotateX(-PI/2),yelM,hx+3,.39,hz,0);
  add(G,new THREE.PlaneGeometry(7,1.6).rotateX(-PI/2),yelM,hx,.39,hz,0);
  const heli=new THREE.Group();heli.position.set(hx,.4,hz);heli.rotation.y=-.5;
  add(heli,new THREE.BoxGeometry(2.6,2.2,5.6),trkBlu,0,1.8,0);
  add(heli,new THREE.BoxGeometry(2.4,1.3,2.2),glassM,0,2.1,2.2,0);
  add(heli,new THREE.BoxGeometry(.65,.7,6.8),trkBlu,0,2.0,-5.4);
  add(heli,new THREE.BoxGeometry(.25,2.2,.9),yelM,0,2.7,-8.6);
  add(heli,new THREE.BoxGeometry(11,.12,.45),dkM,0,3.4,0);
  add(heli,new THREE.BoxGeometry(.45,.12,11),dkM,0,3.4,0);
  G.add(heli);

  regZone('transport',G);
}

/* ===== 4. GRAND EMERALD PARK ===== */
function buildGrandPark(){
  const G=new THREE.Group();
  const pathM=new THREE.MeshStandardMaterial({color:0xc9bda2,roughness:.95,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  const waterM=new THREE.MeshStandardMaterial({color:0x2a7ea8,roughness:.06,metalness:.25,emissive:0x082838,emissiveIntensity:.3});
  const woodM=new THREE.MeshStandardMaterial({color:0x7a5030,roughness:.88});
  const stoneM=new THREE.MeshStandardMaterial({color:0xa8a69e,roughness:.9});
  const whiteM=new THREE.MeshStandardMaterial({color:0xf2f0ea,roughness:.8});
  const roofM2=new THREE.MeshStandardMaterial({color:0x2d6646,roughness:.85});
  const trkM=new THREE.MeshStandardMaterial({color:0x4b3626,roughness:1});
  const lfM=[0x357a38,0x4c9141,0x276332,0x6f9e3c,0xd66894].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1,flatShading:true}));

  add(G,new THREE.CircleGeometry(49,36).rotateX(-PI/2),waterM,PKX,-.45,PKZ,0);
  add(G,new THREE.BoxGeometry(4.5,.4,18),woodM,PKX-46,.3,PKZ,0);
  for(const[bx,bz,ry]of[[PKX-26,PKZ+12,.6],[PKX+14,PKZ-18,-1.1]]){
    const bt=new THREE.Group();bt.position.set(bx,-.35,bz);bt.rotation.y=ry;
    add(bt,new THREE.BoxGeometry(1.8,.6,4.2),whiteM,0,.3,0);G.add(bt);
  }
  add(G,new THREE.RingGeometry(52,58,40).rotateX(-PI/2),pathM,PKX,.48,PKZ,0);
  add(G,new THREE.PlaneGeometry(240,6).rotateX(-PI/2),pathM,PKX,.46,PKZ,0);
  add(G,new THREE.PlaneGeometry(6,240).rotateX(-PI/2),pathM,PKX,.46,PKZ,0);

  const fx=PKX-76,fz=PKZ-72;
  add(G,new THREE.CircleGeometry(14,24).rotateX(-PI/2),pathM,fx,.49,fz,0);
  add(G,new THREE.CylinderGeometry(6.5,7,.9,20),stoneM,fx,.85,fz);
  add(G,new THREE.CircleGeometry(5.8,20).rotateX(-PI/2),waterM,fx,1.34,fz,0);
  add(G,new THREE.CylinderGeometry(.8,1.1,3.2,12),stoneM,fx,2.4,fz);
  add(G,new THREE.CylinderGeometry(2.6,2.2,.45,16),stoneM,fx,4.1,fz);

  const gx=PKX+78,gz=PKZ+72;
  add(G,new THREE.CylinderGeometry(7.2,7.6,.6,8),stoneM,gx,.7,gz);
  for(let k=0;k<8;k++){
    const a=k/8*PI*2;add(G,new THREE.CylinderGeometry(.22,.22,4.2,6),whiteM,gx+Math.cos(a)*6.2,3.1,gz+Math.sin(a)*6.2);
  }
  add(G,new THREE.ConeGeometry(8.4,3.4,8),roofM2,gx,6.9,gz);

  for(let n=0,t=0;n<75&&t<600;t++){
    const px=PKX+(Math.random()*260-130),pz=PKZ+(Math.random()*260-130);
    if(Math.hypot(px-PKX,pz-PKZ)<62||Math.abs(px-PKX)<8||Math.abs(pz-PKZ)<8)continue;
    if(Math.hypot(px-fx,pz-fz)<17||Math.hypot(px-gx,pz-gz)<13)continue;
    n++;const sc2=.9+Math.random()*1.1,y=H(px,pz);
    add(G,new THREE.CylinderGeometry(.25,.35,2.6*sc2,6),trkM,px,y+1.3*sc2,pz);
    const o=add(G,new THREE.IcosahedronGeometry(1,0),lfM[Math.random()<.12?4:(Math.random()*4)|0],px,y+4.1*sc2,pz);
    o.scale.set(2.3*sc2,2.0*sc2,2.3*sc2);
  }
  regZone('park',G);
}

/* ===== 5. EXPANDED OAKWOOD VILLAGE ===== */
let wmHub=null;
function buildVillage(){
  const mk=(c,r)=>new THREE.MeshStandardMaterial({color:c,roughness:r==null?.95:r}),
        vW=[0xf1e8d6,0xe3c9a0,0xc98f62,0xcfd3d6,0xb86b4b].map(c=>mk(c)),
        vR=[0x8b3a2e,0x5a3a2a,0x3f4a58,0xa5552f].map(c=>mk(c,.9)),
        wood=mk(0x6b4a2f,.9),stone=mk(0x8a8a86,1),dark=mk(0x2a2d33,.8),barnM=mk(0x9b2d24),
        white=mk(0xf4f4f0),hay=mk(0xc9a640,1),silo=mk(0xb8bcc0,.7),cowW=mk(0xf2f2ee),cowB=mk(0x1c1c1c),
        red=mk(0xc0392b,.7),
        roadV=roadM.clone(),
        plazaM=new THREE.MeshStandardMaterial({color:0xd8d2c4,roughness:1,map:noiseTex('#c9c4b8',40,7,1),polygonOffset:true,polygonOffsetFactor:-12,polygonOffsetUnits:-12}),
        water=new THREE.MeshStandardMaterial({color:0x2d6f8f,roughness:.08,metalness:.3});
  roadV.polygonOffsetFactor=roadV.polygonOffsetUnits=-8;
  const rowT=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,64,64);g.fillStyle='rgba(0,0,0,.3)';for(let x=0;x<64;x+=8)g.fillRect(x,0,3,64);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(8,8);t.anisotropy=4;t.encoding=THREE.sRGBEncoding;return t})(),
        fld=[0xc9a640,0x5f8f3a,0x7aa644].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1,map:rowT,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));

  const V=new THREE.Group();V.position.y=VH;
  const gable=(w,h,l)=>new THREE.CylinderGeometry(1,1,1,3).rotateX(-PI/2).scale(w/1.732,h/1.5,l).translate(0,h/3,0),
        flat=(w,l,x,z,m,y)=>add(V,new THREE.PlaneGeometry(w,l).rotateX(-PI/2),m,x,y,z,0);

  function cottage(x,z,ry,w,d,wm,rm){
    const g=new THREE.Group();g.position.set(x,VH,z);g.rotation.y=ry;
    add(g,new THREE.BoxGeometry(w,3.3,d),wm,0,1.65,0);
    add(g,Math.random()<.5?gable(w+.9,2.3,d+.9):gable(d+.9,2.3,w+.9).rotateY(PI/2),rm,0,3.3,0);
    add(g,new THREE.BoxGeometry(1,2,.12),wood,-w*.22,1,d/2+.03,0);
    add(g,new THREE.BoxGeometry(.9,2.5,.9),stone,w*.28,4.3,-d*.2);
    COLL.push([x,z,w/2,d/2,6]);
    regZone('village',g);
  }
  for(const sd of[-1,1])for(const u of[-84,-64,-44,-24,24,44,64,84]){
    cottage(VX+u+Math.random()*3-1.5,VZ+sd*(15+Math.random()*1.5),sd<0?0:PI,6.8+Math.random()*2.4,6+Math.random()*2,vW[(Math.random()*5)|0],vR[(Math.random()*4)|0]);
  }
  for(const[u,v,ry]of[[34,-34,PI],[62,-36,PI],[-86,-36,0],[-86,36,PI],[86,-38,0],[86,38,PI]]){
    cottage(VX+u,VZ+v,ry,7.6,6.6,vW[(Math.random()*5)|0],vR[(Math.random()*4)|0]);
  }
  flat(195,7,VX,VZ,roadV,.14);flat(6,100,VX,VZ+36,roadV,.14);flat(60,5,VX+30,VZ+72,roadV,.14);
  flat(32,24,VX,VZ-18,plazaM,.16);flat(4,12,VX,VZ-34,plazaM,.16);

  /* Church */
  {
    const x=VX,z=VZ-52,g=new THREE.Group();g.position.set(x,VH,z);
    add(g,new THREE.BoxGeometry(9.5,6.2,16),vW[0],0,3.1,0);
    add(g,gable(11,4.8,17),vR[2],0,6.2,0);
    add(g,new THREE.BoxGeometry(4.8,14,4.8),vW[0],0,7,9.6);
    add(g,new THREE.ConeGeometry(3.6,7,4).rotateY(PI/4),vR[2],0,17.5,9.6);
    regZone('village',g);
  }
  /* Well & Stalls */
  {
    const x=VX,z=VZ-18;
    add(V,new THREE.CylinderGeometry(1.3,1.3,1,14),stone,x,.5,z);
    add(V,gable(2.8,.9,2.4).rotateY(PI/2),wood,x,3.1,z);
    const cn=[red,mk(0x2a5cc8),mk(0x2fa36b),mk(0xe0b020)];let n=0;
    for(const sx of[-1,1])for(const sz of[-6,6]){
      const px=x+sx*10,pz=z+sz;
      add(V,new THREE.BoxGeometry(3.2,1,1.3),wood,px,.5,pz);
      add(V,new THREE.BoxGeometry(3.8,.12,2.5),cn[n++%4],px,2.45,pz);
    }
  }
  /* Fields, Pond, Barn, Silo, Water Tower, Windmill */
  for(const[u0,v0,u1,v1,m]of[[12,28,48,54,0],[-48,26,-12,52,1],[16,-88,58,-62,2]]){
    flat(u1-u0-.6,v1-v0-.6,VX+(u0+u1)/2,VZ+(v0+v1)/2,fld[m],.12);
  }
  for(let n=0;n<8;n++){
    const g=new THREE.Group();g.position.set(VX-69+Math.random()*32,0,VZ-65+Math.random()*22);g.rotation.y=Math.random()*6.28;
    add(g,new THREE.BoxGeometry(.8,.8,1.7),cowW,0,1.05,0);add(g,new THREE.BoxGeometry(.82,.5,.5),cowB,0,1.15,0);V.add(g);
  }
  add(V,new THREE.CircleGeometry(15.5,32).rotateX(-PI/2),water,PX,-1,PZ,0);
  add(V,new THREE.BoxGeometry(3.2,.3,8),wood,PX+12,.15,PZ);

  {
    const x=VX+56,z=VZ+60,g=new THREE.Group();g.position.set(x,VH,z);
    add(g,new THREE.BoxGeometry(11,5.5,15),barnM,0,2.75,0);add(g,gable(12,4,16),dark,0,5.5,0);
    regZone('village',g);
    add(V,new THREE.CylinderGeometry(2.1,2.1,10,14),silo,VX+71,5,VZ+52);
    add(V,new THREE.SphereGeometry(2.1,12,6,0,PI*2,0,PI/2),silo,VX+71,10,VZ+52);
    const wtx=VX-32,wtz=VZ+72;
    for(const sx of[-2,2])for(const sz of[-2,2])add(V,new THREE.CylinderGeometry(.22,.28,11,6),dark,wtx+sx,5.5,wtz+sz);
    add(V,new THREE.CylinderGeometry(3.6,3.6,4.8,14),silo,wtx,13,wtz);
    add(V,new THREE.ConeGeometry(4.0,2.2,14),vR[2],wtx,16.5,wtz);
    for(let n=0;n<10;n++)add(V,new THREE.CylinderGeometry(.55,.55,1.2,10).rotateZ(PI/2),hay,VX+36+Math.random()*12,.55,VZ+56+Math.random()*12);
  }
  {
    const x=VX+56,z=VZ-46;
    add(V,new THREE.CylinderGeometry(2.1,3.2,12,10),white,x,6,z);
    add(V,new THREE.ConeGeometry(2.8,3.2,10),vR[1],x,13.6,z);
    wmHub=new THREE.Group();wmHub.position.set(x,VH+11.4,z+3.1);
    add(wmHub,new THREE.CylinderGeometry(.35,.35,1,8).rotateX(PI/2),dark,0,0,0);
    for(let k=0;k<4;k++){
      const a=new THREE.Group();a.rotation.z=k*PI/2;
      add(a,new THREE.BoxGeometry(.35,10,.14),wood,0,5,0);
      add(a,new THREE.BoxGeometry(1.6,4.8,.05),white,.95,5.8,.1);
      wmHub.add(a);
    }
    sc.add(wmHub);
  }
  {
    const lf=[0x3f7d3a,0x4f8a3f,0x6a9a3a,0x2f6b3a].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1,flatShading:true})),trk=mk(0x4b3626,1),TG=new THREE.Group();
    for(let n=0,k=0;n<64&&k<900;k++){
      const a=Math.random()*PI*2,r=28+Math.random()*115,x=VX+Math.cos(a)*r,z=VZ+Math.sin(a)*r;
      if(nearRoad(x,z)[0]<10||Math.abs(z-VZ)<14||Math.hypot(x-PX,z-PZ)<20)continue;
      n++;const y=H(x,z),sc2=.85+Math.random()*.95;
      add(TG,new THREE.CylinderGeometry(.2,.3,2.4*sc2,6),trk,x,y+1.2*sc2,z);
      const o=add(TG,new THREE.IcosahedronGeometry(1,0),lf[(Math.random()*4)|0],x,y+3.6*sc2,z);o.scale.set(2*sc2,1.8*sc2,2*sc2);
    }
    regZone('village',TG);
  }
  regZone('village',V);
}

/* ===== 6. MOUNTAIN LOOKOUT & ALPINE FORESTS ===== */
function buildMountainLookout(){
  const G=new THREE.Group(),lx=MTX,lz=MTZ,ly=H(lx,lz);
  const wd=new THREE.MeshStandardMaterial({color:0x6b472b,roughness:.9});
  const st=new THREE.MeshStandardMaterial({color:0x8a8c90,roughness:.95});
  const rf=new THREE.MeshStandardMaterial({color:0x3f4e5c,roughness:.85});
  add(G,new THREE.CylinderGeometry(13,15,2.5,12),st,lx,ly-1.1,lz);
  for(let k=0;k<6;k++){const a=k/6*PI*2;add(G,new THREE.CylinderGeometry(.24,.24,4.5,6),wd,lx+Math.cos(a)*6.2,ly+2.3,lz+Math.sin(a)*6.2)}
  add(G,new THREE.ConeGeometry(8,3.2,6),rf,lx,ly+6.1,lz);
  const rx=lx-22,rz=lz-16,ry=H(rx,rz);
  add(G,new THREE.BoxGeometry(6,4,6),st,rx,ry+2,rz);
  add(G,new THREE.CylinderGeometry(.35,.8,26,8),dkM,rx,ry+15,rz);
  add(G,new THREE.SphereGeometry(.6,8,6),redM,rx,ry+28.4,rz,0);
  regZone('mountains',G);

  const pT=inst(new THREE.CylinderGeometry(.28,.38,2.5,5),new THREE.MeshStandardMaterial({color:0x4b3626,roughness:1}),600),
        pL=inst(new THREE.ConeGeometry(2.5,8,7),new THREE.MeshStandardMaterial({color:0x214f2d,roughness:1,flatShading:true}),600),
        bo=inst(new THREE.DodecahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:0x77736c,roughness:1,flatShading:true}),220);
  const q=new THREE.Quaternion(),p3=new THREE.Vector3(),sv=new THREE.Vector3(),eu=new THREE.Euler();
  let n=0,nb=0;
  for(let k=0;k<5000&&(n<600||nb<220);k++){
    const x=(Math.random()*2-1)*1080,z=(Math.random()*2-1)*1080;
    if(cityW(x,z)>.05||airW(x,z)>.05||trW(x,z)>.05||pkW(x,z)>.05||vilW(x,z)>.05||HSITES.some(q=>Math.hypot(x-q.x,z-q.z)<46))continue;
    if(nearRoad(x,z)[0]<12||Math.hypot(x-lx,z-lz)<24)continue;
    const h=H(x,z);
    if(k%3&&n<600&&h<78){
      const s=.85+Math.random()*1.1;q.identity();
      m4.compose(p3.set(x,h+1.25*s,z),q,sv.set(s,s,s));pT.setMatrixAt(n,m4);
      m4.compose(p3.set(x,h+5.4*s,z),q,sv);pL.setMatrixAt(n++,m4);
    }else if(nb<220){
      const s=.9+Math.random()*2.0;q.setFromEuler(eu.set(Math.random()*3,Math.random()*3,Math.random()*3));
      m4.compose(p3.set(x,h+.35*s,z),q,sv.set(s*1.3,s*.85,s));bo.setMatrixAt(nb++,m4);
    }
  }
  pT.count=pL.count=n;bo.count=nb;pT.castShadow=pL.castShadow=bo.castShadow=true;
}

buildAirport();
buildTransportHub();
buildGrandPark();
buildVillage();
buildMountainLookout();
buildChunks();

/* Sky Dome */
const skyU={uTop:{value:new THREE.Color(0x3a7bd5)},uHor:{value:new THREE.Color(0xa8cef0)},uSun:{value:new THREE.Vector3(.45,.75,.35).normalize()},uSunC:{value:new THREE.Color(0xfff4e0)},uT:{value:0}};
const skyM=new THREE.ShaderMaterial({uniforms:skyU,side:THREE.BackSide,depthWrite:false,fog:false,
vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 vD;uniform vec3 uTop,uHor,uSun,uSunC;uniform float uT;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
void main(){vec3 d=normalize(vD);float y=d.y;vec3 s=normalize(uSun);
vec3 col=mix(uHor,uTop,pow(clamp(y,0.,1.),.5));col=mix(col,uHor*.65,smoothstep(0.,-.2,y));
float sd=max(dot(d,s),0.);col+=uSunC*(pow(sd,6.)*.16+pow(sd,180.)*.6);
if(y>0.){vec2 uv=d.xz/(y+.2)*1.5+vec2(uT*.006,uT*.002);float c=smoothstep(.54,.86,fbm(uv))*smoothstep(0.,.2,y);col=mix(col,vec3(1.),c*.78);}
gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(3200,32,16),skyM);sky.frustumCulled=false;sky.renderOrder=1000;sc.add(sky);


THREE.Color.prototype.setHex=origSetHex;
function terrY(x,z){const pa=TP,N=221,S=2600/220;
  const fx=clamp((x+1300)/S,0,219.999),fz=clamp((z+1300)/S,0,219.999),ix=fx|0,iz=fz|0,u=fx-ix,v=fz-iz;
  const a=pa.getY(ix+N*iz),b=pa.getY(ix+N*(iz+1)),c=pa.getY(ix+1+N*(iz+1)),d=pa.getY(ix+1+N*iz);
  return u+v<=1?a+(d-a)*u+(b-a)*v:c+(d-c)*(1-v)+(b-c)*(1-u)}
function gh(x,z){
  if(Math.abs(x)<370&&Math.abs(z)<370){
    const ci=Math.round(x/P),cj=Math.round(z/P);
    return(Math.abs(ci)<=4&&Math.abs(cj)<=4&&Math.abs(x-ci*P)<32&&Math.abs(z-cj*P)<32)?.3:.02}
  const y=TP?terrY(x,z):H(x,z);
  return y+.14*(1-sstep(4.5,7.5,nearRoad(x,z)[0]))}

const jobs=[],loader=THREE.GLTFLoader?new THREE.GLTFLoader():null;
const load=(path,done)=>{if(!loader){console.warn('THREE.GLTFLoader missing, skipped '+path);return}
  jobs.push(new Promise((ok,no)=>loader.load(opts.baseUrl+path,g=>{done(g);ok()},undefined,no)))};
if(opts.includeHouses)HSITES.forEach((q,i)=>load('buildings/apex_house_'+(i+1)+'.glb',gltf=>{
  const g=new THREE.Group();g.add(gltf.scene);g.position.set(q.x,q.h,q.z);
  gltf.scene.traverse(o=>{if(!o.isMesh)return;o.castShadow=o.receiveShadow=i>0;
    const low=m=>new THREE.MeshLambertMaterial({color:m.color||0xffffff,map:m.map||null,emissive:m.emissive||0,emissiveIntensity:m.emissiveIntensity||0,transparent:!!m.transparent,opacity:m.opacity,side:THREE.DoubleSide});
    if(i===0)o.material=Array.isArray(o.material)?o.material.map(low):low(o.material);
    else(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.side=THREE.DoubleSide);});
  root.add(g);g.updateMatrixWorld(true);
  const bb=new THREE.Box3().setFromObject(g);
  g.position.y+=clamp(terrY(q.x,q.z)+.03-(i===0?q.h:bb.min.y),-.6,.9);
}));
if(opts.includeCars)[['cyberpunk_car',-4,23],['supra_mk5',2,15.5],['apex_sport_gt',-2,18.5]].forEach(([n,dx,dz],i)=>
  load('vehicles/'+n+'.glb',gltf=>{const x=HSITES[i].x+dx,z=HSITES[i].z+dz;
    gltf.scene.traverse(o=>{if(o.isMesh)o.castShadow=true});gltf.scene.position.set(x,gh(x,z),z);root.add(gltf.scene)}));

const at=(x,z)=>({x,y:gh(x,z),z});
const landmarks={downtown:at(0,0),airport:at(APX,APZ),transportHub:at(TRX,TRZ),grandPark:at(PKX,PKZ),village:at(VX,VZ),mountainLookout:at(MTX,MTZ),
  house1:at(HSITES[0].x,HSITES[0].z),house2:at(HSITES[1].x,HSITES[1].z),house3:at(HSITES[2].x,HSITES[2].z)};
const cameraPresets={overview:{position:[650,700,850],target:[0,8,0]},downtown:{position:[150,110,190],target:[0,15,0]},
  airport:{position:[APX-220,160,APZ+260],target:[APX,8,APZ]},village:{position:[VX+150,100,VZ+190],target:[VX,10,VZ]}};
function update(dt,elapsed,camera){
  time=elapsed!==undefined?elapsed:time+dt;
  aiUp(dt);
  if(wmHub)wmHub.rotation.z-=dt*.65;
  if(radarDish)radarDish.rotation.y+=dt*1.1;
  if(windSock)windSock.rotation.y=Math.sin(time*.9)*.22;
  skyU.uT.value=time;
  if(camera)sky.position.copy(camera.position);
}
return{root,update,getTerrainHeight:gh,landmarks,cameraPresets,groundY:.02,ready:Promise.all(jobs)};
}
global.createApexAllRounder=createApexAllRounder;
})(window);
