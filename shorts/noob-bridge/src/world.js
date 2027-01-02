import * as THREE from 'three';
import {rng,lerp,clamp} from './util.js';
import {box,M,mat,torsoGeo,limbGeo,headGeo,faceGeo,faces} from './rig.js';
export const LAVA=-12,GAP=26;
export function buildWorld(scene,level=1){
  const L2=level===2,L3=level===3,fin=L3?new THREE.Group():scene;if(L3)scene.add(fin);
  const PX=L2?3.6:0; // PX: trophy sits beside the sign on level 2
  const W={};if(L3)W.fin=fin;const R=rng(7);const o=new THREE.Object3D();
  // ---------- sky
  W.sky=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{hole:{value:L2?1:0},night:{value:0},dawn:{value:0},t:{value:0}},
   vertexShader:`varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 d;uniform float night,dawn,t,hole;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
   void main(){vec3 n=normalize(d);float y=clamp(n.y*1.5+.12,0.,1.);
   vec3 day=mix(vec3(.72,.92,1.),vec3(.10,.46,.96),pow(y,.7));
   vec3 ni=mix(vec3(.30,.17,.42),vec3(.03,.04,.16),pow(y,.6));
   vec3 dw=mix(vec3(1.,.72,.42),vec3(.27,.45,.90),pow(y,.6));
   vec3 c=mix(mix(day,ni,night),dw,dawn);
   if(hole>.5){vec3 dd=mix(vec3(1.,.74,.90),vec3(.38,.30,.95),pow(y,.6));vec3 du=mix(vec3(1.,.66,.45),vec3(.42,.25,.72),pow(y,.6));c=mix(dd,du,dawn);
     float b=smoothstep(.0,-.75,n.y);c=mix(c,vec3(.07,.03,.20),b);vec3 q=floor(n*70.);c+=step(.992,h(q))*b*(.6+.4*sin(t*4.+h(q+1.)*40.));}
   vec3 g=floor(n*90.);float s=step(.9965,h(g));c+=s*night*(1.-dawn)*(.5+.5*sin(t*3.+h(g+1.)*40.))*smoothstep(.0,.3,n.y);
   gl_FragColor=vec4(c,1.);}`});
  const sky=new THREE.Mesh(new THREE.SphereGeometry(300,32,24),W.sky);sky.renderOrder=-10;scene.add(sky);W.skyMesh=sky;
  // ---------- lava: blocky animated cells
  W.lava=new THREE.ShaderMaterial({uniforms:{water:{value:L3?1:0},t:{value:0},hor:{value:new THREE.Color()},night:{value:0}},
   vertexShader:`varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
   fragmentShader:`varying vec3 w;uniform float t,night,water;uniform vec3 hor;
   vec2 h(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}
   float vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=h(i+g);q=.5+.4*sin(t*.9+6.28*q);float d=length(g+q-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
   void main(){vec2 p=floor(w.xz*3.)/3.;p+=vec2(t*.5,t*.25);float e=vor(p*.22);float e2=vor(p*.55+9.);
   vec3 c=mix(vec3(1.,.86,.28),vec3(1.,.40,.04),smoothstep(.0,.16,e));c=mix(c,vec3(.86,.16,.03),smoothstep(.15,.62,e));c+=vec3(.25,.16,.02)*(1.-smoothstep(0.,.12,e2))*.7;
   if(water>.5){c=mix(vec3(.80,.99,1.),vec3(.16,.80,.90),smoothstep(.0,.10,e));c=mix(c,vec3(.04,.56,.84),smoothstep(.12,.6,e));c+=vec3(.10)*(1.-smoothstep(0.,.08,e2));}
   float d=distance(w,cameraPosition);c=mix(c,hor,smoothstep(45.,170.,d)*.9);gl_FragColor=vec4(c,1.);}`});
  const lava=new THREE.Mesh(new THREE.PlaneGeometry(600,600),W.lava);lava.rotation.x=-Math.PI/2;lava.position.y=LAVA;lava.visible=!L2;scene.add(lava);
  // ---------- platforms
  const studG=new THREE.CylinderGeometry(.3,.3,.18,12);
  const grass=mat(L2?'#22c7c0':L3?'#ffdd8c':'#4fc043'),grass2=mat(L2?'#1cb0b4':L3?'#f7cf78':'#43ad3a'),stone=L2?[mat('#8a6fd0'),mat('#7a5fc2'),mat('#977fda')]:L3?[mat('#e8b06a'),mat('#dda45f'),mat('#f0bd7c')]:[mat('#8d93a8'),mat('#7d8399'),mat('#989eb2')],finS=L3?[mat('#ff8f9c'),mat('#ff8492'),mat('#ff9aa6')]:stone,finM=mat('#ffd23e'),finM2=mat('#f4f6ff');
  const studs=[],top0=scene,stone0=stone;
  function platform(z0,z1,kind){const scene=kind?fin:top0,stone=kind?finS:stone0;
    for(let x=-8;x<8;x+=4)for(let z=z0;z<z1-.1;z+=4){
      const alt=((x+8)/4+(z-z0)/4)%2;const m=kind?(alt?finM:finM2):(alt?grass:grass2);
      const b=new THREE.Mesh(box(4,1,4,.06),m);b.position.set(x+2,-.5,z+2);b.receiveShadow=b.castShadow=true;scene.add(b);
      for(let i=0;i<4;i++)for(let j=0;j<4;j++)studs.push([x+.5+i,.0,z+.5+j,m]);
    }
    for(let y=-1;y>-15;y-=2)for(let x=-8;x<8;x+=4)for(const z of[z0,z1-2]){ // brick skin on front/back
      const b=new THREE.Mesh(box(4,2,2,.1),stone[(R()*3)|0]);b.position.set(x+2+((y&2)?0:.0),y-1,z+1);b.receiveShadow=b.castShadow=true;scene.add(b)}
    for(let y=-1;y>-15;y-=2)for(let z=z0+2;z<z1-2.1;z+=4)for(const x of[-7,7]){const b=new THREE.Mesh(box(2,2,4,.1),stone[(R()*3)|0]);b.position.set(x,y-1,z+2);b.receiveShadow=true;scene.add(b)}
  }
  platform(0,16,0);platform(-GAP-16,-GAP,1);
  const by=new Map();for(const s of studs){if(!by.has(s[3]))by.set(s[3],[]);by.get(s[3]).push(s)}
  for(const[m,l]of by){const I=new THREE.InstancedMesh(studG,m,l.length);l.forEach((s,i)=>{o.position.set(s[0],.06,s[2]);o.rotation.set(0,0,0);o.scale.setScalar(1);o.updateMatrix();I.setMatrixAt(i,o.matrix)});I.receiveShadow=true;(m===finM||m===finM2?fin:scene).add(I)}
  // red/white warning strip on the edge
  for(let i=0;i<8;i++){const b=new THREE.Mesh(box(2,.3,.7,.05),i%2?M.red:mat('#fff'));b.position.set(-7+i*2,-.02,.33);b.receiveShadow=true;scene.add(b)}
  // spawn pad
  const pad=new THREE.Mesh(box(5,.3,5,.1),mat('#3a3f58'));pad.position.set(0,.05,8);scene.add(pad);
  W.padGlow=new THREE.Mesh(box(4,.32,4,.1),new THREE.MeshBasicMaterial({color:'#58d7ff'}));W.padGlow.position.set(0,.06,8);scene.add(W.padGlow);
  // finish arch
  const c=document.createElement('canvas');c.width=1024;c.height=200;const g=c.getContext('2d');g.fillStyle='#ee2746';g.fillRect(0,0,1024,200);
  for(let i=0;i<32;i++)for(let j=0;j<6;j++)if(j<1||j>4){g.fillStyle=(i+j)%2?'#fff':'#16181f';g.fillRect(i*32,j*34,32,34)}
  g.font='130px Lucky';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText('FINISH',512,112);
  const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=4;
  if(!L2)for(const x of[-7,7]){const p=new THREE.Mesh(box(1,7.6,1,.1),M.red);p.position.set(x,3.8,-GAP-13.5);p.castShadow=true;fin.add(p)}
  const ban=new THREE.Mesh(new THREE.BoxGeometry(15,2.9,.6),[M.red,M.red,M.red,M.red,new THREE.MeshStandardMaterial({map:tx,roughness:.5}),M.red]);ban.position.set(0,7.9,-GAP-13.5);ban.castShadow=true;if(!L2)fin.add(ban);
  // level 2: a 30-stud FINISH sign hinged at the edge, long enough to span the gap
  if(L2){const c=document.createElement('canvas');c.width=384;c.height=1920;const g=c.getContext('2d');g.fillStyle='#ee2746';g.fillRect(0,0,384,1920);
    for(let j=0;j<60;j++)for(const i of[0,1,10,11]){g.fillStyle=(i+j)%2?'#fff':'#16181f';g.fillRect(i*32,j*32,32,32)}
    g.font='300px Lucky';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';[...'FINISH'].forEach((l,i)=>g.fillText(l,192,185+i*312));
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const m=new THREE.MeshStandardMaterial({map:t,roughness:.5});
    W.sign=new THREE.Group();W.sign.position.set(-4,.6,-GAP-.7);const b=new THREE.Mesh(new THREE.BoxGeometry(6,30,1.2),[M.red,M.red,M.red,M.red,m,m]);b.position.y=14.4;b.castShadow=b.receiveShadow=true;W.sign.add(b);scene.add(W.sign)}
  // pedestal + trophy
  const ped=new THREE.Mesh(box(4,1.6,4,.15),mat('#7a4dff'));ped.position.set(PX,.8,-GAP-9);ped.castShadow=ped.receiveShadow=true;fin.add(ped);
  W.trophy=new THREE.Group();const T=(geo,x,y,z)=>{const m=new THREE.Mesh(geo,M.gold);m.position.set(x,y,z);m.castShadow=true;W.trophy.add(m);return m};
  T(box(1.5,.5,1.5,.08),0,.25,0);T(new THREE.CylinderGeometry(.22,.4,.9,16),0,.9,0);
  T(new THREE.LatheGeometry([[0,0],[.5,.05],[.95,.5],[1.1,1.1],[1.15,1.7],[1,1.7],[.9,1.1],[0,.5]].map(a=>new THREE.Vector2(...a)),28),0,1.25,0);
  for(const s of[-1,1])T(new THREE.TorusGeometry(.45,.11,10,20),s*1.2,2.2,0);scene.add(W.trophy);
  W.beam=new THREE.Mesh(new THREE.CylinderGeometry(1.9,1.9,60,24,1,true),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{k:{value:1}},vertexShader:`varying vec2 u;varying float f;void main(){u=uv;vec3 n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);f=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}`,fragmentShader:`varying vec2 u;varying float f;uniform float k;void main(){gl_FragColor=vec4(1.,.82,.3,pow(1.-u.y,2.5)*f*f*.55*k);}`}));
  W.beam.position.set(PX,31,-GAP-9);fin.add(W.beam);
  if(L3)W.finFace=makeFace(fin);
  // ---------- blocky clouds
  W.clouds=[];const cm=new THREE.MeshStandardMaterial({color:'#fff',roughness:1,emissive:'#9fb7d8',emissiveIntensity:.35,fog:false});W.cloudMat=cm;
  for(let i=0;i<22;i++){const q=new THREE.Group(),a=R()*6.28,r=90+R()*70;q.position.set(Math.cos(a)*r,18+R()*46,Math.sin(a)*r);q.rotation.y=-a+1.57;
    for(let j=0;j<5;j++){const b=new THREE.Mesh(box(9+R()*7,4+R()*4,6,.8),cm);b.position.set((j-2)*6,R()*3-Math.abs(j-2)*1.2,R()*4);q.add(b)}scene.add(q);W.clouds.push(q)}
  // ---------- distant obby islands
  const trunk=mat('#8a5a33'),leaf=[mat('#37a845'),mat('#58c94a')],neon=['#ff4f8b','#3fb8ff','#ffb02e','#9a5bff'].map(x=>mat(x));
  for(let i=0;i<26;i++){const a=i/26*6.28+R()*.2,r=34+R()*60,x=Math.cos(a)*r*(.9),z=-13+Math.sin(a)*r*1.35;if(Math.abs(x)<17)continue;
    const w=6+R()*8,h=6+R()*16,q=new THREE.Group();q.position.set(x,LAVA,z);
    const A=(geo,m,X,Y,Z)=>{const b=new THREE.Mesh(geo,m);b.position.set(X,Y,Z);q.add(b)};
    A(box(w*.8,h,w*.8,.2),stone[i%3],0,h/2,0);A(box(w,1.6,w,.2),i%3?grass:neon[i%4],0,h+.8,0);
    if(i%3)for(let j=0;j<2;j++){const X=(R()-.5)*w*.6,Z=(R()-.5)*w*.6;A(box(.9,3.4,.9,.1),trunk,X,h+3,Z);A(box(3.4,2.6,3.4,.2),leaf[j],X,h+5.6,Z);A(box(2.2,1.6,2.2,.2),leaf[j],X,h+7.5,Z)}
    else for(let j=0;j<4;j++)A(box(2.6,.8,2.6,.1),neon[(i+j)%4],j*3.2-4,h+3+j*2.2,0);
    scene.add(q)}
  // ---------- THE BRIDGE: parts of 99 failed noobs, packed by dropping each onto a height grid
  const cs=.5,nx=26,nz=52,H=new Float32Array(nx*nz).fill(LAVA-.6),hx=i=>-6.5+(i+.5)*cs,hz=j=>-26+(j+.5)*cs;
  const target=(x,z)=>lerp(-5.2,-1.3,clamp(-z/26))-Math.pow(Math.max(0,Math.abs(x)-3.2),1.35)*1.5+Math.sin(z*1.3+x)*.35;
  const parts=[];const RR=rng(99);
  for(let n=0;n<9000;n++){
    let best=null,bd=.25;for(let k=0;k<14;k++){const i=(RR()*nx)|0,j=(RR()*nz)|0,d=target(hx(i),hz(j))-H[j*nx+i];if(d>bd){bd=d;best=[i,j]}}
    if(!best){continue}
    const r=RR(),type=r<.16?'head':r<.36?'torso':r<.68?'arm':'leg';
    let dim=type==='torso'?[2,2,1]:type==='head'?[1.24,1.2,1.24]:[1,2,1];
    const orient=type==='head'?0:(RR()*3)|0;let d=dim;if(orient===1)d=[dim[1],dim[0],dim[2]];if(orient===2)d=[dim[0],dim[2],dim[1]];
    const i0=clamp(best[0]-(d[0]/cs/2|0),0,nx-Math.ceil(d[0]/cs)),j0=clamp(best[1]-(d[2]/cs/2|0),0,nz-Math.ceil(d[2]/cs)),ni=Math.round(d[0]/cs),nj=Math.round(d[2]/cs);
    let m=-99;for(let j=j0;j<j0+nj;j++)for(let i=i0;i<i0+ni;i++)m=Math.max(m,H[Math.min(j,nz-1)*nx+Math.min(i,nx-1)]);
    if(m+d[1]>target(hx(i0+ni/2-.5),hz(j0+nj/2-.5))+.55)continue;
    for(let j=j0;j<j0+nj;j++)for(let i=i0;i<i0+ni;i++)H[Math.min(j,nz-1)*nx+Math.min(i,nx-1)]=m+d[1];
    parts.push({type,orient,p:[-6.5+(i0+ni/2)*cs,m+d[1]/2,-26+(j0+nj/2)*cs],yaw:type==='head'?(RR()-.5)*2.4:(RR()-.5)*.3,tx:(RR()-.5)*.12,tz:(RR()-.5)*.12});
  }
  W.partCount=parts.length;W.topAt=(x,z)=>{let m=-99;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)if(Math.abs(hx(i)-x)<1&&Math.abs(hz(j)-z)<.6)m=Math.max(m,H[j*nx+i]);return m};
  const mk=(type,geo,m)=>{const l=[];parts.forEach((p,i)=>{if(p.type===type)l.push([p,i])});const I=new THREE.InstancedMesh(geo,m,l.length);
    l.forEach(([p],i)=>{o.position.set(...p.p);if(type==='head')o.rotation.set(p.tx,p.yaw,p.tz,'YXZ');else o.rotation.set(p.orient===2?Math.PI/2+p.tx:p.tx,p.yaw,p.orient===1?Math.PI/2+p.tz:p.tz,'YXZ');
      o.scale.setScalar(1);o.updateMatrix();I.setMatrixAt(i,o.matrix)});I.castShadow=I.receiveShadow=true;I.frustumCulled=false;scene.add(I);return{I,ids:l.map(x=>x[1])}};
  const inst=[mk('torso',torsoGeo,M.blue),mk('arm',limbGeo,M.yellow),mk('leg',limbGeo,M.green),mk('head',headGeo,M.yellow),mk('head',faceGeo,faces.dead)];
  W.heap=f=>{const n=(level>1?0:f)*parts.length;for(const{I,ids}of inst){let k=0;while(k<ids.length&&ids[k]<n)k++;I.count=k;I.visible=k>0}};
  // ---------- particle pools, refilled every frame
  const pool=(m,n)=>{const I=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),m,n);I.frustumCulled=false;I.setColorAt(0,new THREE.Color());scene.add(I);let k=0;const c=new THREE.Color();
    return{reset(){k=0},end(){I.count=k;I.instanceMatrix.needsUpdate=true;I.instanceColor.needsUpdate=true},add(p,s,col,r=[0,0,0]){if(k>=n)return;o.position.set(...p);o.scale.set(...(s.length?s:[s,s,s]));o.rotation.set(...r);o.updateMatrix();I.setMatrixAt(k,o.matrix);I.setColorAt(k++,c.set(col))}}};
  W.lit=pool(mat('#fff'),900);W.glow=pool(new THREE.MeshBasicMaterial({color:'#fff',toneMapped:false}),900);
  return W;
}

// The living finish line: eyes, lids, brows, mouth and cheeks on its front wall
function makeFace(fin){
  const g=new THREE.Group();g.position.set(0,-4.4,-GAP+.05);fin.add(g);
  const white=mat('#ffffff',{roughness:.25}),ink=mat('#15151c',{roughness:.2}),pink=mat('#ff5d7d'),lid=mat('#e8717f');
  const add=(geo,m,p,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);p.add(o);return o};
  const eyes=[-1,1].map(s=>{const e=new THREE.Group();e.position.set(s*2.7,.9,0);g.add(e);const ball=add(box(3.1,3.9,.7,.3),white,e,0,0,.1),pu=new THREE.Group();e.add(pu);add(box(1.5,2,.3,.14),ink,pu,0,0,.5);add(box(.55,.6,.1,.04),white,pu,.3,.5,.66);
    const arc=new THREE.Group();e.add(arc);for(const q of[-1,1]){const b=add(box(2,.5,.4,.12),ink,arc,q*.72,0,.3);b.rotation.z=-q*.7}
    const line=add(box(2.6,.45,.4,.12),ink,e,0,-.4,.3),brow=add(box(2.8,.55,.5,.12),lid,e,0,2.7,.3);add(box(1.3,.6,.25,.1),pink,g,s*4.9,-1.7,.1);return{s,ball,pu,arc,line,brow}});
  const mouth=add(box(1.8,1,.3,.14),ink,g,0,-2.5,.2),smile=add(new THREE.TorusGeometry(1.35,.24,8,18,Math.PI),ink,g,0,-1.9,.3);smile.rotation.z=Math.PI;
  return({open=1,px=0,py=0,mode='n',mouthW=1,mouthH=.35,brow=0}={})=>{
    const happy=mode==='happy',shut=open<.12&&!happy;
    for(const e of eyes){e.ball.visible=e.pu.visible=!happy&&!shut;e.arc.visible=happy;e.line.visible=shut;e.ball.scale.y=Math.max(.1,open);e.pu.position.set(px*.72,py*.8,0);const k=mode==='shock'?.62:mode==='sad'?1.2:1;e.pu.scale.set(k,k*Math.min(1,open*1.15),1);
      e.brow.rotation.z=e.s*brow;e.brow.position.y=.6+2.15*Math.max(.35,open)+(mode==='shock'?.5:0);e.brow.visible=!shut}
    smile.visible=happy&&mouthH<.5;mouth.visible=!smile.visible;mouth.scale.set(mouthW,mouthH,1);
  };
}
