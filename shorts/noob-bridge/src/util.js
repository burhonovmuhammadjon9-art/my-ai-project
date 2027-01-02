export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const lerp=(a,b,k)=>a+(b-a)*k;
export const inv=(a,b,x)=>clamp((x-a)/(b-a));
export const ease=k=>k*k*(3-2*k);
export const easeOut=k=>1-Math.pow(1-k,3);
export const backOut=k=>{const c=1.9;return 1+(c+1)*Math.pow(k-1,3)+c*Math.pow(k-1,2)};
export const mix3=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k));
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
