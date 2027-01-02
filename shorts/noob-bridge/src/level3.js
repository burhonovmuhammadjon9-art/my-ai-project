// LEVEL 3: the finish line is alive, and it runs away.
import {clamp,lerp,inv,ease,easeOut,backOut,mix3,rng} from './util.js';
import {walk,box,mat} from './rig.js';
import {LAVA} from './world.js';
const PI=Math.PI;
export function makeLevel3({THREE,rocket,W,noobs,pro,jumpPose,puff,confetti,shake,look,cheer,ball}){
  const N=noobs[0],folded={la:1.15,ra:1.15,lo:-.75,ro:-.75},UP=-.55;
  // pizza slice: a wedge with crust and pepperoni, held in the hand or free
  const slice=()=>{const g=new THREE.Group(),sh=new THREE.Shape();sh.moveTo(0,-1.3);sh.lineTo(.85,.7);sh.lineTo(-.85,.7);const ex=(m,d,z,s)=>{const o=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:false}),m);o.position.z=z;o.scale.set(s,s,1);o.castShadow=true;g.add(o)};
    ex(mat('#e09a45'),.16,-.1,1);ex(mat('#ffd24a'),.28,-.16,.9);const c=new THREE.Mesh(box(1.9,.42,.42,.16),mat('#c97b32'));c.position.y=.8;g.add(c);
    for(const[x,y]of[[-.28,.3],[.32,.15],[0,-.42]]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.42,12),mat('#d9302c'));p.rotation.x=PI/2;p.position.set(x,y,-.02);g.add(p)}return g};
  const pzN=slice(),pzP=slice(),free=slice();for(const[p,a]of[[pzN,N.la],[pzP,pro.ra]]){p.position.set(0,-2.1,.62);p.rotation.x=PI*.62;a.add(p)}W.fin.parent.add(free);
  const fin=(o={},f={})=>{const{x=0,y=0,z=0,sq=1,roll=0,yaw=0}=o;W.fin.position.set(x,y,z);W.fin.scale.set(1/Math.sqrt(sq),sq,1);W.fin.rotation.set(0,yaw,roll);W.finFace(f)};
  const cam0=look([0,8,14.2],[0,.1,-15],62);
  const X=[-3,3.2];
  function splash(t,t0,x,z,s=1,n=44){const a=t-t0;if(a<0||a>1.3)return;const R=rng((t0*997)|0);
    for(let i=0;i<n;i++){const an=R()*6.28,v=R()*7*s,q=ball([x,LAVA,z],[Math.cos(an)*v,(7+R()*17)*Math.sqrt(s),Math.sin(an)*v],30,a);if(q[1]>LAVA-.3)W.glow.add(q,(.18+R()*.5)*(1-a/1.5)*s,R()<.45?'#ffffff':'#7fe6ff',[a*6,a*4,0])}
    if(a<.6)for(let i=0;i<28;i++){const an=i/28*6.28,r=1+easeOut(a/.6)*7*s;W.glow.add([x+Math.cos(an)*r,LAVA+.25,z+Math.sin(an)*r],.6*(1-a/.6),'#ffffff',[0,an,0])}}
  const respawn=(t,t0,x,z)=>{const a=t-t0;if(a<0||a>.5)return;for(let i=0;i<20;i++){const an=i*.9+a*7;W.glow.add([x+Math.cos(an)*1.9*(1-a),a*12*((i%5)/5+.2),z+Math.sin(an)*1.9*(1-a)],.22*(1-a*2),'#58d7ff',[a,an,0])}};
  const heart=(p,s)=>{for(const[x,y]of[[-1,1],[1,1],[-2,0],[-1,0],[0,0],[1,0],[2,0],[-1,-1],[0,-1],[1,-1],[0,-2]])W.glow.add([p[0]+x*s,p[1]+y*s,p[2]],s*1.02,'#ff4f7e')};
  const boom=(t,t0,p)=>{const b=t-t0;if(b<0||b>.45)return;for(let i=0;i<70;i++){const R=rng(i),th=R()*6.28,ph=Math.acos(2*R()-1),r=easeOut(inv(0,.35,b))*9;W.glow.add([p[0]+r*Math.sin(ph)*Math.cos(th),p[1]+r*Math.cos(ph),p[2]+r*Math.sin(ph)*Math.sin(th)*.5],.9*(1-b*2.2),['#ffd23e','#ff4f8b','#fff','#7cf06a'][i%4],[i,0,i])}};
  function story(t,S){
    const cut=(a,b)=>t>=a&&t<b;let c,sh=[0,0];pzN.visible=pzP.visible=free.visible=false;
    if(cut(0,2.5)){ // it wakes up mid-jump and scoots
      for(const[r,x]of[[N,X[0]],[pro,X[1]]])if(t<1.42)r.set({pos:ball([x,0,.6],[0,13,-11],30,t),yaw:PI,...jumpPose(t+x),face:'happy',pitch:inv(.6,1.4,t)*.9,cape:.9});
      const k=ease(inv(.5,1.15,t));fin({z:-17*k,y:Math.sin(inv(.45,1.2,t)*PI)*3,sq:1+.12*Math.sin(inv(.3,.55,t)*PI)},t<.25?{open:0}:t<1.5?{open:1.12,mode:'shock',mouthW:.8,mouthH:1.1,py:-.3}:{open:.55,py:-.5,mouthW:1.2,mouthH:.3});
      for(const x of X)splash(t,1.42+(x>0?.05:0),x,-15);sh=shake(t,1.42,.3);const q=ease(inv(.2,1.5,t));c=look(mix3(cam0.p,[0,9.2,10.5],q),mix3(cam0.q,[0,-4.5,-17],q),62);c.front=1;
    }
    else if(cut(2.5,5.5)){
      const a=t-2.5,pop=Math.max(.01,backOut(inv(0,.35,a))),go=t>4.3;respawn(t,2.5,-2.1,3);respawn(t,2.5,2.1,3);fin({z:-17});
      pro.set({pos:[2.1,0,3],yaw:PI+.1,scale:pop,hy:go?.5:.35*Math.sin(a*3),face:'shock',shades:UP,la:go?.1:1.5*backOut(inv(2.8,3.1,t)),lo:go?.05:.35,ra:.1});
      N.set({pos:[-2.1,go?Math.abs(Math.sin((t-4.3)*9))*.7*(1-inv(5,5.4,t)):0,3],yaw:PI-.1,scale:pop,hy:go?0:-.5,la:go?2.6:.1,ra:go?2.6:.1,lo:.3,ro:.3,face:go?'determined':'shock'});
      const k=ease(inv(2.5,5.5,t));c=look([lerp(-.9,.5,k),4.7,lerp(-9.6,-8.5,k)],[0,4.5,3],48);c.sz=0;
    }
    else if(cut(5.5,6.7)){ // sidestep
      const a=t-5.5,d=easeOut(inv(.38,.72,a));
      if(a<.95)N.set({pos:ball([0,0,.6],[0,14,-20],34,a),yaw:PI,...jumpPose(t),face:'happy',pitch:inv(.4,.9,a)});splash(t,6.45,0,-19);
      fin({x:12*d,y:Math.sin(d*PI)*2.5,roll:-.12*Math.sin(d*PI)},a<.3?{open:1.1,mode:'shock',mouthH:.9,mouthW:.7}:{open:.6,px:-.8,py:-.3,brow:.18,mouthW:1.3,mouthH:.3});
      pro.set({pos:[-4.6,0,1.4],yaw:PI,...folded,hy:-.3*d});const k=ease(inv(.2,.9,a));c=look([lerp(0,1,k),8.4,12.5],[lerp(0,4.6,k),-1.6,-18],64);c.front=1;
    }
    else if(cut(6.7,8)){ // duck under the rocket
      const a=t-6.7,z=lerp(14,-95,inv(0,1.05,a)**1.3),y=5+a*2,dk=ease(inv(.2,.42,a))*(1-ease(inv(.85,1.1,a)));
      if(a<1.05){rocket.visible=true;rocket.scale.setScalar(1.7);rocket.rotation.set(-PI/2,0,0);rocket.position.set(0,y,z);
        N.set({pos:[0,y-1.2,z+1.3],yaw:PI,ll:1.2,rl:1.2,llo:.5,rlo:.5,la:1.5,ra:1.5,face:'happy'});pro.set({pos:[0,y-1.2,z-1.2],yaw:PI,ll:1.2,rl:1.2,llo:.5,rlo:.5,la:2.7,ra:2.7,lo:.4,ro:.4,face:'happy',cape:1.2});
        for(let i=0;i<40;i++){const R=rng(i+((t*30)|0)*50),u=R();W.glow.add([(R()-.5)*(.8+u*2),y+(R()-.5)*(.8+u*2),z+2.6+u*7],.8*(1-u)+.15,u<.35?'#fff3a0':'#ff8a1a',[i,i,0])}}
      boom(t,7.75,[0,8.5,-95]);fin({y:-7*dk,sq:1-.06*dk},{open:dk>.3?.8:1.1,mode:dk>.3?'n':'shock',py:dk>.3?.9:.2,mouthH:dk>.3?.25:1,mouthW:dk>.3?1.3:.8});splash(t,7.0,-6,-25,.8,24);splash(t,7.0,6,-25,.8,24);
      c=look([5.5,8.6,13.5],[.6,1.2,-22],62);c.front=1;
    }
    else if(cut(8,9.5)){ // dodge everything
      const a=t-8;fin({x:Math.sin(a*9)*8,y:Math.abs(Math.sin(a*9))*2.4,roll:-Math.cos(a*9)*.1},{open:.7,px:Math.cos(a*9)*.7,py:.3,mode:a>.9?'happy':'n',mouthW:1.3,mouthH:.3});
      for(let i=0;i<13;i++){const b=a-(i*.1-.3);if(b<0)continue;const R=rng(i+5),v=[(R()-.5)*9,12+R()*4,-13-R()*6],T=(v[1]+Math.sqrt(v[1]**2+60*12))/30,x0=(R()-.5)*9;if(b<T)noobs[i].set({pos:ball([x0,0,1],v,30,b),yaw:PI+(R()-.5),pitch:b*(R()-.3)*9,roll:b*(R()-.5)*6,...jumpPose(t+i),face:'shock'});else splash(t,t-b+T,x0+v[0]*T,1+v[2]*T,.7,20)}
      pro.set({pos:[5.6,0,2.2],yaw:PI,la:2.6,ra:2.6,lo:-.35,ro:-.35,face:'shock'});c=look([0,9.4,14],[0,-1.5,-18],66);c.front=1;
    }
    else if(cut(9.5,12.5)){ // give up. pizza?
      const pz=t>11.05,k0=backOut(inv(11.05,11.3,t));fin({z:-17});pzN.visible=pz;N.ra.add(pzN);const pant=Math.sin(t*9)*.03*(1-inv(11,11.3,t));
      N.set({pos:[-2,0,2.6],yaw:PI-.3*(pz?1:0),hp:pz?-.05:.45,hy:pz?-.25:0,ra:pz?1.6*k0:.15,ro:0,la:.1,face:pz?'smile':'sad',sq:1+pant});
      pro.set({pos:[2,0,2.6],yaw:PI+.3*inv(11.3,11.6,t),hp:.35*(1-inv(11.3,11.6,t)),hy:.35*inv(11.3,11.6,t),...(t<11.4?folded:{la:.1,ra:.1}),face:t>11.4?'happy':'sad',shades:UP,sq:1-pant,crown:.3});
      const k=ease(inv(9.5,12.5,t));c=look([lerp(.8,-.2,k),4.3,lerp(-9.2,-7.9,k)],[0,4.4,2.6],49);c.sz=0;
    }
    else if(cut(12.5,17)){ // not looking... it creeps closer
      const st=[[13.3,[-14,-8]],[13.9,[-3,-8]],[14.35,[1,2]],[14.8,[4,10]],[15.75,[6,16]],[16.25,[7,20.5]],[16.75,[7.4,23.2]]];let y=-15,z=-8,hopk=0;
      for(const[t0,[yy,zz]]of st){const k=inv(t0,t0+.3,t);if(k>0){const e=ease(k);y=lerp(y,yy,e);z=lerp(z,zz,e);if(k<1)hopk=Math.sin(k*PI)}}
      const peek=inv(15.05,15.2,t)*(1-inv(15.5,15.65,t));y+=hopk*1.1;
      fin({y,z,sq:1+hopk*.05},peek>.5?{open:.9,px:.95,py:.85,mouthW:.5,mouthH:.55}:{open:t<14.3?.75:1.05,py:-.45,px:Math.sin(t*2)*.2,mouthW:.7,mouthH:.3,mode:'sad',brow:-.2});
      N.la.add(pzN);const eat=q=>1.35+.95*Math.max(0,Math.sin(q));pzN.visible=pzP.visible=true;
      N.set({pos:[X[0]+.6,-1.72,4],yaw:.1,ll:1.5,rl:1.5,llo:.1,rlo:.1,la:eat(t*4.2),lo:-.32,ra:.3,hp:.05,hy:-.1+peek*1.15,face:peek>.4?'smug':Math.sin(t*4.2)>.3?'happy':'smile'});
      pro.set({pos:[X[1]-.6,-1.72,4],yaw:-.1,ll:1.5,rl:1.5,llo:.1,rlo:.1,ra:eat(t*4.2+2),ro:-.32,la:.3,face:'happy',shades:UP,hy:.15});
      const k=ease(inv(12.5,17,t));c=look([0,lerp(4.6,5.4,k),lerp(14.2,16.4,k)],[0,lerp(4.2,5.2,k),0],56);c.front=1;c.sz=-2;
    }
    else if(cut(17,20.5)){ // face to face
      const tn=ease(inv(17.2,17.5,t)),off=t>18.7,ex=backOut(inv(18.75,19.05,t)),j=Math.sin(inv(17.1,17.45,t)*PI)*1.3,tr=t<19.3?Math.sin(t*55)*.07:0,warm=ease(inv(19.2,19.8,t));
      fin({y:7.4,z:lerp(23.2,22.4,tn),x:tr},{open:lerp(1.18,1.1,warm),mode:'sad',px:off?-.55:0,py:-.55,brow:-.32,mouthW:lerp(1,.6,warm),mouthH:.3+.15*Math.sin(t*20)*(1-warm)});
      pzN.visible=true;N.ra.add(pzN);N.set({pos:[X[0]-.1,j,4.2-.8*ex],yaw:PI*tn,ra:lerp(.3,1.75,off?ex:0),ro:-.05,la:.1,face:off?'smile':'shock',hp:-.2*tn});
      pro.set({pos:[X[1]+.5,j,3.9],yaw:PI*tn-.1,la:lerp(2.4,.1,inv(18.6,19,t)),ra:lerp(2.4,.1,inv(18.6,19,t)),lo:.3,ro:.3,face:'shock',hp:-.2*tn,crown:.4});
      sh=shake(t,17,.35);const k=ease(inv(17.3,20.3,t));c=look([lerp(0,.5,k),lerp(7,6.4,k),lerp(17.5,14.6,k)],[0,lerp(5,4.6,k),0],56);c.front=1;c.sz=-2;
    }
    else if(cut(20.5,23)){ // chomp
      const a=t-20.5,fl=inv(.05,.4,a),chew=t>20.95&&t<21.7,hp=t>=21.7,b=hp?Math.abs(Math.sin((t-21.7)*PI*2)):0;
      free.visible=fl<1;const p=mix3([-2.2,4.2,2.2],[0,.6,-3.1],ease(fl));p[1]+=Math.sin(fl*PI)*1.6;free.position.set(...p);free.rotation.set(0,0,fl*8);free.scale.setScalar(1-.3*fl);
      fin({y:7.4+b*1.2,z:22.4,sq:chew?1+.03*Math.sin(t*32):1-.05*(1-b)*(hp?1:0),roll:hp?Math.sin((t-21.7)*PI*2)*.03:0},hp?{mode:'happy'}:chew?{open:.9,py:.1,mouthW:1,mouthH:.35+.45*Math.abs(Math.sin(t*16))}:{open:1.15,px:-.4,py:-.4,mouthW:1.5,mouthH:1.7*Math.min(1,a*6)});
      N.set({pos:[X[0]+.1,b*.8,4],yaw:PI,...(hp?cheer(t):{la:1.6*(1-inv(.3,.6,a)),ra:.1}),face:'happy',hp:-.2});pro.set({pos:[X[1]+.2,hp?(1-b)*.7:0,4.4],yaw:hp?PI-.9:PI,hp:-.15,...(hp?{la:1.9,ra:1.9,lo:-.45,ro:-.45}:{la:.1,ra:.1}),face:hp?'happy':'shock',shades:UP});
      if(hp)for(let i=0;i<7;i++){const R=rng(i+2),u=(t-21.7)*.8-R()*.35;if(u>0&&u<1)heart([(R()-.5)*9,5+u*9,-2+R()*2],(.12+R()*.16)*Math.sin(Math.min(1,u*4)*PI/2)*(1-u*.5))}
      const k=ease(inv(0,2.5,a));c=look([lerp(-.6,.4,k),6.2,lerp(14.8,16.6,k)],[0,5.2,0],56);c.front=1;c.sz=-2;
    }
    else if(cut(23,26)){ // the ride
      const a=t-23,z=-205+27*a,bob=Math.sin(t*7)*.6,y=3.2+bob,roll=Math.sin(t*3.4)*.07;fin({y,z:z+26,roll},{mode:'happy'});W.fin.rotation.x=-.05+Math.cos(t*7)*.03;
      const ride=(r,x,d,p)=>r.set({pos:[x,y+Math.sin(roll)*x+.1+Math.max(0,Math.sin(t*7+d))*.5,z-2.6],yaw:x>0?-.08:.08,...cheer(t+d),face:'happy',...p});ride(N,-3,0,{});ride(pro,3,1,{shades:UP,cape:1.3,crown:.3});
      for(let i=0;i<110;i++){const R=rng(i+((t*12)|0)*131),u=(t*12)%1*.08+R()*.5,s=i%2?1:-1;W.glow.add([s*(6+u*16+R()*3),LAVA+.5+Math.sin(u/.58*PI)*(4+R()*7),z+1-u*30],(.3+R()*.7)*(1-u),i%3?'#ffffff':'#7fe6ff',[i,i,0])}
      const k=t<24.6?0:1,s=ease(inv(k?24.6:23,k?26:24.6,t));c=k?look([lerp(-13,-9,s),9.5,z+17],[0,2.2,z-2],58):look([lerp(3,-1,s),lerp(4,6,s),z+lerp(20,23,s)],[0,2.6,z],60);c.front=1;c.sz=z;sh=[Math.sin(t*40)*.03,Math.cos(t*37)*.03];
    }
    else if(cut(26,30.5)){ // three friends
      const b=t<27.3?Math.abs(Math.sin((t-26)*PI*2))*.9:0,f=Math.sin(t*5)*.25;fin({y:f},{mode:'happy'});S.held=true;S.trophyPos=[0,f+b+4.9,-28.6];confetti(t,26,[0,1,-30]);confetti(t,28,[0,1,-30],130,9);confetti(t,29,[0,1,-30],90,5);
      const tk=t>27.2;N.set({pos:[-1.75,f+b,-28.6],yaw:.12,la:2.75,lo:-.3,ra:tk?.2:2.3,ro:.5,hy:tk?.45:0,hp:t>28.9?.25:0,face:'happy'});pro.set({pos:[1.75,f+b,-28.6],yaw:-.12,ra:2.75,ro:-.3,la:tk?1.1:2.3,lo:.3,hy:tk?-.45:0,face:'happy',shades:UP,crown:.4});
      if(t>28.9)for(let i=0;i<6;i++){const R=rng(i+20),u=(t-28.9)*.7-R()*.3;if(u>0&&u<1)heart([(R()-.5)*11,-3+u*9,-24.6],(.1+R()*.13)*(1-u*.6))}
      const k=ease(inv(26,30.5,t));c=look([lerp(-3,1.4,k),lerp(2.5,4,k),lerp(-5,-7,k)],[0,lerp(3.2,2.9,k),-28],58);c.front=1;c.sz=-26;
    }
    else { // level 4: it's asleep again -> loops
      fin({},{open:0});const run=Math.max(0,t-32.3),z=Math.max(.6,13.8-11*run),k=ease(inv(31.5,33.45,t));
      for(const[r,x,d]of[[N,X[0],0],[pro,X[1],2]])r.set({pos:[x,run>0?Math.abs(Math.sin(t*13+d))*.12:0,z],yaw:PI,...(run>0?walk(t+d,1.05,13):{la:x>0?.05:2.5*backOut(inv(31.3,31.6,t)),ra:x>0?2.55*backOut(inv(31.3,31.6,t)):.05,lo:.1,ro:.1}),hy:run>0?0:(x>0?.5:-.5)*(1-inv(31.6,31.9,t))*inv(30.7,30.9,t),face:'happy',crown:x>0?.3:0});
      c=look(mix3([0,8,26.5],cam0.p,k),mix3([0,2,-14],cam0.q,k),62);c.front=1;
    }
    c.p[0]+=sh[0];c.p[1]+=sh[1];return c;
  }
  function cover(S){
    pzN.visible=pzP.visible=free.visible=false;fin({z:9,y:8.6},{open:1.15,mode:'shock',px:0,py:-.3,mouthW:1.1,mouthH:1.5,brow:-.3});splash(1.25,1,-9,-17,1.3);splash(1.25,1,9,-17,1.3);
    N.set({pos:[-3.5,-.6,-2.5],yaw:PI-.75,la:2.5,ra:1.35,lo:.3,ro:0,ll:.8,rl:-.6,hy:-.9,face:'determined'});pro.set({pos:[3.5,-1,-2.5],yaw:PI+.75,la:1.35,ra:2.5,lo:0,ro:.3,ll:-.6,rl:.8,hy:.9,face:'determined',shades:UP,cape:1});
    const c=look([0,5.6,10.5],[0,.6,-12],62);c.front=1;return c;
  }
  return{story,cover};
}
