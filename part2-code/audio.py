# Synthesises music + sound effects, adds the four voice clips once each. usage: python3 audio.py out.wav
import numpy as np, wave, sys, os
SR=44100; D=18; N=SR*D; rs=np.random.RandomState(3); H=os.path.dirname(os.path.abspath(__file__))
mus=np.zeros(N); fx=np.zeros(N); vo=np.zeros(N)
def add(b,s,t,g=1):
    i=int(t*SR); s=s[:max(0,N-i)]; b[i:i+len(s)]+=s*g
T=lambda d:np.arange(int(d*SR))/SR
def tone(f0,f1,d,dec=6,harm=(1,.3,.1)):
    t=T(d); ph=2*np.pi*np.cumsum(np.geomspace(f0,f1,len(t)))/SR
    return sum(a*np.sin(ph*(k+1)) for k,a in enumerate(harm))*np.exp(-dec*t)*np.minimum(1,t*400)*np.minimum(1,(d-t)*100)
def noise(d,lo,hi,dec=8):
    n=int(d*SR); F=np.fft.rfft(rs.randn(n)); f=np.fft.rfftfreq(n,1/SR); F[(f<lo)|(f>hi)]=0; x=np.fft.irfft(F,n); return x/np.abs(x).max()*np.exp(-dec*T(d))*np.minimum(1,T(d)*300)
def whoosh(d,lo=300,hi=3000): return noise(d,lo,hi,0)*np.sin(np.pi*T(d)/d)**2
kick=tone(140,45,.18,16,(1,)); hat=noise(.05,6000,14000,70); sn=noise(.14,900,7000,28)+tone(220,160,.14,25)*.5
m=lambda n:440*2**((n-69)/12)
def pluck(n,d=.2): return tone(m(n),m(n),d,14,(1,.5,.35,.15,.1))
def bass(n,d=.17): return tone(m(n),m(n),d,8,(1,.6,.3))
# original chase tune, 176 bpm
b=60/176; ch=[45,45,41,43]; mel=[69,72,76,72,77,76,72,69, 69,72,76,79,77,76,74,72, 65,69,72,69,77,76,72,69, 67,71,74,79,81,79,76,71]
def chase(a,z):
    k=0; t=a
    while t<z-.05:
        root=ch[(k//8)%4]; add(mus,bass(root if k%2==0 else root+12),t,.5); add(mus,pluck(mel[k%32]),t,.3)
        add(mus,hat,t,.16)
        if k%2==0: add(mus,kick,t,.7)
        if k%4==2: add(mus,sn,t,.3)
        t+=b/2; k+=1
chase(0,8.62); chase(9.85,11.0)
for i,n in enumerate([60,64,67,72,76,79]): add(mus,pluck(n+12,.5),14.75+i*.07,.4)
for i,(n,c) in enumerate([(72,(48,64,67)),(76,(48,64,67)),(79,(53,65,69))]):
    add(mus,tone(m(n),m(n),.6,4,(1,.2)),15.05+i*.32,.32)
    for q in c: add(mus,tone(m(q),m(q),.6,4,(1,.2)),15.05+i*.32,.14)
# footsteps
def steps(a,z,per,s,g):
    t=np.ceil(a/per)*per
    while t<z: add(fx,s,t,g); t+=per
tap=noise(.06,300,2500,50)+tone(190,110,.06,35,(1,)); st=tone(85,38,.24,13,(1,.3))+noise(.24,60,350,20)*.5
steps(0,8.2,np.pi/15.5,tap,.22); steps(10.5,11.0,np.pi/15.5,tap,.22); steps(0,8.6,np.pi/11,st,.5)
def snap(t): add(fx,noise(.04,1500,7000,60),t,.32); add(fx,tone(900,500,.05,40),t,.2)
for t in np.arange(1.75,3.9,.37): snap(t)
growl=lambda d,f=62:sum(np.sign(np.sin(2*np.pi*f*q*T(d)+3*np.sin(2*np.pi*23*T(d))))*.3 for q in(1,1.51))*np.sin(np.pi*T(d)/d)
def lp(x,k): return np.convolve(x,np.ones(k)/k,'same')
add(fx,lp(growl(1.2),50),1.85,.7); add(fx,whoosh(.25),3.87,.4)
for r in range(6):
    for q in(0,.06): add(fx,noise(.07,400,2600,40)+tone(420-r*25,250,.07,30),5.08+r*.07+q,.3)
def boom(t,g=1): add(fx,tone(120,32,.6,7,(1,.4)),t,.95*g); add(fx,noise(.5,100,4000,9),t,.6*g)
boom(5.8)
for i in range(14): add(fx,noise(.06,500,3000,45)+tone(500+rs.rand()*400,300,.06,35),5.95+rs.rand()*.95,.22)
add(fx,whoosh(.35,500,5000),7.8,.4); add(fx,tone(300,900,.12,12),8.24,.25)
sl=T(.75); add(fx,np.sin(2*np.pi*np.cumsum(np.geomspace(500,1900,len(sl)))/SR+4*np.sin(2*np.pi*9*sl))*np.sin(np.pi*sl/.75)**.5,8.67,.28)
boom(9.51,.9)
for i in range(16): add(fx,tone(300+rs.rand()*500,700+rs.rand()*500,.09,25,(1,)),9.55+rs.rand()*.3,.2)
for i,n in enumerate([84,88,91]): add(fx,tone(m(n),m(n),.5,7,(1,.2)),9.87+i*.05,.2)
add(fx,tone(500,130,.35,7),11.0,.35)
for t in np.arange(11.1,13.3,.55): add(fx,st,t,.55*(1 if t<12 else .5))
dr=T(1.75); add(fx,(np.sin(2*np.pi*55*dr)+np.sin(2*np.pi*58.3*dr)+.5*np.sin(2*np.pi*110*dr))*np.sin(np.pi*dr/1.75),11.75,.17)
for t in(12.05,12.6,13.1): add(fx,tone(70,45,.14,18,(1,)),t,.7); add(fx,tone(62,42,.14,18,(1,)),t+.16,.5)
for i in range(6): add(fx,tone(1400+i*260,1500+i*260,.35,10,(1,)),14.74+i*.05,.13)
add(fx,whoosh(.3,200,1500),15.2,.3); add(fx,tone(500,950,.22,5),15.45,.22)
for t in np.arange(16.05,17.2,.075): add(fx,noise(.04,700,3500,60)+tone(330+rs.rand()*150,250,.04,50),t,.17+.12*(t>16.5))
for t in(16.45,16.6,16.72,16.88,17.0,17.12): add(fx,noise(.09,1800,10000,45),t,.55)
for n in(45,51,57,63): add(mus,tone(m(n),m(n),.7,3.5,(1,.6,.4,.2)),17.25,.24)
boom(17.25,.6)
def voice(name,t,pitch=1,g=1,cut=None):
    w=wave.open(f'{H}/voices/{name}.wav'); x=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768.
    x=np.interp(np.arange(0,len(x),pitch),np.arange(len(x)),x)
    if cut: x=x[:int(cut*SR)]; x[-2000:]*=np.linspace(1,0,2000)
    a=np.abs(x); e=[a[i:i+2205].max() for i in range(0,len(x),2205)]; print(name,round(len(x)/SR,2),' '.join(f'{v/a.max():.1f}' for v in e)); add(vo,x/a.max(),t,g)
voice('run',.35,g=.95,cut=.6); voice('blocks',4.5,g=.95,cut=.6); voice('banana_slow',7.2,g=.95); voice('mama',13.68,1.18,.95,.45)
duck=1-.6*np.clip(lp(np.abs(vo),6000)*8,0,1)
mix=np.tanh((mus*.5*duck+fx*.62*duck+vo*.95)*1.05); mix[-1500:]*=np.linspace(1,0,1500); mix*=.93/np.abs(mix).max()
w=wave.open(sys.argv[1],'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype('<i2').tobytes())
