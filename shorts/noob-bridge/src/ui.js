import {clamp,inv,lerp,ease,easeOut,backOut} from './util.js';
const W=1080;
// [start,end,fails] counter timeline
let COUNT=[[0,0],[1.45,1],[6.85,2],[7.95,8],[9.1,23],[9.6,47]];
let LV=1;
export function fails(t){
  if(LV===3)return t>=30.5?0:t>=9.5?99:t>=8.1?Math.round(lerp(31,99,inv(8.1,9.5,t))):t>=7.75?31:t>=6.4?7:t>=1.45?2:0;
  if(LV===2){if(t>=30.5)return 0;if(t>=18)return 100;if(t>=7.5&&t<9.5)return Math.round(lerp(6,99,inv(7.5,9.5,t)**1.4));if(t>=9.5)return 99;return t>=6.5?4:t>=5.9?3:t>=1.5?2:0}
  if(t>=30.5)return 0;if(t>=11.3)return 99;if(t>=10.3)return Math.round(lerp(48,99,inv(10.3,11.3,t)));
  let v=0;for(const[a,n]of COUNT)if(t>=a)v=n;return v;
}
let CAP=[ // start,end,[lines] — *word* = highlighted
 [0,1.4,['NOBODY HAS EVER','MADE *THIS JUMP*']],
 [6,6.95,['SO HE TRIED.']],[6.95,8.1,['AND TRIED.']],[8.1,9.25,['AND *TRIED*.']],[9.25,10.2,['AND...','*OOF.*']],
 [18.95,19.7,['WAIT...']],[19.9,21.15,['ALL THOSE *FAILS*...']],[21.15,23,['...BUILT A *BRIDGE*']],
 [30.6,32.2,['*LEVEL 2*']],[32.2,33.5,['HERE WE GO AGAIN']]];
let BUB=[['pro',2.95,4.3,"lol it's impossible"],['noob',4.45,6,'watch me!'],['pro',11.9,13.3,'just quit, bro.'],['noob',14.1,15.5,'...one more try.'],['pro',26.75,27.7,'wait... HOW?!'],['noob',27.8,28.8,'use my bridge!']];
function rr(g,x,y,w,h,r){g.beginPath();g.roundRect(x,y,w,h,r)}
function caption(g,t,[a,b,lines]){
  if(t<a||t>=b)return;const k=backOut(inv(a,a+.2,t))*(1-.0*inv(b-.1,b,t)),big=lines.length===1&&lines[0].length<11;
  let size=big?150:112;g.font=`${size}px Lucky`;const mw=Math.max(...lines.map(l=>g.measureText(l.replace(/\*/g,'')).width));if(mw>930)size*=930/mw;
  g.save();g.translate(W/2,1385);g.scale(a===0?1:lerp(.6,1,k),a===0?1:lerp(.6,1,k));g.rotate(a===0?0:(1-k)*-.06);
  g.font=`${size}px Lucky`;g.textAlign='left';g.textBaseline='middle';g.lineJoin='round';
  lines.forEach((l,i)=>{const y=(i-(lines.length-1)/2)*size*1.08;const ps=l.split('*'),tw=g.measureText(ps.join('')).width;
    for(const pass of[0,1,2]){let x=-tw/2;ps.forEach((p,j)=>{if(pass===0){g.strokeStyle='#10121c';g.lineWidth=size*.24;g.strokeText(p,x,y+size*.07)}if(pass===1){g.strokeStyle='#10121c';g.lineWidth=size*.2;g.strokeText(p,x,y)}if(pass===2){g.fillStyle=j%2?'#ffd21f':'#fff';g.fillText(p,x,y)}x+=g.measureText(p).width})}});
  g.restore();
}
function bubble(g,t,[,a,b,txt],p){
  if(t<a||t>=b||!p)return;const k=backOut(inv(a,a+.18,t));g.save();g.font='800 62px Mont';const w=g.measureText(txt).width+84,h=128;
  const cx=clamp(p[0],w/2+45,W-w/2-45),y=clamp(p[1]-150,560,1500);const tx=clamp(p[0],cx-w/2+60,cx+w/2-60);
  g.translate(tx,y+h+34);g.scale(k,k);g.translate(-tx,-y-h-34);
  g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=24;g.shadowOffsetY=8;g.fillStyle='#fff';rr(g,cx-w/2,y,w,h,38);g.fill();g.shadowColor='transparent';
  g.beginPath();g.moveTo(tx-26,y+h-2);g.lineTo(tx,y+h+34);g.lineTo(tx+26,y+h-2);g.fill();
  g.fillStyle='#1b1e2a';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,cx,y+h/2+3);g.restore();
}
function hud(g,t){
  if(LV>1)return hud2(g,t);
  const win=t>=25&&t<30.5,n=fails(t);let last=-9;for(const[a]of COUNT)if(a>0&&t>=a)last=a;if(t>=10.3)last=t<11.35?t-.03:11.3;if(t>=25)last=25;if(t>=30.5)last=30.5;
  const punch=1+.45*Math.pow(1-inv(last,last+.3,t),2)*(t<1?0:1);
  const hide=t>=17.95&&t<19.9;if(hide)return;
  pill(g,win?'WINS':'FAILS',win?1:n,punch,win,t>=30.5?'LEVEL 2':'LEVEL 1');
}
function pill(g,label,val,punch,win,lv){
  g.save();g.translate(W/2,300);g.scale(punch,punch);
  const num=String(val);g.font='104px Lucky';const nw=g.measureText(num).width;g.font='62px Lucky';const lw=g.measureText(label).width,w=nw+lw+118,h=140;
  g.fillStyle='rgba(16,18,30,.78)';rr(g,-w/2,-h/2,w,h,36);g.fill();g.lineWidth=7;g.strokeStyle=win?'#ffd21f':'#ff3b4e';g.stroke();
  g.textBaseline='middle';g.textAlign='left';g.fillStyle='#fff';g.fillText(label,-w/2+44,7);g.font='104px Lucky';g.fillStyle=win?'#ffd21f':'#ff5263';g.fillText(num,-w/2+44+lw+30,10);g.restore();
  g.font='800 40px Mont';g.textAlign='center';g.textBaseline='middle';g.fillStyle='rgba(16,18,30,.62)';rr(g,W/2-112,160,224,58,29);g.fill();g.fillStyle='#fff';g.fillText(lv,W/2,190);
}
export function drawUI(g,t,pos){
  // whole-frame beats: respawn flash, blackout on the landing
  const fl=(a,d,c)=>{const k=1-inv(a,a+d,t);if(t>=a&&k>0){g.globalAlpha=k;g.fillStyle=c;g.fillRect(0,0,W,1920);g.globalAlpha=1}};
  fl(2.5,.16,'#d9f6ff');fl(30.5,.25,'#ffffff');fl(LV===3?26:LV===2?27.5:25,.18,'#fff6cf');
  if(LV===1&&t>=17.9&&t<18.6){g.globalAlpha=t<18.35?1:1-inv(18.35,18.6,t);g.fillStyle='#05060c';g.fillRect(0,0,W,1920);g.globalAlpha=1}
  hud(g,t);for(const b of BUB)bubble(g,t,b,pos[b[0]]);for(const c of CAP)caption(g,t,c);
}

export function drawCover(g){
  if(LV===3){coverText(g,'IT RUNS!',1400,235,'#ffd21f',-.05);coverText(g,'LEVEL 3',1600,165,'#ffffff',-.05);return}
  if(LV===2){coverText(g,'NO FLOOR',1390,225,'#ffd21f',-.05);coverText(g,'LEVEL 2',1590,165,'#ffffff',-.05);return}
  const text=(...a)=>coverText(g,...a);
  text('99 FAILS',1390,235,'#ffd21f',-.05);text('1 MORE TRY',1590,150,'#ffffff',-.05);
}
function coverText(g,s,y,size,col,rot){
  g.save();g.translate(W/2,y);g.rotate(rot);g.font=`${size}px Lucky`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
    g.strokeStyle='#10121c';g.lineWidth=size*.22;g.strokeText(s,0,size*.06);g.strokeText(s,0,0);g.fillStyle=col;g.fillText(s,0,0);g.restore();
}

function hud2(g,t){
  const w0=LV===3?26:27.5,r0=LV===3?8.1:7.5,win=t>=w0&&t<30.5,roll=t>=r0&&t<9.55;let last=-9;for(const a of(LV===3?[1.45,6.4,7.75,26,30.5]:[1.5,5.9,6.5,18,27.5,30.5]))if(t>=a)last=a;if(roll)last=t-.03;else if(t>=9.55&&t<(LV===3?26:18))last=9.52;
  pill(g,win?'WINS':'FAILS',win?LV:fails(t),t<1?1:1+.45*Math.pow(1-inv(last,last+.3,t),2),win,'LEVEL '+(t>=30.5?LV+1:LV));
}
export function setLevel(n){
  LV=n;if(n===3){
    CAP=[[0,1.45,['THIS FINISH LINE','*RUNS AWAY*']],[5.5,6.7,['IT *DODGED*']],[6.7,8,['IT *DUCKED*']],[8,9.5,['IT DODGED *EVERYTHING*']],
     [12.6,14.2,['SO THEY','*STOPPED CHASING*']],[15.9,17,['AND THEN...']],[17.3,18.7,['IT WAS JUST *SCARED*']],[23.1,24.6,['SO THE FINISH LINE','*CARRIED THEM*']],
     [30.6,32.2,['*LEVEL 4*']],[32.2,33.5,['HERE WE GO AGAIN']]];
    BUB=[['pro',2.9,4.2,'did it just MOVE?!'],['noob',4.35,5.5,'GET IT!!'],['pro',9.8,11,'ugh. forget it.'],['noob',11.2,12.5,'...pizza?'],['noob',18.8,20.5,'...want some?'],['pro',21.9,23,'awww!'],['pro',27.3,28.7,'3 wins!'],['noob',28.9,30.5,'3 friends!']];
    return}
  if(n!==2)return;
  CAP=[[0,1.5,['LEVEL 2 HAS','*NO FLOOR*']],[5.5,6.5,['THEY FELL.']],[6.5,7.5,['AND *FELL.*']],[7.5,9.5,['STILL *FALLING*...']],
   [16.75,18,['HE MADE IT!']],[19.3,20.5,['BUT HE WON... *ALONE*']],[20.5,22.3,['SO HE BROKE','*THE FINISH LINE*']],[23.4,25,['AND MADE A *BRIDGE*']],
   [30.6,32.2,['*LEVEL 3*']],[32.2,33.5,['HERE WE GO AGAIN']]];
  BUB=[['noob',2.9,4.15,'i can build a bridge!'],['pro',4.3,5.5,'out of WHAT?!'],['pro',9.9,11.1,'i have an idea...'],['pro',11.25,12.5,'jump on my head!'],
   ['pro',15.25,16.4,'GO, NOOB!'],['pro',18.1,19.3,'go on. win it.'],['pro',25.05,26.2,"you're CRAZY!"],['pro',28.5,29.4,'level 3?'],['noob',29.5,30.5,'together!']];
}
