import * as THREE from 'three';
import {clamp,lerp,inv,ease,easeOut,backOut,mix3,rng} from './util.js';
import {Rig,walk} from './rig.js';
import {buildWorld,LAVA,GAP} from './world.js';
import {drawUI,drawCover,setLevel} from './ui.js';
import {makeLevel2} from './level2.js';
import {makeLevel3} from './level3.js';
const LEVEL=+new URLSearchParams(location.search).get('level')||1;setLevel(LEVEL);
export const FPS=30,DUR=33.5;
await Promise.all([document.fonts.load('40px Lucky'),document.fonts.load('800 40px Mont')]);
const PI=Math.PI,WID=1080,HEI=1920;
const gl=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
gl.setSize(WID,HEI,false);gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;gl.toneMapping=THREE.NeutralToneMapping;
const scene=new THREE.Scene();scene.fog=new THREE.Fog('#b8ebff',45,190);
const cam=new THREE.PerspectiveCamera(55,WID/HEI,.1,700);
const hemi=new THREE.HemisphereLight('#dff1ff','#ff9a55',1.5),sun=new THREE.DirectionalLight('#fff3da',2.9);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:130});sun.shadow.bias=-.0006;sun.shadow.normalBias=.04;
const glow=new THREE.PointLight('#ffa04a',0,40,1.2);glow.position.set(0,LAVA+3,-10);
const rim=new THREE.DirectionalLight('#8fb4ff',0);rim.position.set(-10,12,-20);
scene.add(hemi,sun,sun.target,glow,rim);
const moon=new THREE.Mesh(new THREE.BoxGeometry(17,17,17),new THREE.MeshBasicMaterial({color:'#fdf6d8',fog:false}));scene.add(moon);
const W=buildWorld(scene,LEVEL);
const noobs=Array.from({length:14},()=>new Rig('noob')),pro=new Rig('pro');noobs.concat(pro).forEach(r=>scene.add(r.root));
// rocket prop
const rocket=new THREE.Group();{const a=new THREE.Mesh(new THREE.CylinderGeometry(.6,.6,2.6,16),new THREE.MeshStandardMaterial({color:'#f5f5ff',roughness:.3})),b=new THREE.Mesh(new THREE.ConeGeometry(.62,1.1,16),new THREE.MeshStandardMaterial({color:'#ee2746'}));b.position.y=1.85;rocket.add(a,b);for(let i=0;i<3;i++){const f=new THREE.Mesh(new THREE.BoxGeometry(.12,1,.9),b.material);f.position.set(Math.sin(i*2.1)*.8,-1.1,Math.cos(i*2.1)*.8);f.rotation.y=i*2.1;rocket.add(f)}scene.add(rocket)}

const ball=(p,v,g,t)=>[p[0]+v[0]*t,p[1]+v[1]*t-.5*g*t*t,p[2]+v[2]*t];
const COL=['#1277d6','#ffce1f','#ffce1f','#7cc32f','#7cc32f','#ffce1f'];
// six parts pop out of the lava, then bob on the surface
function burst(t,t0,p,seed=1,life=9){
  const a=t-t0;if(a<0||a>life)return;const R=rng(seed*77);
  for(let i=0;i<6;i++){const an=i/6*6.28+R(),v=[Math.cos(an)*(2+R()*3),11+R()*5,Math.sin(an)*(2+R()*3)],T=2*v[1]/26;
    let q=ball([p[0],LAVA+.4,p[2]],v,26,Math.min(a,T));const r=Math.min(a,T)*(3+R()*6);
    if(a>T)q[1]=LAVA+.15+Math.sin(a*2.4+i)*.14;
    W.lit.add(q,i?i===5?[1.2,1.2,1.2]:[1,2,1]:[2,2,1],COL[i],[r,r*.6,a>T?r*.4+Math.sin(a*2+i)*.1:r*.4]);}
  if(a<1.3)for(let i=0;i<46;i++){const an=R()*6.28,s=R()*8,v=[Math.cos(an)*s,8+R()*17,Math.sin(an)*s],q=ball([p[0],LAVA,p[2]],v,30,a);if(q[1]>LAVA-.3)W.glow.add(q,(.16+R()*.5)*(1-a/1.6),R()<.5?'#ffd84a':'#ff7a1a',[a*6,a*4,0])}
  if(a<.5)for(let i=0;i<26;i++){const an=i/26*6.28,r=1+easeOut(a/.5)*7;W.glow.add([p[0]+Math.cos(an)*r,LAVA+.25,p[2]+Math.sin(an)*r],.55*(1-a/.5),'#fff1b0',[0,an,0])}
}
function puff(t,t0,p,n=12,c='#ffffff',sp=5){const a=t-t0;if(a<0||a>.6)return;const R=rng((t0*100)|0);for(let i=0;i<n;i++){const an=i/n*6.28+R();const r=.5+easeOut(a/.6)*sp*(.3+R()*.4);W.lit.add([p[0]+Math.cos(an)*r,p[1]+.2+a*2*R(),p[2]+Math.sin(an)*r],(.2+R()*.4)*(1-a/.6),c,[a*5,an,0])}}
function confetti(t,t0,p,n=170,s0=3){const a=t-t0;if(a<0||a>4)return;const R=rng(s0);const C=['#ff4f8b','#3fb8ff','#ffd23e','#7cf06a','#a56bff','#fff'];
  for(let i=0;i<n;i++){const side=i%2?1:-1,v=[side*(-2-R()*7),15+R()*13,(R()-.5)*9],k=1-Math.exp(-a*1.5),q=[p[0]+side*6+v[0]*k/1.5*1.6,p[1]+v[1]*k/1.5-a*a*.9-a*2.1,p[2]+v[2]*k/1.5];if(q[1]<.1&&q[2]<-GAP)q[1]=.16;W.glow.add(q,[.42,.05,.26],C[i%6],[a*(3+R()*6)+i,a*4*R(),i])}}
const jumpPose=(t,amp=1)=>({la:2.7+Math.sin(t*20)*.18*amp,ra:2.7-Math.sin(t*20)*.18*amp,lo:.25,ro:.25,ll:.55+Math.sin(t*15)*.3*amp,rl:-.45-Math.sin(t*15)*.3*amp});
// hop through a list of [z,y] points
function hops(t,t0,d,pts,h=2.3){
  const n=pts.length-1,u=clamp((t-t0)/d,0,n-.0001),i=u|0,k=u-i,done=t>=t0+d*n;
  const a=pts[i],b=pts[i+1],air=done?0:Math.sin(k*PI);
  const z=done?pts[n][0]:lerp(a[0],b[0],k),y=done?pts[n][1]:lerp(a[1],b[1],ease(k))+h*4*k*(1-k);
  const land=t>t0&&k<.22&&i>0&&!done?1-k/.22:0;
  return{pos:[0,y,z],air,i,k,done,sq:1-.18*land+air*.06,land:pts.slice(1).map((p,j)=>[t0+d*(j+1),p])};
}
const top=z=>W.topAt(0,z);
export const EV=[];  // (documentation of sync points lives in audio.py)
const look=(p,q,f)=>({p,q,f});
const shake=(t,t0,a,d=.45)=>{const k=t-t0;if(k<0||k>d)return[0,0];const s=a*Math.pow(1-k/d,2);return[Math.sin(k*71)*s,Math.cos(k*93)*s]};

// ================= STORY =================
// Opening jump is also where the last shot ends, so the Short loops.
const J={p:[0,0,.6],v:[0,13,-11],g:30};
const camA=t=>look([lerp(1.9,1.5,ease(inv(0,2.5,t))),lerp(8.2,9.4,ease(inv(0,2.5,t))),lerp(13,8.5,ease(inv(0,2.5,t)))],[lerp(0,0,t),lerp(-.9,-4.6,ease(inv(0,1.4,t))),lerp(-15,-15,t)],62);
const cheer=t=>({la:2.7,ra:2.7,lo:.3+Math.sin(t*14)*.2,ro:.3+Math.sin(t*14)*.2});
function story(t,S){
  const N=noobs[0],cut=(a,b)=>t>=a&&t<b;let c,sh=[0,0];
  if(cut(0,2.5)){ // 1. the jump nobody makes
    if(t<1.42)N.set({pos:ball(J.p,J.v,J.g,t),yaw:PI,...jumpPose(t),face:'happy',pitch:inv(.6,1.4,t)*.9});
    burst(t,1.42,[0,0,-15],1);sh=shake(t,1.42,.35);c=camA(t);
    pro.set({pos:[5.3,0,1.9],yaw:PI,la:.1,ra:.1,hy:-.3*inv(1.4,1.8,t)});
  }
  else if(cut(2.5,6)){ // 2. the pro
    const a=t-2.5,pop=backOut(inv(0,.35,a));
    const mad=t>4.35;
    N.set({pos:[-2.1,(mad&&t<4.7)?Math.sin(inv(4.35,4.7,t)*PI)*.7:0,3],yaw:PI-(mad?0:.15),scale:Math.max(.01,pop),hy:mad?lerp(-.55,0,inv(4.9,5.3,t)):-.55*inv(.4,.7,a),hp:mad?0:.1,la:mad?2.5*backOut(inv(4.4,4.75,t)):.05,lo:mad?.25:.05,face:mad?'determined':t>3.3?'sad':'smile'});
    const lol=Math.sin(t*26)*inv(3,3.15,t)*(1-inv(4.1,4.3,t));
    pro.set({pos:[2.1,0,3],yaw:PI+.18,hy:.55,hp:-.12*Math.abs(lol)-.05,hr:lol*.06,la:1.15,ra:1.15,lo:-.75,ro:-.75,face:'smug',sq:1+lol*.02,cape:.18+Math.sin(t*3)*.07});
    const k=ease(inv(2.5,6,t));c=look([lerp(-1.2,.6,k),lerp(4.6,4.3,k),lerp(-9.6,-8.4,k)],[0,4.3,3],47);
    if(a<.5)for(let i=0;i<20;i++){const an=i*.9+a*7;W.glow.add([-2.1+Math.cos(an)*1.9*(1-a),a*12*((i%5)/5+.2),3+Math.sin(an)*1.9*(1-a)],.22*(1-a*2),'#58d7ff',[a,an,0])}
  }
  else if(cut(6,6.95)){ // 3a. cannonball
    const a=t-6,p=ball([0,0,1],[2,16,-9.5],34,a);
    N.set({pos:p,yaw:PI-.3,pitch:a*13,la:1.9,ra:1.9,ll:2.1,rl:2.1,lo:-.2,ro:-.2,hp:.5,face:'closed'});
    pro.set({pos:[4.6,0,2],yaw:PI,hy:0,la:1.15,ra:1.15,lo:-.75,ro:-.75,face:'smug'});
    c=look([5.5,2.6,-15.5],[lerp(.5,1.5,a),lerp(2.6,1,a),-2],58);
  }
  else if(cut(6.95,8.1)){ // 3b. flapping... hovering... gone
    const a=t-6.95,hang=inv(0,.62,a),f=a<.62?[0,2.2+Math.sin(a*22)*.25,-1.5-hang*3.6]:[0,2.2-.5*70*(a-.62)**2,-5.1];
    N.set({pos:f,yaw:PI*.5+.45,la:0,ra:0,lo:1.5+(a<.62?Math.sin(a*52)*.9:1.2),ro:1.5+(a<.62?Math.sin(a*52)*.9:1.2),ll:.2,rl:-.2,face:a<.4?'happy':'shock',hy:a>.4?.3:0,sq:a>.68?1.25:1});
    c=look([12.5,3.6,-7],[0,4.2,-3.9],54);
  }
  else if(cut(8.1,9.25)){ // 3c. rocket
    const a=t-8.1,y=a<.35?0:55*(a-.35)**2,z=1.2,j=a<.35?Math.sin(a*90)*.07:0;
    N.set({pos:[j,y,z],yaw:PI*1.08,la:a>.35?2.9:.3,ra:a>.35?2.9:.3,face:a<.3?'determined':'shock'});
    rocket.visible=a<.97;rocket.position.set(j,y+2.9,z+1.25);
    const fy=y+1.3;if(y<30)for(let i=0;i<34;i++){const R=rng(i+((t*30)|0)*50),u=R();W.glow.add([j+(R()-.5)*(.5+u),fy-u*3.6,z+1.25+(R()-.5)*(.5+u)],.5*(1-u)+.15,u<.35?'#fff3a0':'#ff8a1a',[i,i,0])}
    for(let i=0;i<30;i++){const R=rng(i),b=a-.3-R()*.3;if(b>0&&b<.8){const an=R()*6.28;W.lit.add([Math.cos(an)*(1+b*7),.4+b*2*R(),z-1+Math.sin(an)*(1+b*5)],(.4+R()*.7)*(1-b/.8),'#eef0f5',[b*3,an,0])}}
    if(a>.97)for(let i=0;i<60;i++){const R=rng(i),b=a-.97,th=R()*6.28,ph=Math.acos(2*R()-1),r=easeOut(inv(0,.3,b))*6;W.glow.add([r*Math.sin(ph)*Math.cos(th),21+r*Math.cos(ph),z+r*Math.sin(ph)*Math.sin(th)*.5],.55*(1-b*3),['#ffd23e','#ff4f8b','#3fb8ff','#7cf06a'][i%4],[i,0,i])}
    sh=shake(t,8.45,.12,.5);if(a>.97)N.hide();
    pro.set({pos:[4.3,0,3.4],yaw:PI+.2,hp:a>.4?-.6*inv(.4,.6,a):0,hy:.5-.4*inv(.3,.5,a),la:1.15,ra:1.15,lo:-.75,ro:-.75,face:a>.5?'shock':'smug'});
    const k=ease(inv(.35,.85,a));c=look([1.2,lerp(3,1.4,k),-10.5],[1.3,lerp(3.6,16,k),2],60);
  }
  else if(cut(9.25,10.2)){ // 3d. face-plant into the wall
    const a=t-9.25,h=.3,splat=a>h,z=splat?-25.35:lerp(-12,-25.35,a/h),y=splat?-5.6-Math.max(0,a-.55)**2*26:lerp(0,-5.6,(a/h)**2);
    N.set({pos:[0,y,z],yaw:PI,la:splat?2.6:2.7,ra:splat?2.6:2.7,lo:splat?.8:.2,ro:splat?.8:.2,llo:splat?.6:0,rlo:splat?.6:0,ll:splat?0:.5,rl:splat?0:-.4,sq:1,face:'dead'});
    if(splat)N.root.scale.z=lerp(.45,.8,inv(h,.6,a));
    puff(t,9.55,[0,-3.4,-25.4],14,'#d5d8e6',5);sh=shake(t,9.55,.4);
    c=look([5.5,-.3,-12.5],[0,-3.4,-26],56);
  }
  else if(cut(10.2,11.5)){ // 3e. machine-gun of fails
    const a=t-10.2;c=look([11.5,8.5,-23],[.3,.3,-5],62);
    for(let i=0;i<13;i++){const s=i*.1-.25,b=a-s;if(b<0)continue;const R=rng(i+5),v=[(R()-.5)*7,12+R()*4,-8.5-R()*6];const p=ball([0,0,1],v,30,b);
      const T=(v[1]+Math.sqrt(v[1]**2+60*12))/30;if(b<T)noobs[i].set({pos:p,yaw:PI+(R()-.5),pitch:b*(R()-.4)*10,roll:b*(R()-.5)*6,...jumpPose(t+i),face:['happy','shock','determined','closed'][i%4]});else burst(t,t-b+T,[p[0],0,1+v[2]*T],i+3)}
    pro.set({pos:[4.6,0,2],yaw:PI+.2,hy:Math.sin(t*9)*.3,la:1.15,ra:1.15,lo:-.75,ro:-.75,face:'shock'});
    W.heap(.10*inv(0,1.3,a));
  }
  else if(cut(11.5,15.5)){ // 4. night, fail 99
    const up=ease(inv(13.9,14.25,t));
    N.set({yaw:PI,pos:[-1.2,-1.9,.55],ll:1.45,rl:1.45+Math.sin(t*2)*.08,la:.45,ra:.45,lo:.12,ro:.12,hp:lerp(.5,-.08,up),hy:lerp(.1,-.12,up),face:up>.5?'determined':'sad',pitch:lerp(.1,0,up)});
    const go=inv(13.25,15.5,t),wk=go>0?walk(t,.65):{};
    pro.set({pos:[2.6+go*1.3,0,3.4+go*9],yaw:lerp(PI+.35,PI*2,ease(inv(13,13.35,t))),hy:go>0?0:.3,hp:.12,la:.1,ra:.1,...wk,face:'smug',cape:.25+go*.2});
    const k=ease(inv(11.5,15.5,t));c=look([lerp(3.6,1.6,k),lerp(2.6,2,k),lerp(-10.5,-8.2,k)],[lerp(.5,-.5,k),lerp(3.3,2.9,k),2],50);
  }
  else if(cut(15.5,17)){ // 5a. slow-mo leap past the moon
    const a=(t-15.5)*.46,p=ball([0,0,.3],[0,14.5,-9],30,a);
    N.set({pos:p,yaw:PI,...jumpPose(t*.5,.5),face:'determined',pitch:lerp(-.15,.35,inv(15.6,17,t))});
    c=look([9.6,p[1]*.4-1.2,-8.5],[0,p[1]*.7+3.5,p[2]*.75-.3],49);
  }
  else if(cut(17,18)){ // 5b. falling toward camera
    const a=t-17,y=lerp(6,-7.2,a*a*.75+a*.25);
    N.set({pos:[Math.sin(t*5)*.15,y,-10],yaw:PI*.9,pitch:1.25,roll:Math.sin(t*4)*.15,la:2.2,ra:2.4,lo:1,ro:1,ll:-.3,rl:.3,llo:.3,rlo:.3,face:'closed'});
    for(let i=0;i<34;i++){const R=rng(i+40),u=(R()+a*(2+R()))%1,an=R()*6.28;W.glow.add([Math.cos(an)*(3+R()*4),-9+u*24,-10+Math.sin(an)*(3+R()*3)],[.05,1.6,.05],'#8fa4ff')}
    c=look([.8,-10.6,-13.5],[0,y+2.4,-10.2],68);
  }
  else if(cut(18,23)){ // 6. thud... alive... reveal
    W.heap(1);const y0=top(-10),sit=ease(inv(18.9,19.2,t)),std=ease(inv(20.0,20.5,t));
    const peek=t<18.95;
    const pose=std>0?{pos:[0,y0,-10],yaw:lerp(.55,.55+PI,ease(inv(20.7,21.5,t))),hy:Math.sin((t-20.4)*5)*.6*(1-inv(21,21.4,t)),hp:.3*(1-inv(20.9,21.3,t)),la:.15,ra:.15,lo:.3,ro:.3,face:t>21.2?'happy':'shock'}
      :{pos:[0,y0-1.75*1,-10],yaw:.55,ll:1.5,rl:1.5,llo:.15,rlo:.15,la:peek?2.2:lerp(2.2,.3,sit),ra:peek?2.2:lerp(2.2,.3,sit),lo:.05+.15*sit,ro:.05+.15*sit,hp:peek?.35:lerp(.35,0,sit),hy:t>19.3?Math.sin((t-19.3)*6)*.5:0,face:t<18.62?'closed':peek?'peek':'shock'};
    N.set(pose);puff(t,18.02,[0,y0,-10],16,'#cfd3e2',6);
    const k=ease(inv(19.75,22.1,t)),k2=ease(inv(22,23,t));
    c=look(mix3([2.6,y0+3.6,-3.6],[9.5-k2*.6,10.5-k2*.3,13.5],k),mix3([0,y0+2.7,-10],[0,-3.2,-15.5],k),lerp(44,58,k));
    if(t>21.2)for(let i=0;i<46;i++){const R=rng(i+8),b=(t-21.2)*(.5+R()*.6)-R()*.6;if(b>0)W.glow.add([(R()-.5)*9,lerp(-5,-1,i/46)+b*3.5,-i/46*26],.2*Math.max(0,1-b/1.9),'#ffe27a',[b*3,i,0])}
  }
  else if(cut(23,25)){ // 7a. across his own fails
    W.heap(1);const P=[[-10,top(-10)],[-14,top(-14)],[-18,top(-18)],[-22,top(-22)],[-28.5,0]],h=hops(t,23,.5,P);
    N.set({pos:h.pos,yaw:PI,...(h.air>.1?jumpPose(t,.6):walk(t)),face:'happy',sq:h.sq});
    for(const[tt,p]of h.land)puff(t,tt,[0,p[1],p[0]],9,'#ffe9a8',4);
    const z=lerp(-10,-27,ease(inv(22.9,25.1,t)));c=look([10.5,lerp(1.6,4.6,inv(23,25,t)),z-8.5],[0,lerp(-.3,3.2,inv(23,25,t)),z],56);
  }
  else if(cut(25,26.5)){ // 7b. trophy
    W.heap(1);S.held=true;const b=Math.abs(Math.sin((t-25)*PI*2))*1.1;
    N.set({pos:[0,1.6+b,-GAP-9],yaw:Math.sin(t*3)*.15,la:3.0,ra:3.0,lo:-.1,ro:-.1,ll:b*.4,rl:-b*.3,face:'happy',sq:1-.1*(b<.2?1:0)});
    S.trophyPos=[0,1.6+b+5.55,-GAP-9];confetti(t,25,[0,1,-GAP-9]);
    c=look([lerp(-2.5,2,ease(inv(25,26.5,t))),2.6,-21.5],[0,7.2,-GAP-9],60);
  }
  else if(cut(26.5,27.7)){ // 8a. the pro's face
    W.heap(1);const a=t-26.5,g=ease(inv(.1,.3,a));
    pro.set({pos:[0,0,1.6],yaw:PI,face:'shock',shades:g,crown:backOut(inv(.1,.4,a)),hp:.05,hy:Math.sin(a*28)*.05*(a>.3?1:0),la:1.9*g,ra:1.9*g,lo:-.35*g,ro:-.35*g,sq:1+.1*Math.sin(inv(.1,.35,a)*PI)});
    c=look([lerp(.9,.5,a),4.5,lerp(-7.4,-5.9,ease(inv(0,1.2,a)))],[0,4.7,1.6],46);
  }
  else if(cut(27.7,28.8)){ // 8b. invitation
    W.heap(1);const a=t-27.7;S.held=true;S.trophyPos=[1.9,2.3,-GAP-2.2];S.trophyScale=.55;
    N.set({pos:[0,0,-GAP-2.6],yaw:-.05,ra:2.7,ro:.35+Math.sin(a*17)*.35,la:1.0,lo:.05,hr:.1,face:'happy',sq:1+Math.sin(a*17)*.015});
    confetti(t,25,[0,1,-GAP-9]);
    c=look([-.9,3.4,lerp(-17,-18,ease(inv(0,1.1,a)))],[.2,4.1,-GAP-3],49);
  }
  else if(cut(28.8,30.5)){ // 8c. the pro crosses; high-five
    W.heap(1);S.held=true;S.trophyPos=[-1.6,2.3,-28.2];S.trophyScale=.55;
    const P=[[0,0],[-5,top(-5)],[-10,top(-10)],[-15,top(-15)],[-20,top(-20)],[-27,0]],h=hops(t,28.85,.2,P,1.6),hi=backOut(inv(29.95,30.1,t));
    const j=Math.sin(inv(30.02,30.45,t)*PI)*1.5;
    N.set({pos:[-1.6,j,-28.6],yaw:lerp(0,PI*.5,ease(inv(29.75,29.95,t))),ra:.8,la:lerp(2.4,2.5,hi),lo:.3*(1-hi),face:'happy',hy:0});
    pro.set({pos:[1.6*inv(28.9,29.9,t),h.pos[1]+j,h.pos[2]-1.6*inv(29.6,29.95,t)],yaw:lerp(PI,PI*1.5,ease(inv(29.75,29.95,t))),...(h.done?{ra:2.5,la:.3}:h.air>.1?jumpPose(t,.6):walk(t)),face:'happy',shades:0,crown:.6,sq:h.sq,cape:.5});
    for(const[tt,p]of h.land)puff(t,tt,[0,p[1],p[0]],7,'#ffe9a8',4);
    if(t>30.02)for(let i=0;i<30;i++){const R=rng(i),b=t-30.02,an=R()*6.28,r=easeOut(inv(0,.4,b))*5*(.4+R());W.glow.add([Math.cos(an)*r,5+j+Math.sin(an)*r,-28.4],.4*(1-b*2.1),i%2?'#fff':'#ffd23e',[0,0,an])}
    const k=ease(inv(28.9,29.9,t));c=look(mix3([5.2,6.4,-37],[4.2,3.6,-39],k),mix3([-.2,0,-16],[0,5.1,-28.4],k),lerp(58,50,k));
  }
  else { // 9. level 2 -> loops into shot 1
    W.heap(0);const a=t-30.5,run=Math.max(0,t-32.3),z=Math.max(.6,lerp(13.8,13.8,0)-11*run);
    // finishes exactly at shot 1's take-off point
    N.set({pos:[0,run>0?Math.abs(Math.sin(t*13))*.12:0,z],yaw:PI,...(run>0?walk(t,1.05,13):{la:t>31.5?2.6*backOut(inv(31.5,31.8,t)):.05,lo:.2}),hy:run>0?0:.35*Math.sin(a*2.4),face:'happy'});
    pro.set({pos:[5.3,0,lerp(9,1.9,ease(inv(31,32.2,t)))],yaw:PI,...(t<32.2&&t>31?walk(t,.8):cheer(t)),crown:.6,cape:.3});
    const k=ease(inv(31.5,33.45,t)),q=camA(0);c=look(mix3([3.2,7.6,25],q.p,k),mix3([0,3,-14],q.q,k),62);
  }
  c.p[0]+=sh[0];c.p[1]+=sh[1];return c;
}

const L2=LEVEL>1?{2:makeLevel2,3:makeLevel3}[LEVEL]({THREE,rocket,W,noobs,pro,jumpPose,hops,puff,confetti,shake,look,camA,cheer,ball}):null;
// Cover: noob on the bridge of his own fails, trophy behind him
function coverShot(){
  W.heap(1);const y=top(-7.5);
  noobs[0].set({pos:[-1.1,y,-7.5],yaw:.12,la:2.75,ra:2.75,lo:.5,ro:.5,face:'shock',hr:.07,hp:-.05});
  return look([.6,y+6.6,3.2],[.25,y+3.3,-9],60);
}
window.coverPNG=()=>{window.COVER=true;window.renderFrame(31*FPS);window.COVER=false;return out.toDataURL('image/png')};
const out=document.getElementById('out'),g=out.getContext('2d'),tmp=document.createElement('canvas');tmp.width=135;tmp.height=240;const tg=tmp.getContext('2d',{willReadFrequently:false});
const hor=new THREE.Color();
window.renderFrame=f=>{
  const t=f/FPS;noobs.forEach(n=>n.hide());pro.hide();rocket.visible=false;W.heap(0);W.lit.reset();W.glow.reset();
  const S={held:false,trophyPos:[LEVEL===2?3.6:0,1.6+Math.sin(t*2.2)*.25+.3,-GAP-9],trophyScale:1};
  const c=L2?(window.COVER?L2.cover(S):L2.story(t,S)):window.COVER?coverShot():story(t,S);
  // time of day
  let night=t>=11.5&&t<23?1-ease(inv(20.2,22.4,t)):0;let dawn=t>=20.2&&t<30.5?ease(inv(20.2,22.4,t)):0;
  if(L2){night=0;dawn=c.dusk||0}
  W.sky.uniforms.night.value=night;W.sky.uniforms.dawn.value=dawn;W.sky.uniforms.t.value=t;W.lava.uniforms.t.value=t;
  const mixc=(d,n,w)=>new THREE.Color(d).lerp(new THREE.Color(w),dawn).lerp(new THREE.Color(n),night);
  const H=LEVEL===3?mixc('#c9f6ff','#4d2b6b','#ffd9a0'):L2?mixc('#ffc4e6','#4d2b6b','#ffb07a'):mixc('#b8ebff','#4d2b6b','#ffbe78');scene.fog.color.copy(H);W.lava.uniforms.hor.value.copy(H).convertLinearToSRGB();
  hemi.color.copy(mixc('#dff1ff','#5a6cc8','#ffe6cc'));hemi.groundColor.copy(mixc('#ffab70','#c98a62','#ffb07a'));if(LEVEL===3)hemi.groundColor.set('#e2eee4');hemi.intensity=lerp(1.55,1.15,night);
  sun.color.copy(mixc('#fff3da','#a9bcff','#ffd39a'));sun.intensity=lerp(2.8,1.5,night);glow.intensity=night*45;rim.intensity=night*1.3;
  W.cloudMat.color.copy(mixc('#ffffff','#4a4a85','#ffe0c8'));W.cloudMat.emissiveIntensity=lerp(.35,.06,night);
  const sz=t>=25&&t<30.5?-30:-10;sun.target.position.set(0,-2,sz);if(L2)sun.target.position.z=c.sz??-10;sun.position.set(18,34,L2?(c.sz??-10)+(c.front?20:-16):sz+(t>=2.5&&t<30.5&&!(t>=23&&t<25)&&!(t>=25&&t<26.5)&&!(t>=27.7&&t<28.8)?-16:20));
  moon.visible=night>.02;moon.rotation.set(0,0,.12);moon.position.set(-120,58,42);
  if(t>=11.5&&t<15.5)moon.position.set(-46,58,140);if(t>=18)moon.position.set(-40,90-inv(20,22,t)*20,-170);
  W.clouds.forEach((q,i)=>{q.position.y+=0;q.rotation.z=Math.sin(t*.3+i)*.01});
  if(W.fin&&!S.held)S.trophyPos=[W.fin.position.x,S.trophyPos[1]*W.fin.scale.y+W.fin.position.y,S.trophyPos[2]+W.fin.position.z];
  W.trophy.position.set(...S.trophyPos);W.trophy.scale.setScalar(S.trophyScale);W.trophy.rotation.y=S.held?Math.sin(t*3)*.2:t*1.6;
  W.beam.visible=!S.held;W.beam.material.uniforms.k.value=.85+.15*Math.sin(t*4);
  W.padGlow.material.color.set('#58d7ff').multiplyScalar(.8+.2*Math.sin(t*5));
  if(!L2)for(let i=0;i<70;i++){const R=rng(i+300),u=(R()+t*(.1+R()*.12))%1;W.glow.add([(R()-.5)*26+Math.sin(t+i)*.6,LAVA+u*15,8-R()*44],.17*(1-u),'#ffae3a',[t+i,i,0])}
  W.lit.end();W.glow.end();
  cam.fov=c.f;cam.position.set(...c.p);cam.lookAt(...c.q);cam.updateProjectionMatrix();cam.updateMatrixWorld();W.skyMesh.position.copy(cam.position);
  gl.render(scene,cam);
  g.globalCompositeOperation='source-over';g.globalAlpha=1;g.filter='none';g.drawImage(gl.domElement,0,0);
  // bloom: bright pass on a tiny copy, blurred back up
  tg.filter='brightness(.72) contrast(3.2)';tg.drawImage(gl.domElement,0,0,135,240);
  g.globalCompositeOperation='screen';g.globalAlpha=lerp(.20,.36,night);g.filter='blur(26px)';g.drawImage(tmp,0,0,WID,HEI);
  g.filter='none';g.globalAlpha=1;g.globalCompositeOperation='source-over';
  const v=g.createRadialGradient(540,960,700,540,960,1240);v.addColorStop(0,'rgba(0,0,20,0)');v.addColorStop(1,`rgba(0,0,20,${lerp(.22,.5,night)})`);g.fillStyle=v;g.fillRect(0,0,WID,HEI);
  const proj=r=>{if(!r.root.visible)return null;const p=r.headPos().add(new THREE.Vector3(0,1.9,0)).project(cam);return p.z<1?[(p.x*.5+.5)*WID,(-.5*p.y+.5)*HEI]:null};
  if(window.COVER)return drawCover(g);
  drawUI(g,t,{noob:proj(noobs[0]),pro:proj(pro)});
};
window.frameJPG=f=>{window.renderFrame(f);return out.toDataURL('image/jpeg',.94)};
window.TOTAL=Math.round(DUR*FPS);window.ready=true;
if(!navigator.webdriver){const s=performance.now();const l=()=>{window.renderFrame(((performance.now()-s)/1000*FPS|0)%window.TOTAL);requestAnimationFrame(l)};l()}
