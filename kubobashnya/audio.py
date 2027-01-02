import numpy as np,wave,json
sr=44100;N=36*sr;T="../tts/";d=json.load(open(T+"vo.json"));rng=np.random.default_rng(4)
mus=np.zeros((N,2));fx=np.zeros((N,2));vo=np.zeros(N)
def add(b,x,t,g=1,p=0):
  i=int(t*sr)
  if i>=N:return
  x=x[:N-i]*g;b[i:i+len(x),0]+=x*(1-max(0,p));b[i:i+len(x),1]+=x*(1+min(0,p))
tt=lambda s:np.arange(int(s*sr))/sr
f=lambda m:440*2**((m-69)/12)
def lp(x,fc):
  X=np.fft.rfft(x);q=np.fft.rfftfreq(len(x),1/sr);return np.fft.irfft(X/(1+(q/fc)**4),len(x))
def hp(x,fc):return x-lp(x,fc)
def tri(ph):return 2*abs(2*(ph%1)-1)-1
def pluck(m,s=.28,br=6):
  t=tt(s);ph=f(m)*t;return (np.sign(np.sin(6.283*ph))*.25+tri(ph)*.75)*np.exp(-t*br*1.6)*np.minimum(1,t*400)
def pad(ms,s):
  t=tt(s);return sum(np.sin(6.283*f(m)*t*k)*a for m in ms for k,a in((1,1),(1.004,.7),(2,.25)))*np.minimum(1,t*3)*np.minimum(1,(s-t)*3)/len(ms)
def kick():
  t=tt(.3);return np.sin(6.283*(48*t+9*(1-np.exp(-t*28))))*np.exp(-t*11)
def noise(s,dc,lo,hi):
  t=tt(s);return lp(hp(rng.standard_normal(len(t)),lo),hi)*np.exp(-t*dc)
snr=noise(.2,20,900,7000);hat=noise(.06,70,6000,15000);K=kick()
bt=60/132;bar=bt*4
pr=[(57,60,64),(53,57,60),(60,64,67),(55,59,62)]   # Am F C G
mel=[76,0,72,74,0,76,79,0, 77,0,76,72,0,69,72,0, 76,0,79,84,0,83,79,0, 74,0,79,78,0,74,71,0]
def quiet(t):return 23<=t<27.5
for b in range(21):
  c=pr[b%4];t0=b*bar
  if t0>=35.4:break
  for e in range(16):
    t=t0+e*bt/4
    if t>=35.3:continue
    if quiet(t) or 22<t<23:continue
    if t>1.8: 
      if e%4==0:add(mus,K,t,.5)
      if e%8==4:add(mus,snr,t,.28)
      if e%2==0:add(mus,hat,t,.16 if e%4 else .09,.2)
    add(mus,pluck(c[[0,1,2,1][e%4]]+12,.2,9),t,.085,-.35 if e%2 else .35)
    if e%2==0 and t>1.8:
      add(mus,lp(pluck(c[0]-24+(12 if e%4==2 else 0),.24,4),900),t,.5)
      m=mel[(b%4)*8+e//2]
      if m and (6.5<t<20 or t>28.6):add(mus,pluck(m,.34,4),t,.1,.1)
  if t0<35 and not 21.9<t0<23:add(mus,pad(c,bar+.2),t0,.05)
for i,c in enumerate([(53,57,60,64),(60,64,67,71),(55,59,62,67)]):
  add(mus,pad(c,1.7),23+i*1.5,.2)
  for j,m in enumerate(c):add(mus,pluck(m+12,1.2,1.6),23+i*1.5+j*.32,.13)
add(mus,pad((57,60,64,69),1.2)*np.exp(-tt(1.2)*2),35.1,.3)
def sweep(a,b,s,dc=5):
  t=tt(s);return np.sin(6.283*(a*t+(b-a)*t*t/2/s))*np.exp(-t*dc)*np.minimum(1,t*300)*np.minimum(1,(s-t)*100)
def whoosh(s,hi=5000):
  t=tt(s);return lp(hp(rng.standard_normal(len(t)),300),hi)*np.sin(np.pi*t/s)**2
def bell(m,s=.7):
  t=tt(s);return (np.sin(6.283*f(m)*t)+.4*np.sin(6.283*2.76*f(m)*t)*np.exp(-t*9))*np.exp(-t*5)
boom=lambda:lp(noise(.6,7,30,1500),700)*2.2+np.pad(kick(),(0,len(tt(.6))-len(K)))*.8
J=lambda t,g=.15:add(fx,sweep(320,820,.16,9),t,g)
pop=lambda t,g=.25:add(fx,sweep(900,250,.1,18),t,g)
for i in range(5):
  t0=-.35+i*.55;h=(-3+(9+28*(19+i*2))**.5)/14+t0
  add(fx,sweep(1100,260,.9,1.2),max(0,h-1),.045)
  if h<3.2:add(fx,boom(),h,.38)
J(4.75);add(fx,K,5.35,.7);[add(fx,bell(m),5.35+k*.07,.15) for k,m in enumerate((76,79,84,88))]
for k in range(9):J(6.8+.38*(k-.25+.22),.1);pop(6.8+.38*(k+1-.25),.12)
add(fx,sweep(900,180,.95,1),10.42,.16);add(fx,boom(),11.36,.7)
[add(fx,bell(m),11.6+k*.08,.15) for k,m in enumerate((72,76,79,84))]
for t in(13.3,14.05):add(fx,whoosh(.35),t-.25,.5);add(fx,boom(),t,.75);add(fx,sweep(500,1500,.3,4),t+.03,.1)
add(fx,sweep(900,200,.5,2),14.5,.13)
[add(fx,bell(m),14.95+k*.05,.13) for k,m in enumerate((79,84,91))]
for t in(15.15,15.5,15.9,16.25):add(fx,whoosh(.4),t-.2,.3)
J(15.7);add(fx,whoosh(1.3,7000),17.55,.75)
J(20.35,.2);add(fx,sweep(700,300,.4,2),20.9,.12);add(fx,K,21.25,.9);add(fx,noise(.3,14,300,3000),21.25,.4);add(fx,whoosh(.5),20.95,.3)
J(23.05);add(fx,K,23.55,.35);add(fx,bell(88,1),25.7,.1);add(fx,whoosh(.6,3000),25.8,.35);add(fx,K,26.35,.5);[add(fx,bell(m,1),26.4+k*.09,.12) for k,m in enumerate((72,76,79,84))]
for t in(28.05,28.3):J(t-.43,.12);add(fx,bell(81 if t<28.2 else 88),t,.2);add(fx,K,t,.4)
add(fx,lp(rng.standard_normal(int(1.1*sr)),160)*np.sin(np.pi*tt(1.1)/1.1)*5,28.65,.25);[add(fx,bell(m,1.5),28.9+k*.06,.13) for k,m in enumerate((69,72,76,81,84,88))]
for t in(29.4,29.8,30.3,30.7,31.7,32.2,33.2,34.2,35):add(fx,boom(),t,.2);add(fx,noise(.9,4,3000,12000)*(rng.random(int(.9*sr))>.985)*5,t+.1,.15)
pop(33.6,.4);pop(34.6,.4);pop(34.9,.3)
for i,s in enumerate(d["S"]):
  w=wave.open(T+f"{i}.wav");x=np.frombuffer(w.readframes(1<<30),"<i2")/32768
  y=np.interp(np.arange(int(len(x)*sr/w.getframerate()))*w.getframerate()/sr,np.arange(len(x)),x);y=hp(y,80);y=np.tanh(y*1.8)*.62
  k=int(s*sr);y=y[:N-k];vo[k:k+len(y)]+=y
env=np.convolve(abs(vo)>.02,np.ones(6000)/6000,'same');env=np.clip(env*1.6,0,1)
env=np.convolve(env,np.ones(4000)/4000,'same')[:,None]
m=mus*.75*(1-.58*env)+fx*.8*(1-.4*env)+vo[:,None]*1.0
m=np.tanh(m*1.05)*.93;m[-int(.35*sr):]*=np.linspace(1,0,int(.35*sr))[:,None]
w=wave.open("mix.wav","wb");w.setparams((2,2,sr,0,"NONE",""));w.writeframes((m*32000).astype("<i2").tobytes())
