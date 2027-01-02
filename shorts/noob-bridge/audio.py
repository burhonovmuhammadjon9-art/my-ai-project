"""Every sound in the Short, synthesised from scratch. usage: python3 audio.py out.wav"""
import sys, numpy as np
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
# ---- score
groove(0,11.45,['C','G','Am','F'],False)
tune(0,[(76,.25),(79,.25),(84,.5),(0,.25),(83,.25),(79,.5), (0,.5)],.13)
tune(4,[(72,.25),(76,.25),(81,.5),(79,.25),(76,.25),(72,.5)],.11)
tune(6,[(77,.25),(81,.25),(84,.25),(86,.25),(0,.0)],.11)
tune(8,[(76,.25),(79,.25),(84,.25),(79,.25),(76,.25),(79,.25),(84,.5)],.12)
for c,t in(('Am',11.6),('F',13.6),('Am',15.5)): put(music,t,pad([m-12 for m in CH[c]]+CH[c][1:2],2.15 if t<15 else 2.4,.5),.24,0,.5)
for t,m in((11.9,76),(12.4,72),(13,69),(13.9,72),(14.4,77),(14.9,79),(15.5,81),(16.0,83),(16.5,84)): put(music,t,bell(m,1.6),.17,.15,.6)
for t in(15.5,16.0,16.5,17.0,17.35,17.65): # heartbeat
    put(music,t,sweep(70,42,.16)*env(.16,.004,3),.75); put(music,t+.16,sweep(62,40,.14)*env(.14,.004,3),.5)
put(music,19.75,pad([53,57,60,65],1.45,.9),.30,0,.5); put(music,21.15,pad([55,59,62,67,71],1.95,.3),.42,0,.5)
for i in range(14): put(music,19.9+i*.0893*1.0,pluck([65,69,72,77][i%4]+(12 if i>7 else 0),.3),.05+.008*i,(-1)**i*.4,.5)
for i,m in enumerate((79,83,86,91,86,91,95,98)): put(music,21.15+i*.2,bell(m,1.4),.16,(-1)**i*.3,.6)
for i in range(16): put(music,22.0+i*.0625,clap(),.04+.02*i)
put(music,23,filt(noise(1.6),'high',5000)*env(1.6,.002,5),.3,0,.3)
groove(23,33.48,['C','G','Am','F','C'],True)
tune(23,[(84,.5),(83,.25),(84,.25),(86,.5),(79,.5), (83,.5),(86,.25),(84,.25),(83,.5),(79,.5), (81,.5),(84,.25),(83,.25),(81,.5),(76,.5), (77,.5),(81,.25),(84,.25),(86,.5),(84,.5),
  (88,.5),(86,.25),(84,.25),(79,.5),(84,.5),(83,.25),(86,.25)],.21)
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
put(sfx,0,boing(300,.28),.35); put(sfx,.7,sweep(1300,260,.72)*np.minimum(T(.72)/.1,1),.13); splash(1.42); put(sfx,1.45,tick(60),.3)
for i,m in enumerate((72,79,84)): put(sfx,2.5+i*.06,bell(m,.4),.22,0,.2)
say(2.95,"lol it's impossible",118,end=.9); say(4.45,"watch me!",290,.34,.07,1.35); put(sfx,4.35,boing(330,.22),.25)
put(sfx,6,boing(280,.25),.4)
for i in range(4): put(sfx,6.1+i*.16,whoosh(.17,600,3000),.35,(-1)**i*.3)
put(sfx,6.85,tick(64),.35)
for i in range(8): put(sfx,6.97+i*.076,whoosh(.08,300,1400),.75,(-1)**i*.25)
put(sfx,7.58,sweep(1500,180,.5)*env(.5,.01,1.2),.26); put(sfx,7.95,tick(67),.38)
put(sfx,8.15,filt(noise(1.0),'band',[90,1500])*np.minimum(T(1.0)/.25,1)*np.minimum((1-T(1.0))/.1,1),.85); put(sfx,8.45,sweep(220,1500,.62),.13)
put(sfx,9.07,sweep(140,40,.35)*env(.35,.002,4)+filt(noise(.35),'low',3000)*env(.35,.001,6),.95,0,.4); put(sfx,9.1,tick(71),.35)
for i in range(7): put(sfx,9.1+i*.02,bell(84+rs.randint(14),.2),.07,rs.uniform(-.6,.6),.3)
put(sfx,9.25,whoosh(.32,400,4000),.7); put(sfx,9.55,land(),1.1); put(sfx,9.55,filt(noise(.18),'low',700)*env(.18,.001,4),1.3,0,.15); put(sfx,9.8,sweep(700,230,.38)*np.sin(np.pi*T(.38)/.38),.16); put(sfx,9.6,tick(74),.3)
for i in range(13): put(sfx,10.2+i*.1,boing(240+i*22,.14),.2,rs.uniform(-.4,.4)); put(sfx,10.3+i*.077,tick(64+i),.2)
for i in range(5): splash(10.75+i*.15,.38,rs.uniform(-.4,.4))
put(sfx,11.3,tick(88),.35,0,.4); put(sfx,11.5,sweep(110,38,.9)*env(.9,.004,4),.7,0,.4)
put(sfx,11.5,filt(noise(6.4),'band',[250,700])*.5*(1+.4*np.sin(2*np.pi*.35*T(6.4)))*np.minimum(T(6.4)/.5,1),.10)
say(11.9,"just quit, bro.",105,.36,.065,.85)
for i in range(5): put(sfx,13.4+i*.33,land(),.28-.045*i,.3)
say(14.1,"...one more try.",245,.34,.062,1.2)
put(sfx,15.5,whoosh(1.1,150,1600),.55,0,.4)
put(sfx,17,sweep(900,170,.9)*np.minimum(T(.9)/.15,1),.15); put(sfx,17,filt(noise(.9),'band',[300,2500])*(T(.9)/.9)**2,.8)
put(sfx,17.92,sweep(120,32,.7,.6)*env(.7,.002,4),1.25,0,.25); put(sfx,17.92,filt(noise(.3),'low',900)*env(.3,.001,5),1.2,0,.25)
for i,m in enumerate((60,64,62,67)): put(sfx,18.02+i*.07,pluck(m,.08),.2)            # bricks clatter
put(sfx,18.62,tick(84),.16); put(sfx,18.95,boing(420,.16),.22); say(18.98,"wait",300,.26,.07,1.5)
put(sfx,20.0,whoosh(1.9,200,3200),.38,0,.4)
for i in range(4): put(sfx,23+i*.5,boing(300+i*45,.22),.24); put(sfx,23.5+i*.5,land(),.5)
put(sfx,25,clap(),.9,0,.4); put(sfx,25,filt(noise(.5),'high',2000)*env(.5,.001,6),.5,0,.3)
for i,m in enumerate((72,76,79,84,88,91)): put(sfx,25+i*.07,bell(m,1.3),.30,(-1)**i*.3,.4)
put(sfx,26.5,sweep(900,300,.18)*env(.18,.003,3),.28); put(sfx,26.68,pluck(50,.12),.35); say(26.75,"wait... how?!",135,.38,.062,1.9)
say(27.8,"use my bridge!",280,.34,.058,1.25)
for i in range(6): put(sfx,28.85+i*.2,boing(190+i*25,.14),.24); put(sfx,29.05+i*.2,land(),.36)
put(sfx,30.03,filt(noise(.14),'band',[700,5000])*env(.14,.001,6),1.5,0,.3); [put(sfx,30.05+i*.05,bell(m,.8),.2,0,.4) for i,m in enumerate((84,88,91))]
for i,m in enumerate((67,72,76,84)): put(sfx,30.5+i*.08,pluck(m,.3),.4,0,.3)
for i in range(7): put(sfx,32.3+i*.165,land(),.34,(-1)**i*.15)
# ---- mix
ir=rs.randn(int(SR*1.3),2)*np.exp(-5*T(1.3))[:,None]; ir/=np.sqrt((ir**2).sum(0)); rev=np.stack([fftconvolve(wet[:,c],ir[:,c])[:len(wet)] for c in(0,1)],1)
e=np.abs(sfx).max(1); k=int(SR*.06); e=np.convolve(e,np.ones(k)/k,'same'); duck=1/(1+1.3*np.clip(e,0,1))
mix=(music*duck[:,None]*.72+sfx*.85+rev*.55)
mix[:SR*3]+=0; out=mix[:N]; tail=mix[N:N+SR//2]; out[:len(tail)]+=tail*.6      # ring-out wraps round so the loop is seamless
out=np.tanh(out*1.25); out/=np.abs(out).max()/.93
wavfile.write(sys.argv[1],SR,(out*32767).astype(np.int16))
