"""Synth, sound effects and mixer shared by every level: all numpy, no samples."""
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR=44100; DUR=33.5; N=int(SR*DUR); rs=np.random.RandomState(4)
music=np.zeros((N+SR*3,2)); sfx=np.zeros_like(music); wet=np.zeros_like(music)
T=lambda d: np.arange(int(SR*d))/SR
hz=lambda m: 440*2**((m-69)/12)
def put(bus,t,x,g=1,pan=0,rev=0):
    i=int(t*SR); 
    if i<0 or i>=N: return
    x=np.asarray(x)*g; s=np.stack([x*np.sqrt((1-pan)/2),x*np.sqrt((1+pan)/2)],1)*1.3; n=min(len(s),len(bus)-i)
    bus[i:i+n]+=s[:n]; wet[i:i+n]+=s[:n]*rev
def filt(x,kind,f): return sosfilt(butter(2,np.array(f)/(SR/2),kind,output='sos'),x)
noise=lambda d: rs.uniform(-1,1,int(SR*d))
def env(d,a=.004,k=5): t=T(d); return np.minimum(t/a,1)*np.exp(-k*t/d)*np.minimum((d-t)/.005,1)
saw=lambda f,t: sum(np.sin(2*np.pi*f*k*t)/k for k in range(1,9))*.6
sq=lambda f,t: sum(np.sin(2*np.pi*f*k*t)/k for k in (1,3,5,7))*.8
def sweep(f0,f1,d,curve=1): t=T(d); f=f0*(f1/f0)**((t/d)**curve); return np.sin(2*np.pi*np.cumsum(f)/SR)
# ---- instruments
def pluck(m,d=.35): t=T(d); return sq(hz(m),t)*env(d,.003,6)*.5
def bell(m,d=1.2): t=T(d); f=hz(m); return (np.sin(2*np.pi*f*t)+.4*np.sin(2*np.pi*f*2.01*t)*np.exp(-4*t)+.2*np.sin(2*np.pi*f*4.1*t)*np.exp(-9*t))*env(d,.003,5)
def bass(m,d=.24): t=T(d); return (np.sin(2*np.pi*hz(m)*t)+.35*sq(hz(m),t))*env(d,.005,2.6)
def lead(m,d): t=T(d); f=hz(m)*(1+.004*np.sin(2*np.pi*5.5*t)*np.minimum(t/.15,1)); p=2*np.pi*np.cumsum(f)/SR; return sum(np.sin(p*k)/k for k in(1,3,5))*np.minimum(t/.01,1)*np.exp(-1.6*t)*np.minimum((d-t)/.02,1)
def pad(ms,d,a=.4): t=T(d); x=sum(saw(hz(m)*q,t) for m in ms for q in(.997,1.003)); return filt(x,'low',1100)*np.minimum(t/a,1)*np.minimum((d-t)/.35,1)/len(ms)
kick=lambda: sweep(150,46,.2,.5)*env(.2,.002,4)
clap=lambda: filt(noise(.16),'band',[900,5200])*env(.16,.002,6)
hat=lambda d=.05: filt(noise(d),'high',7500)*env(d,.001,6)
CH={'C':[60,64,67],'G':[59,62,67],'Am':[57,60,64],'F':[57,60,65]}; RT={'C':36,'G':43,'Am':45,'F':41}
def groove(t0,t1,chords,full):
    """0.5 s beat, one chord per 2 s bar"""
    b=0
    while t0+b*.25<t1-.01:
        t=t0+b*.25; c=chords[int(b//8)%len(chords)]
        if b%2==0: put(music,t,kick(),.85)
        if b%4==2: put(music,t,clap(),.42,0,.12)
        put(music,t,hat(),.16 if b%2 else .09,.25)
        if b%2 or b%8==0: put(music,t,bass(RT[c]),.42)
        arp=CH[c]; put(music,t,pluck(arp[b%3]+12),.17,-.35,.15); put(music,t+.125,pluck(arp[(b+1)%3]+(24 if full else 12),.2),.10,.4,.2)
        if b%8==0: put(music,t,pad(CH[c],min(2.05,t1-t),.05),.10 if not full else .17,0,.2)
        b+=1
def tune(t0,notes,g=.2):
    t=t0
    for m,d in notes:
        if m: put(music,t,lead(m,min(d*.98,.9)),g,.08,.22)
        t+=d
# ---- effects
whoosh=lambda d=.45,lo=300,hi=3500: filt(noise(d),'band',[lo,hi])*np.sin(np.pi*T(d)/d)**2
boing=lambda f=260,d=.3: sweep(f,f*2.3,d)*env(d,.004,3)
def splash(t,g=1,pan=0):
    put(sfx,t,filt(noise(.7),'low',1400)*env(.7,.004,5),.85*g,pan,.15); put(sfx,t,sweep(190,45,.35)*env(.35,.002,4),.8*g,pan); put(sfx,t+.02,filt(noise(.9),'high',4500)*env(.9,.05,4),.16*g,pan)
    for i in range(6): put(sfx,t+.03+i*.028,pluck(64-i*4+rs.randint(3),.09),.28*g,pan)   # body pops apart
tick=lambda m: bell(m,.18)
land=lambda: sweep(210,80,.11)*env(.11,.002,3)+filt(noise(.11),'low',2500)*env(.11,.001,6)*.5
def say(t,text,base,g=.34,rate=.052,end=1.0):
    """gibberish voice: one tiny formant blip per letter"""
    n=len(text)
    for i,ch in enumerate(text):
        if not ch.isalnum(): t+=rate*(1.3 if ch in'.,?!' else .7); continue
        f=base*(1+.16*np.sin(ord(ch)*2.3))*(1+(end-1)*i/n); d=rate*1.25; tt=T(d); x=saw(f,tt)
        v={'a':800,'e':500,'i':320,'o':560,'u':380}.get(ch.lower(),900+37*(ord(ch)%23))
        put(sfx,t,(filt(x,'band',[v*.75,v*1.3])*1.6+x*.25)*env(d,.006,2),g,0,.06); t+=rate
def mixdown(path):
    # ---- mix
    ir=rs.randn(int(SR*1.3),2)*np.exp(-5*T(1.3))[:,None]; ir/=np.sqrt((ir**2).sum(0)); rev=np.stack([fftconvolve(wet[:,c],ir[:,c])[:len(wet)] for c in(0,1)],1)
    e=np.abs(sfx).max(1); k=int(SR*.06); e=np.convolve(e,np.ones(k)/k,'same'); duck=1/(1+1.3*np.clip(e,0,1))
    mix=(music*duck[:,None]*.72+sfx*.85+rev*.55)
    mix[:SR*3]+=0; out=mix[:N]; tail=mix[N:N+SR//2]; out[:len(tail)]+=tail*.6      # ring-out wraps round so the loop is seamless
    out=np.tanh(out*1.25); out/=np.abs(out).max()/.93
    wavfile.write(path,SR,(out*32767).astype(np.int16))
