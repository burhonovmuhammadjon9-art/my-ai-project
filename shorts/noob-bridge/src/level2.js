// LEVEL 2: no floor, so fails can't pile up. Same engine, new story.
import * as THREE from 'three';
import {lerp,inv,ease,easeOut,backOut,mix3,rng} from './util.js';
import {walk} from './rig.js';
const PI=Math.PI,SX=-4,DECK=1.2; // sign lane, and its height once it lies flat
export function makeLevel2({W,noobs,pro,jumpPose,hops,puff,confetti,shake,look,camA,cheer,ball}){
  const N=noobs[0],P=[3.6,0,.6],folded={la:1.15,ra:1.15,lo:-.75,ro:-.75};
  const sign=a=>{W.sign.rotation.x=a};
  const cam0=look([1.6,6.4,13.5],[-.4,3.4,-15],66);
  const star=(p,a,c='#fff')=>{if(a<0||a>.45)return;const k=Math.sin(a/.45*PI)*2.4;W.glow.add(p,[k*3,.3,.3],c);W.glow.add(p,[.3,.3,k*3],c);W.glow.add(p,[.3,k*3,.3],c)};
  const streaks=(t,x,y,z,s=1)=>{for(let i=0;i<40;i++){const R=rng(i+40),u=(R()+t*(1.6+R()*1.4))%1,an=R()*6.28,r=3+R()*5;W.glow.add([x+Math.cos(an)*r,y-14+u*28,z+Math.sin(an)*r],[.07,2.2*s,.07],'#d9ccff')}};
  const respawn=(t,t0,x,z)=>{const a=t-t0;if(a<0||a>.5)return;for(let i=0;i<20;i++){const an=i*.9+a*7;W.glow.add([x+Math.cos(an)*1.9*(1-a),a*12*((i%5)/5+.2),z+Math.sin(an)*1.9*(1-a)],.22*(1-a*2),'#58d7ff',[a,an,0])}};
  function story(t,S){
    const cut=(a,b)=>t>=a&&t<b;let c,sh=[0,0];sign(0);
    const dusk=t<30.5?ease(inv(16.4,19.5,t)):0;
    if(cut(0,2.5)){ // both leap; the void swallows them
      for(const[r,x,d]of[[N,0,0],[pro,3.6,.06]]){const a=Math.max(0,t-d),p=ball([x,0,.6],[0,13,-11+d*20],30,a);if(p[1]>-130)r.set({pos:p,yaw:PI,...jumpPose(t+x),face:'happy',pitch:inv(.6,1.6,t)*1.1,cape:.9})}
      star([2,-42,-24],t-1.75,'#ffe27a');const k=ease(inv(.55,1.7,t));c=look(mix3(cam0.p,[1.6,9,4.5],k),mix3(cam0.q,[1.2,-14,-13],k),66);c.front=1;
    }
    else if(cut(2.5,5.5)){ // the problem
      const a=t-2.5,pop=Math.max(.01,backOut(inv(0,.35,a))),no=t>4.25,dn=ease(inv(4.7,4.95,t));respawn(t,2.5,-2.1,3);respawn(t,2.5,2.1,3);
      N.set({pos:[-2.1,0,3],yaw:PI-.12,scale:pop,hy:no?lerp(-.45,0,dn):-.25,hp:no?dn*.55:-.05,la:no?.1:2.3*backOut(inv(2.85,3.15,t)),lo:.2,face:no?(dn>.6?'sad':'shock'):'happy'});
      pro.set({pos:[2.1,0,3],yaw:PI+.15,scale:pop,hy:.45*(1-dn),hp:dn*.5,...(no?{la:1.3,ra:1.3,lo:.7,ro:.7}:folded),face:no?'shock':'smile',shades:no?-.55:0});
      const k=ease(inv(2.5,5.5,t));c=look([lerp(-.9,.5,k),4.7,lerp(-9.6,-8.5,k)],[0,4.5,3],48);c.sz=0;
    }
    else if(cut(5.5,6.5)){ // noob, straight down
      const a=t-5.5,p=ball([0,1,-3],[0,9,-5],38,a);N.set({pos:p,yaw:PI,pitch:-1.3*inv(.1,.5,a),...jumpPose(t),face:a<.3?'happy':'shock'});
      pro.set({pos:[4.4,0,1.2],yaw:PI,hp:.6*inv(.3,.6,a),...folded});star([0,-16,-8],a-.62);c=look([1.2,11,-7.5],[0,lerp(0,-8,ease(a)),-4.2],60);c.front=1;
    }
    else if(cut(6.5,7.5)){ // pro thinks he can fly
      const a=t-6.5,h=inv(0,.5,a),p=a<.5?[0,3+Math.sin(a*12)*.2,-2-h*5]:[0,3-45*(a-.5)**2,-7-(a-.5)*3];
      pro.set({pos:p,yaw:PI*.5+.5+(0),pitch:a<.5?1.2:lerp(1.2,1.9,inv(.5,.8,a)),la:3.05,ra:a<.5?3.05:2.2,hp:-1,cape:a<.5?.35+Math.sin(t*30)*.12:2.2,face:a<.5?'smug':'shock',shades:a>.52?-.6:0});
      c=look([11,4.2,-12.5],[0,4,-5.5],50);c.sz=-4;
    }
    else if(cut(7.5,9.5)){ // the void wraps round: falls forever
      const a=t-7.5,poses=[[{...jumpPose(t),face:'shock'},{...jumpPose(t+1),face:'shock',shades:-.55}],[{...folded,face:'sad'},{la:1.5,ra:.3,lo:.1,ro:.3,face:'smug'}],[{ll:1.5,rl:1.5,la:.9,ra:.9,face:'closed',hr:.35,hp:.25},{ll:1.5,rl:1.4,la:2.4,ra:2.4,lo:-.5,ro:-.5,face:'smug',hp:-.2}]];
      const i=Math.min(2,a/.667|0),u=i<2?(a%.667)/.667:(a-1.333)/.667,y=i<2?lerp(12,-9,u):lerp(11,1.3,easeOut(Math.min(1,u*2)))+Math.sin(t*5)*.15;
      N.set({pos:[-1.9,y,-8],yaw:PI+.25,...poses[i][0]});pro.set({pos:[1.9,y+1.2,-8],yaw:PI-.25,cape:2.5+Math.sin(t*25)*.15,...poses[i][1]});
      streaks(t,0,3,-4);c=look([0,2.5,-20],[0,4.6,-8],56);c.sz=-8;
    }
    else if(cut(9.5,12.5)){ // the idea
      const up=ease(inv(9.95,10.2,t)),say=t>11.2,pt=backOut(inv(11.2,11.45,t));
      pro.set({pos:[2,0,2.4],yaw:PI+.25,hp:lerp(.4,0,up),hy:lerp(0,.35,up),la:say?.2:lerp(.1,2.2,up),lo:say?.1:-.35,ra:say?2.9*pt:.1,ro:say?-.28*pt:.05,face:up>.5?'happy':'sad',shades:lerp(0,-.55,up)});
      N.set({pos:[-2,0,2.4],yaw:PI-.25,hp:lerp(.5,0,up),hy:-.4*up,la:.1,ra:.1,face:up<.5?'sad':say?'shock':'smile',hr:say?Math.sin(t*9)*.06:0});
      const k=ease(inv(9.5,12.5,t));c=look([lerp(.9,-.3,k),4.3,lerp(-9.4,-7.9,k)],[0,4.5,2.4],49);c.sz=0;
    }
    else if(cut(12.5,14)){ // run-up, leap
      const go=(r,d,x,f)=>{const a=t-12.5-d,z=Math.max(.6,9-14*a),b=a-.6;r.set({pos:b<0?[x,Math.abs(Math.sin(t*13))*.12,z]:ball([x,0,.6],[0,15,-10],30,b*.8),yaw:PI,...(b<0?walk(t,1.1,14):jumpPose(t)),face:f,cape:.7,...(r===pro?{shades:-.55}:{})})};
      go(pro,0,2,'determined');go(N,.3,2,'determined');
      c=look([8.2,3.2,lerp(-10.5,-13,ease(inv(12.9,14,t)))],[2,lerp(4,6.6,inv(13,13.6,t)),lerp(3,-3.5,ease(inv(12.9,14,t)))],54);c.sz=-2;
    }
    else if(cut(14,15.25)){ // slow-mo: off his head
      const a=t-14,hit=.5,py=a<hit?lerp(1.2,.9,a/hit):.9-1.6*(a-hit)-5*(a-hit)**2,pz=-11-a*1.5,sq=a>hit&&a<hit+.2?1-.22*Math.sin((a-hit)/.2*PI):1;
      const ny=a<hit?py+5.35+4.6*(1-(a/hit)**2):py+5.35+lerp(0,6.5,easeOut(inv(hit,1.25,a)))*1;
      pro.set({pos:[2,py,pz],yaw:PI,la:a>hit?2.6:.5,ra:a>hit?2.6:.5,lo:a>hit?.15:.9,ro:a>hit?.15:.9,ll:.4,rl:-.3,face:a>hit?'happy':'determined',shades:-.55,sq,cape:1.1,crown:a>hit?.4:0});
      N.set({pos:[2,ny,pz-(a>hit?(a-hit)*5:0)],yaw:PI,...(a<hit?{la:2,ra:2,lo:.6,ro:.6,ll:.3,rl:.3}:jumpPose(t,.5)),face:a<hit?'shock':'happy',sq:a<hit?1:1+.14*(1-inv(hit,.8,a))});
      if(a>hit&&a<hit+.5)for(let i=0;i<28;i++){const an=i/28*6.28,r=.6+easeOut((a-hit)/.5)*5;W.glow.add([2+Math.cos(an)*r,6.2,pz+Math.sin(an)*r],.34*(1-(a-hit)*2),i%2?'#fff':'#ffd23e',[0,an,0])}
      sh=shake(t,14.5,.2);c=look([11,6,-23],[2,lerp(8.2,9.6,ease(inv(hit,1.25,a))),-12.4],66);c.sz=-10;
    }
    else if(cut(15.25,16.4)){ // the pro drops away
      const a=t-15.25;pro.set({pos:[2,-5-5*a-14*a*a,-13],yaw:PI,pitch:-1.25,la:2.7,ra:1.2,lo:.5,ro:.7,ll:.3,rl:-.2,face:'happy',shades:-.55,cape:-.15});
      streaks(t,2,-10,-13,1.3);star([2,-36,-13],a-.95);c=look([2.3,6.5,-16],[2,-7,-12.9],58);c.front=1;
    }
    else if(cut(16.4,18)){ // noob lands
      const a=t-16.4,l=.35,d=inv(0,l,a),in_=a<l;
      N.set({pos:[2,in_?lerp(8,0,d*d):0,in_?lerp(-23,-28.6,d):-28.6],yaw:PI,...(in_?jumpPose(t):a<.65?{la:.6,ra:.6,lo:.7,ro:.7}:cheer(t)),face:in_?'shock':'happy',sq:in_?1:1-.3*(1-inv(l,.6,a))+(a>.65?Math.abs(Math.sin(t*9))*.03:0)});
      puff(t,16.75,[2,0,-28.6],16,'#ffffff',6);sh=shake(t,16.75,.25);c=look([.6,4,-39],[1.7,lerp(6.4,4.6,inv(.2,.6,a)),-28],56);c.sz=-24;
    }
    else if(cut(18,19.3)){ // other side of the gap
      const a=t-18;respawn(t,18,2,2);pro.set({pos:[2,0,2],yaw:PI,scale:Math.max(.01,backOut(inv(0,.3,a))),ra:.1,la:2.3*backOut(inv(.35,.6,a)),lo:.3+Math.sin(t*12)*.15,face:t>18.95?'sad':'smile',shades:-.55,crown:.3,hr:.08});
      c=look([1.2,4.4,lerp(-9.5,-8.3,ease(a/1.3))],[1.9,4.3,2],47);c.sz=0;
    }
    else if(cut(19.3,20.5)){ // the lonely win
      const b=ease(inv(20,20.25,t));N.set({pos:[.3,0,-31.5],yaw:lerp(1.1,.1,ease(inv(19.6,19.85,t))),hp:lerp(.3,-.05,b),hy:lerp(.1,-.5,b),face:b>.5?'determined':'sad'});
      c=look([1.6,4,lerp(-20.5,-22,ease(inv(19.3,20.5,t)))],[1.5,4.3,-33],52);c.front=1;c.sz=-30;
    }
    else if(cut(20.5,22)){ // push!
      const a=t-20.5,tilt=.13*ease(inv(.75,1.5,a)),st=Math.sin(t*32)*.04;sign(tilt+(a<.75?Math.max(0,st)*.25:0));
      N.set({pos:[SX,0,-28.9+tilt*3+st],yaw:0,pitch:.28,la:1.65,ra:1.65,ll:-.55+Math.sin(t*16)*.35,rl:-.1-Math.sin(t*16)*.35,face:a>.9?'determined':'closed',hp:-.15});
      for(const q of[21.0,21.35,21.7])puff(t,q,[SX,0,-26.6],10,'#ffd9c0',5);sh=shake(t,21.3,.1,.7);c=look([7.2,4.4,-31.6],[-3.4,4.9,-28.2],54);c.sz=-26;
    }
    else if(cut(22,23.4)){ // timberrr
      const k=inv(22,23,t),ang=t<23?lerp(.13,PI/2,k**2.3):PI/2+.05*Math.sin(inv(23,23.25,t)*PI)*-1;sign(ang);
      pro.set({pos:[lerp(2.4,4.6,ease(inv(22.5,22.8,t))),Math.sin(inv(22.5,22.8,t)*PI)*1.2,2],yaw:PI,hp:-.3*(1-k),la:2.6,ra:2.6,lo:.5,ro:.5,face:'shock'});
      N.set({pos:[SX,0,-29],yaw:0,...cheer(t),face:'happy'});for(let i=0;i<4;i++)puff(t,23,[SX-3+i*2,0,i%2?4:1],16,'#fff3ea',9);
      sh=shake(t,23,.9,.4);c=look([2.4,5.2,13.5],[lerp(-.6,-1.2,k),lerp(7.2,2.2,k),-16],66);c.front=1;c.sz=-10;
    }
    else if(cut(23.4,25)){ // reveal from the far side
      sign(PI/2);const k=ease(inv(23.4,24.9,t));N.set({pos:[1.4,Math.abs(Math.sin(t*8))*.9,-28.5],yaw:0,...cheer(t),face:'happy'});
      pro.set({pos:[1.5,0,2],yaw:PI,la:1.9,ra:1.9,lo:-.35,ro:-.35,face:'shock',shades:-.55});
      c=look(mix3([-1,6.5,-38.5],[-1.6,16.5,-41.5],k),mix3([-2,1.5,-16],[-2.7,-1.5,-15.5],k),60);c.sz=-14;
    }
    else if(cut(25,26.2)){ // across the letters
      sign(PI/2);const a=t-25,z=2-15*a;pro.set({pos:[SX,DECK+Math.abs(Math.sin(t*13))*.2,z],yaw:PI,...walk(t,1.2,14),face:'happy',shades:-.55,cape:.9,crown:.4});
      c=look([.8,4.4,z-9.5],[-3.6,5,z],54);c.sz=-12;
    }
    else if(cut(26.2,27.5)){ // reunited
      sign(PI/2);const a=t-26.2,d=ease(inv(0,.4,a)),j=Math.sin(inv(.5,.95,a)*PI)*1.7+Math.sin(inv(.95,1.3,a)*PI)*.8,x=lerp(SX,-1.6,d),arr=inv(0,.4,a);
      pro.set({pos:[x,(arr<1?lerp(DECK,0,arr)+Math.sin(arr*PI)*1.4:0)+j,lerp(-22,-29,arr)],yaw:lerp(PI,PI*.5,ease(inv(.25,.45,a))),...(a<.4?jumpPose(t):{la:2.5,ra:.3}),face:'happy',shades:-.55,crown:.5,cape:.4});
      N.set({pos:[1.7,j,-29],yaw:-PI*.5,ra:2.5,la:.3,face:'happy'});
      if(a>.5)for(let i=0;i<30;i++){const R=rng(i),b=a-.5,an=R()*6.28,r=easeOut(inv(0,.4,b))*5*(.4+R());W.glow.add([Math.cos(an)*r,5.6+j+Math.sin(an)*r,-29],.4*Math.max(0,1-b*2.1),i%2?'#fff':'#ffd23e',[0,0,an])}
      c=look([.4,3.8,-40.5],[0,4.8,-29],50);c.sz=-28;
    }
    else if(cut(27.5,30.5)){ // two winners
      sign(PI/2);S.held=true;const b=t<29.2?Math.abs(Math.sin((t-27.5)*PI*2))*1:0,y=1.6+b;S.trophyPos=[3.6,y+4.7,-34.6];S.trophyScale=.95;confetti(t,27.5,[3.6,1,-35]);confetti(t,28.5,[3.6,1,-35],120,9);
      const tk=t>28.45;N.set({pos:[2.1,y,-35],yaw:.12,la:2.75,ra:tk?.2:2.3,lo:-.22,ro:.5,hy:tk?.5:0,face:'happy'});
      pro.set({pos:[5.1,y,-35],yaw:-.12,ra:2.75,la:tk?.2:2.3,ro:-.22,lo:.5,hy:tk?-.5:0,face:'happy',shades:-.55,crown:.5});
      const k=ease(inv(27.5,30.5,t));c=look([lerp(1.6,3.6,k),3.4,lerp(-20.5,-22.5,k)],[3.6,6.3,-35],56);c.front=1;c.sz=-32;
    }
    else { // level 3 -> loops into frame 0
      const run=Math.max(0,t-32.3),z=Math.max(.6,13.8-11*run),k=ease(inv(31.5,33.45,t));
      for(const[r,x,d]of[[N,0,0],[pro,3.6,2]])r.set({pos:[x,run>0?Math.abs(Math.sin(t*13+d))*.12:0,z],yaw:PI,...(run>0?walk(t+d,1.05,13):{la:x?.05:.05+2.5*backOut(inv(31.3,31.6,t)),ra:x?2.55*backOut(inv(31.3,31.6,t)):.05,lo:.2,ro:.2}),hy:run>0?0:(x?.5:-.5)*(1-inv(31.6,31.9,t))*inv(30.7,30.9,t),face:'happy',crown:x?.3:0});
      c=look(mix3([2,7,26],cam0.p,k),mix3([0,4.5,-14],cam0.q,k),66);c.front=1;
    }
    c.dusk=dusk;c.p[0]+=sh[0];c.p[1]+=sh[1];return c;
  }
  function cover(S){
    sign(0);N.set({pos:[-1.9,1.2,-5],yaw:.15,pitch:-.1,la:2.5,ra:2.7,lo:.7,ro:.6,ll:.6,rl:-.2,face:'shock'});
    pro.set({pos:[2.3,-.1,-6],yaw:-.2,pitch:-.1,la:2.6,ra:2.3,lo:.6,ro:.7,ll:-.2,rl:.5,face:'shock',shades:-.6,crown:1,cape:2.2});
    const c=look([.4,8.8,6.5],[-.1,2.6,-9],62);c.front=1;return c;
  }
  return{story,cover};
}
