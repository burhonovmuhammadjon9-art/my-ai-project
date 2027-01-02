// Classic six-part blocky avatar, built from primitives.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export const box=(w,h,d,r=.09)=>new RoundedBoxGeometry(w,h,d,2,r);
export const headGeo=(()=>{const p=[[0,-.6],[.42,-.6],[.56,-.55],[.62,-.42],[.62,.42],[.56,.55],[.42,.6],[0,.6]].map(a=>new THREE.Vector2(...a));return new THREE.LatheGeometry(p,24)})();
export const faceGeo=new THREE.CylinderGeometry(.632,.632,1.1,16,1,true,-.95,1.9);
function face(kind){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  g.strokeStyle=g.fillStyle='#151515';g.lineWidth=13;g.lineCap='round';g.lineJoin='round';
  const L=(...p)=>{g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke()};
  const eye=(x,y,rx,ry)=>{g.fillStyle='#151515';g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.ellipse(x+5,y-ry*.4,rx*.34,ry*.28,0,0,7);g.fill();g.fillStyle='#151515'};
  const arc=(x,y,r,a,b)=>{g.beginPath();g.arc(x,y,r,a,b);g.stroke()};
  const grin=(y,w,h)=>{g.beginPath();g.moveTo(128-w,y);g.quadraticCurveTo(128,y+h*2,128+w,y);g.closePath();g.fill();g.fillStyle='#fff';g.fillRect(128-w*.7,y+2,w*1.4,10);g.fillStyle='#151515'};
  const E=(ry=24)=>{eye(84,100,15,ry);eye(172,100,15,ry)};
  ({smile(){E();arc(128,132,50,.35,Math.PI-.35)},
    happy(){arc(84,110,22,Math.PI+.2,-.2);arc(172,110,22,Math.PI+.2,-.2);grin(146,54,32)},
    determined(){E(20);L(56,58,104,78);L(200,58,152,78);L(92,172,164,172)},
    sad(){E(20);L(58,76,98,62);L(198,76,158,62);arc(128,206,38,Math.PI+.5,-.5)},
    shock(){eye(80,96,21,32);eye(176,96,21,32);g.beginPath();g.ellipse(128,184,22,32,0,0,7);g.fill()},
    closed(){L(60,92,104,104,62,116);L(196,92,152,104,194,116);L(92,176,108,166,124,178,140,166,164,178)},
    peek(){L(60,104,104,104);eye(172,100,16,26);L(104,174,152,174)},
    dead(){for(const x of[84,172]){L(x-20,80,x+20,120);L(x+20,80,x-20,120)}arc(128,206,34,Math.PI+.4,-.4)},
    smug(){L(58,92,108,92);L(148,92,198,92);eye(84,106,13,12);eye(172,106,13,12);g.beginPath();g.moveTo(88,166);g.quadraticCurveTo(140,190,176,150);g.stroke()}
  })[kind]();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  return new THREE.MeshStandardMaterial({map:t,transparent:true,roughness:.5,polygonOffset:true,polygonOffsetFactor:-2});
}
export const faces={};for(const k of['smile','happy','determined','sad','shock','closed','peek','dead','smug'])faces[k]=face(k);
export const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.42,metalness:0,...o});
export const M={yellow:mat('#ffce1f'),blue:mat('#1277d6'),green:mat('#7cc32f'),skin:mat('#c98a5b'),black:mat('#20222e'),red:mat('#ee2746'),gold:mat('#ffbf1a',{metalness:.35,roughness:.25,emissive:'#7a4a00',emissiveIntensity:.5}),dark:mat('#2d3046'),glass:mat('#0a0a10',{roughness:.1})};
export const torsoGeo=box(2,2,1),limbGeo=box(.98,2,.98);
export class Rig{
  constructor(kind){
    const pro=kind==='pro',g=this.root=new THREE.Group(),s=this.spin=new THREE.Group();s.position.y=2.5;g.add(s);
    const add=(geo,m,p,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
    add(torsoGeo,pro?M.black:M.blue,s,0,.5,0);
    const limb=(x,y,m)=>{const q=new THREE.Group();q.position.set(x,y,0);s.add(q);add(limbGeo,m,q,0,-(y===1.3?.8:1),0);return q};
    const a=pro?M.skin:M.yellow,l=pro?M.dark:M.green;
    this.la=limb(1.5,1.3,a);this.ra=limb(-1.5,1.3,a);this.ll=limb(.5,-.5,l);this.rl=limb(-.5,-.5,l);
    const h=this.head=new THREE.Group();h.position.y=1.5;s.add(h);
    add(headGeo,a,h,0,.6,0);this.face=new THREE.Mesh(faceGeo,faces.smile);this.face.position.y=.6;h.add(this.face);
    if(pro){
      add(box(2.04,.34,1.04,.05),M.red,s,0,.15,0);add(box(.5,.5,.1,.04),M.gold,s,0,.95,.5);
      for(const q of[this.la,this.ra])add(box(1.04,.7,1.04,.06),M.black,q,0,-.12,0);
      // spiky hair + crown
      for(let i=0;i<9;i++){const b=add(box(.5,.5,.5,.06),M.red,h,Math.sin(i*.7)*.45,1.1+(i%3)*.05,-.25-Math.abs(Math.cos(i*.7))*.3);b.rotation.set(i,i*2,i*.6)}
      const c=this.crown=new THREE.Group();c.position.y=1.28;h.add(c);
      add(new THREE.CylinderGeometry(.56,.52,.3,16),M.gold,c,0,.1,0);
      for(let i=0;i<6;i++)add(new THREE.ConeGeometry(.15,.42,4),M.gold,c,Math.sin(i*1.047)*.46,.42,Math.cos(i*1.047)*.46);
      this.cape=new THREE.Group();this.cape.position.set(0,1.45,-.55);s.add(this.cape);add(box(1.9,3,.1,.04),M.red,this.cape,0,-1.5,0);
      const e=this.shades=new THREE.Group();h.add(e);e.position.set(0,.76,.6);
      add(box(.46,.28,.1,.04),M.glass,e,.27,0,0);add(box(.46,.28,.1,.04),M.glass,e,-.27,0,0);add(box(.9,.09,.08,.03),M.glass,e,0,.1,0);
    }
    g.visible=false;
  }
  // arms/legs: forward lift in radians. *o = outward splay
  set(p={}){
    const d={pos:[0,0,0],yaw:0,pitch:0,roll:0,la:0,ra:0,lo:.02,ro:.02,ll:0,rl:0,llo:0,rlo:0,hy:0,hp:0,hr:0,face:'smile',sq:1,scale:1,cape:.15,shades:0,crown:0,...p};
    this.root.visible=true;this.root.position.set(...d.pos);this.root.rotation.y=d.yaw;
    const w=1/Math.sqrt(d.sq);this.root.scale.set(w*d.scale,d.sq*d.scale,w*d.scale);
    this.spin.rotation.set(d.pitch,0,d.roll);
    this.la.rotation.set(-d.la,0,d.lo);this.ra.rotation.set(-d.ra,0,-d.ro);
    this.ll.rotation.set(-d.ll,0,d.llo);this.rl.rotation.set(-d.rl,0,-d.rlo);
    this.head.rotation.set(d.hp,d.hy,d.hr);this.face.material=faces[d.face];
    if(this.cape){this.cape.rotation.x=d.cape;this.shades.position.set(0,.76-d.shades*.62,.6+d.shades*.05);this.shades.rotation.z=d.shades*.5;this.crown.rotation.z=d.crown*.35;this.crown.position.y=1.28+d.crown*.25}
    return this;
  }
  hide(){this.root.visible=false}
  headPos(){this.root.updateMatrixWorld(true);return new THREE.Vector3(0,1.5,0).applyMatrix4(this.head.matrixWorld)}
}
export const walk=(t,s=1,f=11)=>{const a=Math.sin(t*f)*s;return{la:a,ra:-a,ll:-a*.9,rl:a*.9}};
