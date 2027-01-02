"""Level 3 soundtrack. usage: python3 audio3.py out.wav"""
import sys
from synth import *
# ---- score: bouncy island tune
groove(0,9.45,['F','C','G','C'],False)
tune(0,[(81,.25),(84,.25),(89,.5),(88,.25),(84,.25),(81,.5)],.13); tune(4.35,[(84,.25),(88,.25),(91,.5)],.12)
tune(5.5,[(79,.25),(84,.25),(88,.25),(84,.25),(86,.25),(83,.25),(79,.5)],.11); tune(8,[(84,.125),(88,.125),(91,.125),(88,.125)]*3,.10)
put(music,9.6,pad([57,60,64],1.5,.3),.22,0,.5); put(music,11.1,pad([53,57,60,64],1.5,.2),.22,0,.5)
for t,m in((9.8,76),(10.2,72),(10.6,69),(11.2,77),(11.45,81),(11.7,84)): put(music,t,bell(m,1.2),.15,.15,.5)
# sneaky: tiptoe plucks while it creeps up
for i in range(18):
    t=12.5+i*.25; 
    if 15.0<t<15.6: continue
    put(music,t,pluck([57,60,64,63,57,60,65,64][i%8],.16),.30,(-1)**i*.2,.15); i%2 or put(music,t,bass([45,41][(i//8)%2],.16),.32)
put(music,17.15,pad([57,60,64,67],2.0,.3),.26,0,.6); put(music,18.9,pad([53,57,60,64],1.7,.4),.30,0,.6)
for i,m in enumerate((72,76,79,76,81,79,84,86)): put(music,17.4+i*.38,bell(m,1.5),.16,(-1)**i*.25,.6)
put(music,20.5,pad([55,59,62],1.2,.3),.25,0,.4); put(music,21.7,pad([60,64,67,71],1.35,.1),.42,0,.5)
for i,m in enumerate((84,88,91,96,91,96,100)): put(music,21.7+i*.12,bell(m,1.2),.18,(-1)**i*.3,.6)
for i in range(16): put(music,22.0+i*.0625,clap(),.04+.02*i)
groove(23,33.48,['F','C','G','Am','F','C'],True); put(music,23,filt(noise(1.6),'high',5000)*env(1.6,.002,5),.3,0,.3)
tune(23,[(89,.5),(88,.25),(84,.25),(81,.5),(84,.5),(88,.5),(91,.25),(88,.25),(84,.75),(0,.25),(86,.5),(83,.25),(86,.25),(91,.5),(88,.5),(84,.5),(88,.5),(81,.5),(84,.5),(89,.5),(88,.25),(84,.25),(86,.25),(88,.25),(84,.5)],.2)
# ---- effects
def splash(t,g=1,pan=0):
    put(sfx,t,filt(noise(.7),'band',[500,5200])*env(.7,.01,4),.75*g,pan,.25); put(sfx,t,sweep(240,70,.25)*env(.25,.002,4),.7*g,pan)
    for i in range(7): put(sfx,t+.12+i*.05,sweep(500+rs.randint(700),1300+rs.randint(700),.05)*env(.05,.004,3),.10*g,rs.uniform(-.5,.5))
def eep(t,f0,f1,d=.22,g=.3): # the finish line's voice: a big soft squeak
    tt=T(d); f=f0*(f1/f0)**(tt/d)*(1+.03*np.sin(2*np.pi*17*tt)); p=2*np.pi*np.cumsum(f)/SR
    put(sfx,t,(np.sin(p)+.45*np.sin(2*p)+.2*np.sin(3*p))*np.minimum(tt/.015,1)*np.minimum((d-tt)/.05,1),g,0,.2)
thump=lambda t,g=1: (put(sfx,t,sweep(120,42,.24)*env(.24,.002,4),g,0,.1),put(sfx,t,filt(noise(.2),'low',900)*env(.2,.002,6),.6*g))
spawn=lambda t: [put(sfx,t+i*.06,bell(m,.4),.2,0,.2) for i,m in enumerate((72,79,84))]
put(sfx,0,boing(300,.28),.35); put(sfx,.05,boing(210,.28),.25); eep(.27,420,900,.25,.36); put(sfx,.5,whoosh(.6,200,2500),.7); thump(1.18,.5); splash(1.42,1,-.2); splash(1.47,.7,.2); put(sfx,1.45,tick(60),.35); eep(1.75,500,380,.18,.16)
spawn(2.5); say(2.9,"did it just move?!",130,.38,.06,1.7); say(4.35,"get it!!",300,.38,.08,1.4)
for i in range(3): put(sfx,4.35+i*.35,boing(330,.16),.18)
put(sfx,5.5,boing(300,.25),.35); put(sfx,5.85,whoosh(.4,300,3500),.9,.3); eep(5.9,500,820,.2,.3); splash(6.45,.9,-.1); put(sfx,6.4,tick(64),.35)
put(sfx,6.7,filt(noise(1.1),'band',[120,1800])*np.linspace(1,.12,len(T(1.1)))*np.minimum(T(1.1)/.05,1),1.0); eep(6.88,800,330,.25,.3); splash(7.0,.6)
put(sfx,7.75,sweep(140,40,.35)*env(.35,.002,4)+filt(noise(.35),'low',3000)*env(.35,.001,6),.7,0,.5); put(sfx,7.75,tick(68),.35); eep(7.85,500,700,.1,.2)
for i in range(13): put(sfx,8+i*.1,boing(240+i*22,.14),.18,rs.uniform(-.4,.4)); put(sfx,8.1+i*.1,tick(64+i),.2)
for i in range(4): put(sfx,8.05+i*.35,whoosh(.3,300,3000),.6,(-1)**i*.5); i and splash(8.35+i*.27,.4,rs.uniform(-.4,.4))
for i,f in enumerate((700,820,940)): eep(8.95+i*.13,f,f*1.15,.09,.2)
put(sfx,9.5,tick(88),.3,0,.4); put(sfx,9.5,land(),.6); say(9.8,"ugh. forget it.",112,.38,.066,.8); put(sfx,11.05,boing(420,.15),.25); say(11.2,"pizza?",280,.36,.085,1.5)
munch=lambda t,g=.3: [put(sfx,t+i*.09,filt(noise(.05),'band',[900,3800])*env(.05,.002,4),g) for i in range(3)]
for t in(12.85,13.5,14.45,15.0,15.95,16.5): munch(t,.34)
for t,g in((13.3,.25),(13.9,.45),(14.35,.5),(14.8,.65),(15.75,.75),(16.25,.9)): thump(t+.28,g)
for i in range(4): eep(15.15+i*.1,[620,700,620,780][i],[640,720,640,800][i],.08,.13)      # innocent whistling
thump(17.02,1.4); put(sfx,17.05,pluck(50,.12),.3); eep(17.6,520,400,.35,.22); eep(18.2,480,360,.35,.18)
for i in range(10): put(sfx,17.4+i*.11,pluck(40,.05),.12)
say(18.8,"want some?",275,.34,.075,1.35); eep(19.7,420,620,.3,.22)
put(sfx,20.55,whoosh(.35,500,4000),.5); put(sfx,20.95,filt(noise(.12),'low',2200)*env(.12,.001,5),1.3); [munch(20.98+i*.2,.55) for i in range(4)]
for i,f in enumerate((600,760,960)): eep(21.7+i*.12,f,f*1.25,.13,.32)
for i in range(3): thump(22.2+i*.5-.5+.5*(i>5),.35)
say(21.95,"awww!",150,.36,.11,.8)
thump(23,1.3); splash(23,1); put(sfx,23,filt(noise(3),'band',[300,2600])*(.7+.3*np.sin(2*np.pi*1.1*T(3)))*np.minimum(T(3)/.1,1)*np.minimum((3-T(3))/.3,1),.24)
for t,f in((23.5,700),(24.4,800),(25.3,900)): eep(t,f,f*1.5,.25,.22)
put(sfx,26,filt(noise(.5),'high',2000)*env(.5,.001,6),.55,0,.3); [put(sfx,26+i*.07,bell(m,1.3),.3,(-1)**i*.3,.4) for i,m in enumerate((72,77,81,84,89,93))]
say(27.3,"3 wins!",135,.38,.09,1.4); say(28.9,"3 friends!",290,.36,.08,1.3); [eep(29.75+i*.14,f,f*1.3,.14,.28) for i,f in enumerate((640,860))]
for t in(28,29): put(sfx,t,filt(noise(.4),'high',2000)*env(.4,.001,6),.35,0,.3)
for i,m in enumerate((67,72,76,84)): put(sfx,30.5+i*.08,pluck(m,.3),.4,0,.3)
for t in(31.0,31.9): eep(t,210,170,.5,.10)   # asleep again
for i in range(14): put(sfx,32.3+i*.082,land(),.26,(-1)**i*.25)
mixdown(sys.argv[1])
