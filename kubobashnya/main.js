import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const W=window.RW||1080,H=W*16/9;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,k)=>a+(b-a)*k;
const seg=(t,a,b)=>cl((t-a)/(b-a)),ss=k=>k*k*(3-2*k),sg=(t,a,b)=>ss(seg(t,a,b));
const back=k=>{k=cl(k);const c=1.9;return 1+(c+1)*(k-1)**3+c*(k-1)**2};
const R=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const gl=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
gl.setSize(W,H,false);gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFShadowMap;
gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.15;
const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(50,W/H,.1,400);
S.fog=new THREE.Fog(0xff9ec4,45,170);
// sky
{const c=document.createElement('canvas');c.width=4;c.height=512;const g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,512);
q.addColorStop(0,'#2b2fb8');q.addColorStop(.3,'#6a4be0');q.addColorStop(.48,'#ff8ac0');q.addColorStop(.56,'#ffc08a');q.addColorStop(1,'#ff7a3c');g.fillStyle=q;g.fillRect(0,0,4,512);
const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;
S.add(new THREE.Mesh(new THREE.SphereGeometry(300,24,24),new THREE.MeshBasicMaterial({map:tx,side:THREE.BackSide,fog:false,toneMapped:false})))}
S.add(new THREE.HemisphereLight(0xcfd8ff,0xff8a50,1.7));
const sun=new THREE.DirectionalLight(0xfff0d8,2.9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:70});sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;S.add(sun,sun.target);
// lava
const lava=new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.ShaderMaterial({uniforms:{t:{value:0}},
vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
fragmentShader:`varying vec3 p;uniform float t;float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 c=floor(p.xz/1.5);vec2 f=fract(p.xz/1.5);float a=h(c);float k=.5+.5*sin(t*(1.+a*1.5)+a*40.+sin(c.x*.35+t*.6)*2.+cos(c.y*.3)*2.);
vec3 q=mix(vec3(.92,.16,.05),vec3(1.,.62,.08),k);q=mix(q,vec3(1.,.92,.4),smoothstep(.93,1.,k));
float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y));float d=distance(p,cameraPosition);q*=mix(mix(.72,1.,smoothstep(0.,.07,e)),.95,smoothstep(20.,60.,d));
q=mix(q,vec3(1.,.55,.4),smoothstep(40.,170.,d));gl_FragColor=vec4(q,1.);}`}));
lava.rotation.x=-Math.PI/2;S.add(lava);
const gcache={};const geo=(x,y,z,r=.08)=>gcache[[x,y,z,r]]??=new RoundedBoxGeometry(x,y,z,2,Math.min(r,x/2.01,y/2.01,z/2.01));
const mcache={};const mat=(c,o={})=>mcache[c+JSON.stringify(o)]??=new THREE.MeshStandardMaterial({color:c,roughness:.45,...o});
const glow=(c,i=1)=>mat(c,{emissive:c,emissiveIntensity:i*.7});
function box(p,x,y,z,c,px=0,py=0,pz=0,r){const m=new THREE.Mesh(geo(x,y,z,r),typeof c=='object'?c:mat(c));m.position.set(px,py,pz);m.castShadow=m.receiveShadow=true;p.add(m);return m}
const spr=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'#fff');q.addColorStop(.3,'rgba(255,255,255,.45)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
function halo(p,c,s,x,y,z){const m=new THREE.Sprite(new THREE.SpriteMaterial({map:spr,color:c,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,fog:false}));m.scale.setScalar(s);m.position.set(x,y,z);p.add(m);return m}
function label(p,txt,w,h,bg,fg,x,y,z){const c=document.createElement('canvas');c.width=1024;c.height=1024*h/w;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.fillStyle=fg;let f=c.height*.7;g.textAlign='center';g.textBaseline='middle';g.font=`900 ${f}px Rubik`;const k=Math.min(1,920/g.measureText(txt).width);g.font=`900 ${f*k}px Rubik`;g.fillText(txt,512,c.height*.53);
const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t}));m.position.set(x,y,z);p.add(m);return m}
const PAL=[0x22d3ee,0xa3e635,0xf472b6,0xfacc15,0x818cf8,0xfb7185];
function plat(p,x,y,z,w,d,c,h=.5){const g=new THREE.Group();g.position.set(x,y,z);p.add(g);box(g,w,h,d,mat(c),0,-h/2,0,.1);box(g,w*.86,.06,d*.86,glow(c,.55),0,.0,0,.03);box(g,w*.7,.35,d*.7,0x3b2a78,0,-h-.12,0,.08);return g}
// characters: floating hands, cube head, antenna / crest
function dude(o){const g=new THREE.Group(),b=new THREE.Group();g.add(b);const d={g,b};
d.torso=box(b,.78,.72,.55,o.body,0,.68,0,.16);box(d.torso,.8,.14,.57,o.belt,0,-.2,0,.05);
d.head=new THREE.Group();d.head.position.y=1.08;b.add(d.head);box(d.head,1.16,1.02,1,o.skin,0,.52,0,.2);
d.eyes=[-.24,.24].map(x=>{const e=new THREE.Group();e.position.set(x,.52,.5);d.head.add(e);
const w=new THREE.Mesh(new THREE.SphereGeometry(.17,16,12),mat(0xffffff,{roughness:.2}));w.scale.set(1,1.25,.3);e.add(w);const pu=new THREE.Mesh(new THREE.SphereGeometry(.095,14,10),mat(0x1b1740,{roughness:.2}));pu.scale.set(1,1.25,.4);pu.position.set(0,0,.04);e.add(pu);const s=new THREE.Mesh(new THREE.SphereGeometry(.032,8,8),new THREE.MeshBasicMaterial({color:0xffffff}));s.position.set(.03,.05,.085);e.add(s);e.pu=pu;e.s=s;return e});
d.brow=[-.24,.24].map(x=>box(d.head,.27,.07,.07,o.hair,x,.79,.53,.03));
d.smile=new THREE.Mesh(new THREE.TorusGeometry(.15,.035,8,16,Math.PI),mat(0x5b1a2e));d.smile.rotation.z=Math.PI;d.smile.position.set(0,.26,.505);d.head.add(d.smile);
d.oh=new THREE.Mesh(new THREE.SphereGeometry(.13,14,10),mat(0x5b1a2e));d.oh.scale.set(.9,1.1,.25);d.oh.position.set(0,.2,.5);d.head.add(d.oh);
d.hand=[-1,1].map(s=>box(b,.3,.3,.3,o.glove,s*.62,.66,.05,.1));d.foot=[-1,1].map(s=>box(b,.33,.26,.46,o.shoe,s*.2,.13,.04,.09));
if(o.hero){box(d.head,1.22,.3,1.06,o.hair,0,1.0,-.03,.12);box(d.head,1.22,.6,.3,o.hair,0,.72,-.42,.12);[[-.35,.4],[0,.47],[.34,.38]].forEach(([x,z],i)=>{const m=box(d.head,.36,.26,.24,o.hair,x,.93,z,.09);m.rotation.z=(i-1)*-.25});
const a=box(d.head,.24,.5,.24,o.hair,.08,1.3,0,.1);a.rotation.z=-.35;d.tuft=a;box(b,.6,.62,.3,0xfacc15,0,.74,-.42,.12);box(b,.4,.24,.12,0xf59e0b,0,.64,-.6,.05)}
else{box(d.head,1.28,.42,1.12,o.armor,0,.98,-.02,.14);box(d.head,1.28,.9,.45,o.armor,0,.6,-.4,.14);box(d.head,.2,.5,1.1,glow(0xfacc15,.6),0,1.24,-.1,.08);[-1,1].forEach(s=>{box(b,.38,.28,.5,o.armor,s*.45,.98,0,.1);box(d.head,.16,.5,.5,glow(0xfacc15,.5),s*.64,.6,0,.06)});
d.cape=new THREE.Group();d.cape.position.set(0,1.02,-.32);b.add(d.cape);d.cs=[];let p=d.cape;for(let i=0;i<4;i++){const q=new THREE.Group();q.position.y=i?-.26:0;p.add(q);box(q,.8+i*.06,.3,.07,0xdfe6f5,0,-.13,0,.03);d.cs.push(q);p=q}}
return d}
const HERO={body:0x14b8a6,belt:0x0f766e,skin:0xffcf9e,hair:0xff6a1f,glove:0xffcf9e,shoe:0x3b2a78,hero:1};
const CHAMP={body:0x7c3aed,belt:0xfacc15,skin:0xc98a5e,hair:0x2a1a4a,glove:0xfacc15,shoe:0x4c1d95,armor:mat(0x8b3dff,{metalness:.35,roughness:.25})};
function pose(d,o={}){const t=T,{x=0,y=0,z=0,ry=0,rx=0,rz=0,m='idle',ph=t*9,look=[0,0],face='smile',sq=0,hands=null,wide=1,hy=0,hx=0,ang=0,cape=.5}=o;
d.g.visible=o.vis!==false;d.g.scale.setScalar(o.s??1);d.g.position.set(x,y,z);d.g.rotation.set(rx,ry,rz,'YXZ');d.b.position.set(0,0,0);d.b.scale.set(1+sq*.5,1-sq,1+sq*.5);d.head.rotation.set(hx,hy,0);
const H0=d.hand,F=d.foot;let h=[[-.62,.66,.05],[.62,.66,.05]],f=[[-.2,.13,.04],[.2,.13,.04]],fr=[0,0];
if(m=='idle'){const q=Math.sin(t*4);h[0][1]+=q*.03;h[1][1]+=q*.03;d.head.position.y=1.08+q*.02}else d.head.position.y=1.08;
if(m=='run'){const a=Math.sin(ph),c=Math.cos(ph);d.b.position.y=Math.abs(c)*.13;f=[[-.2,.13+Math.max(0,c)*.25,.04+a*.42],[.2,.13+Math.max(0,-c)*.25,.04-a*.42]];fr=[a*-.5,a*.5];h=[[-.6,.72+Math.abs(a)*.12,-a*.45],[.6,.72+Math.abs(a)*.12,a*.45]];d.head.rotation.z=a*.05}
if(m=='air'){h=[[-.78,1.12+Math.sin(t*22)*.05,.1],[.78,1.12+Math.cos(t*22)*.05,.1]];f=[[-.22,.22,.25],[.22,.08,-.2]];fr=[-.4,.5]}
if(m=='fall'){const a=t*19;h=[[-.8+Math.cos(a)*.1,1.35+Math.sin(a)*.3,.1],[.8+Math.cos(a)*.1,1.35-Math.sin(a)*.3,.1]];f=[[-.25,.13+Math.sin(a)*.14,.1],[.25,.13-Math.sin(a)*.14,.1]]}
if(m=='cheer'){const a=Math.abs(Math.sin(ph));h=[[-.72,1.75+a*.15,.1],[.72,1.75+a*.15,.1]]}
if(hands)hands.forEach((q,i)=>{if(q)h[i]=q});
H0.forEach((e,i)=>e.position.set(...h[i]));F.forEach((e,i)=>{e.position.set(...f[i]);e.rotation.x=fr[i]});
d.smile.visible=face=='smile'||face=='cocky';d.smile.rotation.y=face=='cocky'?.3:0;d.oh.visible=face=='oh';const bl=(t%2.7)<.1&&face!='oh'?.12:1;
d.eyes.forEach((e,i)=>{e.scale.set(wide,wide*bl,1);e.pu.position.set(look[0]*.07,look[1]*.08,.04);e.s.position.set(look[0]*.07+.03,look[1]*.08+.05,.085);
const s=i?1:-1;d.brow[i].rotation.z=face=='cocky'||ang?s*.3:face=='oh'?-s*.3:0;d.brow[i].position.y=.79+(wide-1)*.3+(face=='oh'?.05:0)});
if(d.cs)d.cs.forEach((q,i)=>q.rotation.x=(i?.12:.15)+cape*(i?.28:.8)+Math.sin(t*11-i*1.1)*.09*(.5+cape))}
// bursts
const IN=700,inst=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({roughness:.5,emissive:0xffffff,emissiveIntensity:.0}),IN);inst.frustumCulled=false;S.add(inst);let ic=0;const M=new THREE.Object3D(),C=new THREE.Color();
function cube(x,y,z,s,c,r=0){if(ic>=IN||s<=0)return;M.position.set(x,y,z);M.scale.setScalar(s);M.rotation.set(r,r*1.3,r*.7);M.updateMatrix();inst.setMatrixAt(ic,M.matrix);inst.setColorAt(ic++,C.set(c))}
function burst(t,o,n,cols,sp=5,g=10,life=1.1,sz=.2,sd=0){if(t<0||t>life)return;for(let i=0;i<n;i++){const a=R(i+sd)*6.283,u=R(i+sd+50)*2-1,q=Math.sqrt(1-u*u),v=sp*(.45+R(i+sd+90)*.75);cube(o[0]+Math.cos(a)*q*v*t,o[1]+(u*.6+.5)*v*t-g*t*t/2,o[2]+Math.sin(a)*q*v*t,sz*(.6+R(i+9)*.8)*(1-(t/life)**2),cols[i%cols.length],t*8+i)}}
const HC=[0x14b8a6,0xff6a1f,0xfacc15,0xffcf9e],LC=[0xff5a1a,0xffc21a,0xffe98a];
// clouds
const clouds=new THREE.Group();S.add(clouds);for(let i=0;i<34;i++){const g=new THREE.Group(),a=R(i)*6.28,r=34+R(i+7)*60;g.position.set(Math.cos(a)*r,4+R(i+3)*50,Math.sin(a)*r);for(let j=0;j<4;j++){const m=box(g,4+R(i*9+j)*4,2+R(i*5+j)*1.6,3+R(i+j)*2,mat(0xfff1fa,{roughness:1}),(j-1.5)*2.6,R(j+i*3)*1.4,R(j*3+i)*2,.5);m.castShadow=m.receiveShadow=false}clouds.add(g)}
// tower
function tower(n=44,sh=false){const g=new THREE.Group();for(let i=0;i<n;i++){const y=1+i*1.45,a=i*.62;const c=box(g,3.4-(i%2)*.5,1.3,3.4-(i%2)*.5,mat([0x4c2fb0,0x5b3fd0][i%2]),0,y,0,.12);c.rotation.y=i*.2;const q=plat(g,Math.cos(a)*4.6,y+.3,Math.sin(a)*4.6,2.3,2.3,PAL[i%6]);q.rotation.y=-a;if(!sh)g.traverse(m=>m.castShadow=false)}
halo(g,0xffe08a,26,0,n*1.45+4,0);box(g,7,.7,7,glow(0xfacc15,.6),0,n*1.45+1,0,.15);return g}
const A=dude(HERO),B=dude(CHAMP);S.add(A.g,B.g);
const X=[[0x38bdf8,0x0369a1,0x1e3a8a],[0xf472b6,0x9d174d,0x831843],[0xa3e635,0x3f6212,0x365314],[0xfacc15,0xa16207,0x713f12],[0xfb7185,0x9f1239,0x4c0519]].map((c,i)=>{const d=dude({...HERO,body:c[0],belt:c[1],hair:c[2],glove:[0xffcf9e,0xc98a5e,0x8d5a3a][i%3],skin:[0xffcf9e,0xc98a5e,0x8d5a3a][i%3]});S.add(d.g);return d});
let T=0;const hop=(t,a,b,h)=>{const k=seg(t,a,b);return 4*h*k*(1-k)};
const look=(p,q,f=50)=>{cam.position.copy(p);cam.fov=f;cam.up.set(0,1,0);cam.lookAt(q)};
let focus=V(0,0,0),shake=0,flash=0;const mk=()=>{const g=new THREE.Group();S.add(g);return g};
const SH=[];const shot=(a,b,build)=>{const g=mk();SH.push({a,b,g,f:build(g)})};
// 0 hook
shot(0,3.2,g=>{g.add(tower(44,true));return t=>{const a=.9+t*.16,y=2.5+ss(t/3.2)*8;look(V(Math.cos(a)*19,y,Math.sin(a)*19),V(0,y+9+t*1.2,0),62);focus=V(0,12,0);
X.forEach((d,i)=>{const t0=-.35+i*.55,tt=t-t0,an=a+(i%2?.13:-.12),r=10.2+i%2,y0=19+i*2,y=y0-7*tt*tt-3*tt,hit=(-3+Math.sqrt(9+28*y0))/14;pose(d,{vis:tt>0&&tt<hit,x:Math.cos(an)*r,z:Math.sin(an)*r,y,m:'fall',face:'oh',wide:1.3,ry:1.57-an+Math.sin(tt*3),rz:tt*2.6*(i%2?1:-1),s:1.25});burst(tt-hit,[Math.cos(an)*r,.3,Math.sin(an)*r],46,[...LC,PAL[i]],9,14,1.2,.42,i*77)})}});
// 1 start
shot(3.2,6.8,g=>{plat(g,0,6,0,7,7,0x22d3ee,.8);const tw=tower(40);tw.position.set(3,-2,-34);g.add(tw);box(g,.35,4.2,.35,0x4c2fb0,-2.7,8,-2.6);box(g,.35,4.2,.35,0x4c2fb0,2.7,8,-2.6);box(g,6.1,1.4,.4,0x4c2fb0,0,10.4,-2.6,.12);label(g,'СТАРТ',5.7,1.1,'#facc15','#3b1d8f',0,10.4,-2.38);
box(g,1.7,.55,1.7,0x3b2a78,0,6.28,1.5,.12);const rm=new THREE.MeshStandardMaterial({color:0xff2d4d,emissive:0xff2d4d,emissiveIntensity:.5});const bt=box(g,1.25,.4,1.25,rm,0,6.7,1.5,.14);const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.07,8,48),new THREE.MeshBasicMaterial({color:0xbaff5c,transparent:true}));ring.rotation.x=Math.PI/2;g.add(ring);
return t=>{const hit=2.15,wk=sg(t,0,1.1),j=seg(t,1.55,hit),z=lerp(lerp(-2,-.35,wk),1.5,j);const dn=t>hit;const py=dn?6.66:6+hop(t,1.55,hit,1.7)+j*.7;
pose(A,{z,y:py,m:t<1.1?'run':t<1.55?'idle':dn?'cheer':'air',ph:t*13,look:t<1.55?[0,-.8]:[0,0],hx:t<1.5&&t>.9?.22:0,ang:t<hit,sq:t>1.3&&t<1.55?.22*Math.sin(seg(t,1.3,1.55)*3.14):dn?.25*Math.exp(-(t-hit)*9):0});
bt.position.y=dn?6.52:6.7;rm.color.set(dn?0x7cff3c:0xff2d4d);rm.emissive.copy(rm.color);const q=t-hit;ring.visible=q>0&&q<.6;ring.position.set(0,6.3,1.5);ring.scale.setScalar(1+Math.max(0,q)*9);ring.material.opacity=cl(1-q/.6);burst(q,[0,6.8,1.5],60,[0x7cff3c,0xfacc15,0x22d3ee],7,11,1.2,.17);if(dn)shake=.18*Math.exp(-q*7);
const k=ss(t/3.6);look(V(2.4-1.9*k,7.6-.1*k,9-1.6*k),V(0,7.9,0),50);focus=V(0,6,0)}});
// 2 tiles
shot(6.8,10,g=>{const tl=[];for(let i=-1;i<12;i++)for(let s=-1;s<2;s++)tl.push({i,s,p:plat(g,s*2.05,6,i*2.2,1.9,1.95,PAL[((i+1)*2+s+7)%6])});const tw=tower(40);tw.position.set(-2,-2,-38);g.add(tw);const sx=i=>[0,1,0,-1,0,1,0,-1,0,1,0][(i+11)%11]*2.05;
return t=>{const st=.38,u=t/st+.25,i=Math.floor(u),k=u-i,m=cl((k-.22)/.78);const x=lerp(sx(i),sx(i+1),m),z=(i+m)*2.2,y=6.03+4*1.15*m*(1-m);
pose(A,{x,y,z,m:m>0?'air':'idle',sq:m>0?0:.24*Math.sin(k/.22*3.14),face:i%3==1?'oh':'smile',wide:1.12,look:[0,-.5],ry:(sx(i+1)-sx(i))*.16,hx:.1});
tl.forEach(o=>{const lv=(o.i+.95-.25)*st+(Math.abs(o.s*2.05-sx(o.i))<.1?0:.12+R(o.i*3+o.s)*.25),q=t-lv;o.p.position.y=6-(q>0?q*q*16:0)+(q>-.15&&q<0?Math.sin(t*90)*.04:0);o.p.rotation.set(q>0?q*1.5*(o.s||1):0,0,q>0?q*2:0);o.p.visible=q<1.0});
const cz=(u-.2)*2.2;look(V(1.6*Math.sin(t*.9),10.2,cz+7.4),V(x*.3,6.5,cz+.2),52);focus=V(0,6,cz)}});
// 3 fall + respawn
shot(10,11.55,g=>{const p=plat(g,0,14,0,1.9,1.9,0xf472b6);for(let i=0;i<7;i++)plat(g,[-3.4,3.6,-3.2,3.3,-4,4,0][i],14-i*.9,[-2,1,2.6,-3.4,-5,4,-5.5][i],1.9,1.9,PAL[i%6]);
return t=>{const q=Math.max(0,t-.42),y=14.03-q*q*15-q*1;p.position.y=14-Math.max(0,t-.28)**2*22;p.rotation.z=Math.max(0,t-.28)*3;const ht=.94;pose(A,{y,vis:q<ht,m:t>.3?'fall':'idle',face:'oh',wide:1.35,look:[0,t<.3?-1:1],rx:-sg(t,.4,.8)*1.15,rz:q*.9});burst(q-ht,[0,.3,0],90,[...LC,...HC],11,13,1,.42);if(q>ht)shake=.3*Math.exp(-(q-ht)*6);
look(V(.3,18.6,3.3-t*.3),V(0,10,0),58);focus=V(0,y,0)}});
shot(11.55,13,g=>{plat(g,0,6,0,5,5,0xa3e635,.7);const tw=tower(40);tw.position.set(-4,-2,-34);g.add(tw);const c=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.15,16,24,1,true),new THREE.MeshBasicMaterial({color:0xbaff8a,transparent:true,opacity:.4,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false}));c.position.y=14;g.add(c);box(g,2.6,.14,2.6,glow(0xeaffc0,1),0,6.05,0,.05);
return t=>{const k=seg(t,0,.35);for(let i=0;i<60;i++){const a=R(i)*6.28,r=(1-k)*3.5*R(i+5);if(k<1)cube(Math.cos(a)*r,6.2+R(i+8)*2.2,Math.sin(a)*r,.24*(1-k*.3),HC[i%4],i+t*9)}
c.material.opacity=.5*(1-sg(t,.3,1.1));c.scale.x=c.scale.z=1+.15*Math.sin(t*20);pose(A,{vis:t>.25,y:6.12+hop(t,.3,.55,.25),sq:-.25*Math.exp(-(t-.3)*8)*Math.cos(t*25),face:t>.75?'smile':'oh',ang:t>.75,wide:t<.75?1.25:1,look:[0,t<.75?.2:0],hands:t>.75?[[-.5,.75,.4],[.5,.75+.1*Math.sin(t*25),.4]]:null});
look(V(-1.6+t*.5,7.7,6.4-t*.9),V(0,7.25,0),50);focus=V(0,6,0);flash=.5*(1-seg(t,0,.25))}});
// 4 hammers
shot(13,16.5,g=>{plat(g,0,6,4,3,26,0x818cf8,.7);const tw=tower(40);tw.position.set(3,-2,-40);g.add(tw);const hm=[-1,2.4,5.8,9.2].map((z,i)=>{const q=new THREE.Group();q.position.set(0,12.4,z);g.add(q);box(q,.24,4.4,.24,0x2a1a4a,0,-2.2,0);box(q,2.0,1.35,1.35,glow(0xff3d5e,.35),0,-4.9,0,.16);box(q,.35,1.45,1.45,0xfacc15,-.95,-4.9,0,.1);box(q,.35,1.45,1.45,0xfacc15,.95,-4.9,0,.1);box(g,.3,7,.3,0x4c2fb0,-3.2,9.2,z);box(g,.3,7,.3,0x4c2fb0,3.2,9.2,z);box(g,6.7,.35,.35,0x4c2fb0,0,12.6,z);return q});
const F=t=>{const sb=t<.75?0:t<1.4?1:t<1.95?2:3,l=t-[0,.75,1.4,1.95][sb];focus=V(0,6,3);
if(sb<2){const hz=sb?5.8:2.4,s=sb?-1:1,th=.3,q=l-th;hm.forEach((h,i)=>h.rotation.z=(Math.abs(h.position.z-hz)<.1?s*Math.sin((l-th)*5.5)*1.05:Math.sin(t*3+i*2)));const z=hz-1.2+Math.min(l,th)*4;
pose(A,{x:q>0?s*q*13:0,y:6.03+(q>0?q*9-q*q*10:0),z:z+(q>0?q*5:0),m:q>0?'fall':'run',ph:l*16,face:q>0?'oh':'smile',wide:q>0?1.35:1,rz:q>0?-s*q*13:0});if(q>0){shake=.22*Math.exp(-q*8);burst(q,[0,7.3,z],26,[0xffffff,0xfacc15],8,6,.4,.16,sb*30)}look(V(sb?-1.8:1.8,8.5,hz+7),V(0,7.3,hz-1),54)}
else if(sb==2){hm.forEach((h,i)=>h.rotation.z=Math.sin(t*3+i*2));const q=Math.max(0,l-.15);pose(A,{x:1.2+l*2.4,y:6.03+(q>0?q*2-q*q*17:0),z:8,m:'fall',face:'oh',wide:1.35,rz:-l*3});look(V(3.6,9.6,14),V(1.2,6.2,8),50)}
else{const z=-2.8+l*9.2;hm.forEach((h,i)=>{const tp=(h.position.z+2.8)/9.2;h.rotation.z=(l<tp+.06?1:Math.cos((l-tp-.06)*6.5))*(i%2?1.12:-1.12)});pose(A,{z,y:6.03+hop(l,.75,1.1,1),m:l>.75&&l<1.1?'air':'run',ph:l*17,ang:1,face:'smile'});look(V(Math.sin(l*2)*1.2,8,z+6.6),V(0,7.3,z-.5),56);focus=V(0,6,z)}};return t=>{F(t);hm.forEach(h=>h.visible=h.position.z<cam.position.z-3.2)}});
// 5 champion overtakes
shot(16.5,20,g=>{for(let i=0;i<16;i++){plat(g,0,6,i*3.1-10,3.8,3,PAL[i%6]);if(i%2)[-1,1].forEach(s=>{box(g,.22,1.4,.22,0x4c2fb0,s*1.75,6.7,i*3.1-10);halo(g,0xffe08a,1.6,s*1.75,7.6,i*3.1-10)})}const tw=tower(40);tw.position.set(-3,-2,-44);g.add(tw);
return t=>{const z=t*4.2,pz=-13+sg(t,.25,3.2)*33+t*1.2,px=1.1*Math.cos(sg(t,.9,1.8)*1.2),df=pz-z,pt=seg(df,-1.5,1.5);const w=Math.sin(seg(df,-.5,8)*3.14);
pose(A,{x:-.95,y:6.03+(w>0&&w<1?Math.abs(Math.sin(t*20))*w*.1:0),z,m:'run',ph:t*12,ry:df>-.5?Math.sin(seg(df,-.5,7)*3.14)*.9:0,face:df>-1?'oh':'smile',wide:df>-1?1.3:1,look:[df>-4?.8:0,0]});
pose(B,{x:px,y:6.03+.15,z:pz,m:'run',ph:t*24,rx:.22,face:'cocky',cape:1.3,look:[pt<1?-.9:0,0]});for(let i=0;i<70;i++){const a=(R(i)+t*1.7)%1;cube(px+(R(i+4)-.5)*1.2,6.3+R(i+9)*1.6,pz-.7-a*6,.18*(1-a),[0xb98bff,0xfacc15,0xffffff][i%3],i)}
look(V(.4,8.3,z+7.4),V(.1,7.3,z),54);focus=V(0,6,z+2)}});
// finish dressing for 6,7
function edge(g){plat(g,-5.2,10,0,4,4,0x22d3ee,.7);plat(g,3,10,0,5,4.4,0xfacc15,.9);box(g,.4,5,.4,0xfacc15,5,12.4,-1.6);box(g,.4,5,.4,0xfacc15,5,12.4,1.6);box(g,.5,.5,3.8,0xfacc15,5,15,0);halo(g,0xffe08a,8,5.4,12.3,0);const tw=tower(40);tw.position.set(-8,-20,-34);g.add(tw)}
const HANG={x:-.18,y:7.62};const hangP=(t,o={})=>({...HANG,rz:Math.sin(t*5)*.07,ry:1.25,m:'fall',hands:[[-.45,2.5,.86],[.45,2.5,.86]],cape:.1,...o});
// 6 slip
shot(20,23,g=>{edge(g);return t=>{const k=seg(t,.35,1.25),f=sg(t,1.25,1.45);if(t<.35)pose(B,{x:-6.9+t/.35*3.4,y:10.03,ry:1.57,m:'run',ph:t*24,face:'cocky',cape:1.2});else if(t<1.25)pose(B,{x:lerp(-3.5,.1,k),y:10.03+4*1.7*k*(1-k)-k*k*.5,ry:1.57-k*.3,m:k>.6?'fall':'air',face:k>.6?'oh':'cocky',wide:k>.6?1.35:1,cape:1});else pose(B,hangP(t,{x:lerp(.1,HANG.x,f),y:lerp(9.5,HANG.y,f),face:'oh',wide:1.35,look:[0,-.7]}));pose(A,{vis:false});
if(t>1.25)shake=.12*Math.exp(-(t-1.25)*7);burst(t-1.25,[.5,10,0],26,[0xfacc15,0xfff3b0],4,12,.9,.16);burst(t-1.7,[.4,9.7,.6],14,[0xfacc15],2,12,.9,.13,40);
const q=sg(t,.5,1.45);look(V(lerp(-3.6,-1.6,q),lerp(11.6,10.4,q),lerp(12,7,q)),V(lerp(-3.2,.3,q),lerp(10.9,9.4,q),0),50);focus=V(0,10,0)}});
// 7 help
shot(23,27.5,g=>{edge(g);return t=>{const pull=sg(t,2.75,3.35),al=seg(t,3.35,4.5);const jx=lerp(-3.6,1.9,seg(t,0,.55)),on=t>.55;const wl=sg(t,1.55,1.85);
const ry=t<.55?1.57:t<1.55?1.35:lerp(1.35,-1.35,wl);const ax=on?lerp(1.9,1.55,wl)+pull*1.3:jx,br=sg(t,1.9,2.3)*(1-sg(t,3.1,3.4));
const bp=V(lerp(HANG.x,1.0,pull),lerp(HANG.y,10.03,pull)+Math.sin(pull*3.14)*1.1,0);
pose(A,{x:ax,y:10.03+hop(t,0,.55,1.3),ry:ry+al*.25,m:on?'idle':'air',sq:on&&t<.75?.2*Math.exp(-(t-.55)*12):br*.12,hx:br*.3,look:[t<1.5&&t>.8?.5:0,br*-.6],face:t>1.5&&t<2?'oh':'smile',hands:br>.01?[[-.62,.7,-.1],[lerp(.62,.12,br),lerp(.66,lerp(.1,.9,pull),br),lerp(.05,1.05,br)]]:al>.2?[null,[.7,1.3+.12*Math.sin(t*16),.4]]:null});
if(pull<=0)pose(B,hangP(t,{face:t<2.3?'oh':'smile',wide:1.25,look:[0,1],hx:-.35,hands:t>2.3?[[-.45,2.5,.86],[.3,2.75,.95]]:undefined}));else pose(B,{x:bp.x,y:bp.y,ry:1.3-al*.35,m:pull<1?'air':'idle',face:'smile',wide:1.1,cape:.2,sq:pull>=1?.18*Math.exp(-(t-3.35)*10):0});
burst(t-2.7,[1,10.2,.5],24,[0xffffff,0xffd1f0,0xfacc15],3,2,.9,.13);const q=sg(t,1.2,2.6),z=sg(t,3.1,4.2);look(V(lerp(lerp(.4,-1.9,q),1.9,z),lerp(11.9,11.2,q),lerp(8.4,6.3,q)),V(lerp(1.0,.8,q)+z*1.1,lerp(10.6,10.3,q)+z*.7,0),50);focus=V(1,10,0)}});
// 8 gate
function gate(g){plat(g,0,10,0,9,12,0x818cf8,.9);[-1,1].forEach(s=>{box(g,1.1,7.5,1.1,glow(0xfacc15,.3),s*3,13.7,-4,.14);box(g,1.4,.6,1.4,0xfff3b0,s*3,17.6,-4,.12)});box(g,7.4,1.2,1.2,glow(0xfacc15,.3),0,17.4,-4,.16);const st=halo(g,0xfff0b0,16,0,13.6,-6);const D=[-1,1].map(s=>{const q=new THREE.Group();q.position.set(s*2.45,13.35,-4);g.add(q);box(q,2.42,6.7,.35,0x7c3aed,-s*1.22,0,0,.1);for(let i=0;i<3;i++)box(q,1.6,1.5,.2,0xa78bfa,-s*1.22,-2+i*2,.18,.08);box(q,.3,.7,.3,0xfacc15,-s*2.1,0,.25,.08);return q});
const pd=[-1,1].map(s=>{const m=new THREE.MeshStandardMaterial({color:0x7c86a8});box(g,2,.16,2,m,s*1.5,10.08,0,.05);return m});const ry=[];for(let i=0;i<9;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(.9,26),new THREE.MeshBasicMaterial({color:0xffe08a,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));m.geometry=m.geometry.clone().translate(0,13,0);m.position.set(0,13.6,-6.5);g.add(m);ry.push(m)}
return (k,p)=>{D.forEach((d,i)=>d.rotation.y=(i?-1:1)*-k*1.9*-1);st.material.opacity=k;pd.forEach((m,i)=>{m.color.set(p[i]?0x7cff3c:0x7c86a8);m.emissive.set(p[i]?0x7cff3c:0);m.emissiveIntensity=.7});ry.forEach((m,i)=>{m.rotation.z=i*.698+T*.25;m.material.opacity=k*.2})}}
const fw=(t,sd,x,y,z)=>burst(t,[x,y,z],55,[PAL[sd%6],PAL[(sd+2)%6],0xffffff],10,4,1.3,.3,sd*91);
shot(27.5,31.5,g=>{const G=gate(g);return t=>{const l=[.55,.8],k=ss(seg(t,1.15,2.3));G(k,[t>l[0],t>l[1]]);[A,B].forEach((d,i)=>{const s=i?1:-1,a=l[i]-.45,q=seg(t,a,l[i]);const go=sg(t,2.6,4);pose(d,{x:s*(1.5-go*.5),z:lerp(3.2,0,q)-go*2.2,y:10.16+hop(t,a,l[i],1.4),ry:Math.PI-(t>2?0:s*-.15),m:q>0&&q<1?'air':go>0?'run':t>1.3?'cheer':'idle',ph:t*11,sq:q>=1?.25*Math.exp(-(t-l[i])*10):0,cape:.35});burst(t-l[i],[s*1.5,10.3,0],26,[0x7cff3c,0xffffff],4,8,.7,.14,i*20)});
if(t>1.15&&t<1.6)shake=.07;[[1.9,-4,20,-9],[2.3,4,22,-9],[2.8,-1.5,23,-10],[3.2,4.5,19,-9]].forEach((f,i)=>fw(t-f[0],i+1,...f.slice(1)));const q=ss(t/4);look(V(1.6-q*1.6,13.1+q*.3,11.5-q*3),V(0,12.9+q*.7,-3),56);focus=V(0,10,0);flash=.35*Math.sin(seg(t,1.15,1.7)*3.14)}});
// 9 finale
shot(31.5,36,g=>{const G=gate(g);return t=>{G(1,[1,1]);const j=i=>Math.abs(Math.sin(t*5.2+i*1.57));const ask=sg(t,1.5,1.9);[A,B].forEach((d,i)=>{const s=i?1:-1,y=j(i)*.75*(1-ask);pose(d,{x:s*.95,z:2.6,y:10.03+y,m:ask<1?'cheer':'idle',ph:t*5,ry:-s*.18,face:'smile',cape:.15,sq:ask<1&&y<.1?.1:0,look:[-s*.3*(1-ask),0],hands:ask>=1?(i?[[-.5,1.0+.05*Math.sin(t*8),.45],[.66,.66,.05]]:[[-.72,1.55+.18*Math.sin(t*12),.25],[.5,1.0+.05*Math.sin(t*8),.45]]):null})});
for(let i=0;i<190;i++){const q=(R(i)+t*.24)%1;cube((R(i+3)-.5)*9+Math.sin(t*2+i)*.3,18-q*9,(R(i+6)-.5)*7+1,.14,PAL[i%6],t*5+i)}for(let i=0;i<9;i++)fw((t+1-i*.5),i+2,(R(i+2)-.5)*13,17+R(i+5)*5,-10);
const q=ss(t/4.5);look(V(Math.sin(-.3+q*.5)*8.4,11.9,2.6+Math.cos(-.3+q*.5)*8.4),V(0,12.2,1.5),50);focus=V(0,10,2)}});
// 2D
const out=document.createElement('canvas');out.width=W;out.height=H;document.body.append(out);const g2=out.getContext('2d');const sc=W/1080;
function txt(s,x,y,f,c,o=.2){g2.font=`900 ${f}px Rubik`;g2.textAlign='center';g2.textBaseline='middle';g2.lineJoin='round';g2.lineWidth=f*o;g2.strokeStyle='#1d1147';g2.strokeText(s,x,y+f*.05);g2.strokeText(s,x,y);g2.fillStyle=c;g2.fillText(s,x,y)}
function pop(s,x,y,f,c,k,r=0){g2.save();g2.translate(x,y);g2.rotate(r);g2.scale(k,k);txt(s,0,0,f,c);g2.restore()}
function card(s,x,y,w,h,c,k){g2.save();g2.translate(x,y);g2.scale(k,k);g2.fillStyle='#1d1147';g2.beginPath();g2.roundRect(-w/2-10,-h/2-4,w+20,h+24,44);g2.fill();g2.fillStyle=c;g2.beginPath();g2.roundRect(-w/2,-h/2,w,h,36);g2.fill();txt(s,0,0,62,'#fff',.16);g2.restore()}
// subtitles: chunks of up to 3 words
const CH=[];window.VO.L.forEach((s,i)=>{const w=s.split(' '),tot=s.length+1;let p=0,c=[];w.forEach((q,j)=>{c.push(q);const e=/[.,!?]$/.test(q);if(c.length==3||c.join(' ').length>13||e||j==w.length-1){const n=c.join(' ').length+1;CH.push({a:VO.S[i]+p/tot*VO.D[i],b:VO.S[i]+(p+n)/tot*VO.D[i],w:c.slice()});p+=n;c=[]}})});
CH.forEach((c,i)=>{const n=CH[i+1];c.e=n&&n.a-c.b<.1?n.a:c.b+.25});
function subs(t){const c=CH.find(c=>t>=c.a&&t<c.e);if(!c)return;const k=.75+.25*back(seg(t,c.a,c.a+.14));let f=98;const s=c.w.join(' ').toUpperCase().replace(/[,.]/g,'');g2.font=`900 ${f}px Rubik`;const w=g2.measureText(s).width;if(w>920)f*=920/w;pop(s,540,1400,f,CH.indexOf(c)%2?'#ffe14d':'#ffffff',k)}
window.frame=t=>{T=t;ic=0;shake=0;flash=0;[A,B,...X].forEach(d=>d.g.visible=false);SH.forEach(s=>s.g.visible=t>=s.a&&t<s.b);const s=SH.find(s=>t>=s.a&&t<s.b)||SH.at(-1);s.g.visible=true;s.f(t-s.a);
inst.count=ic;inst.instanceMatrix.needsUpdate=true;if(inst.instanceColor)inst.instanceColor.needsUpdate=true;lava.material.uniforms.t.value=t*2;cam.position.x+=Math.sin(t*71)*shake;cam.position.y+=Math.cos(t*83)*shake;cam.updateProjectionMatrix();sun.position.copy(focus).add(V(9,22,12));sun.target.position.copy(focus);gl.render(S,cam);
g2.setTransform(1,0,0,1,0,0);g2.drawImage(gl.domElement,0,0,W,H);g2.setTransform(sc,0,0,sc,0,0);
if(flash>0){g2.fillStyle=`rgba(255,255,230,${flash})`;g2.fillRect(0,0,1080,1920)}
if(t>=10&&t<13){const u=t-11.4;if(u>0)pop('ПОПЫТКА 2',540,330,92,'#fff',back(u/.2))}
if(t>=13&&t<16.5){const u=t-13,n=u<1.95?Math.round(2+(u/1.95)**2*98):101;pop('ПОПЫТКА '+n,540,330,n==101?112:92,n==101?'#8dff4d':'#fff',n==101?.6+.4*back((u-1.95)/.25):1+.04*Math.sin(u*40),n==101?0:Math.sin(u*30)*.02)}
if(t>=33.6){const u=t-33.6;card('ПОМОЧЬ',290,420,440,150,'#14b8a6',back(u/.25));if(u>1.0)card('ФИНИШ',790,420,440,150,'#8b3dff',back((u-1.0)/.25));}
if(t>=34.9)pop('ПИШИ В КОММЕНТАХ',540,1560,66,'#8dff4d',back((t-34.9)/.25));
subs(t);return out};
window.grab=t=>frame(t).toDataURL('image/jpeg',.95).slice(23);
document.fonts.ready.then(()=>window.ok=1);
