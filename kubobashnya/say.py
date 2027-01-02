from piper import PiperVoice, SynthesisConfig
import numpy as np,wave,json
T="/tmp/claude-0/s/856621870388/scratchpad/tts/"
L=["Эту башню ещё никто не прошёл!","Но новичок Тёма всё равно нажал на старт.","Плитки исчезают прямо под ногами.","Одна ошибка, и ты снова в начале!","Он упал сто раз, и встал сто один!","Вдруг мимо пролетает лучший игрок сервера.","И срывается на самом последнем прыжке!","Тёма мог победить один. Но он протянул руку.","И тут открылись ворота, которые ждали двоих!","А ты бы помог сопернику? Или побежал к финишу?"]
d=T+"vits-piper-ru_RU-dmitri-medium/ru_RU-dmitri-medium.onnx"
v=PiperVoice.load(d);D=[]
for i,s in enumerate(L):
  cs=list(v.synthesize(s,SynthesisConfig(length_scale=1.07,noise_scale=.6)))
  x=np.concatenate([c.audio_float_array for c in cs]);sr=cs[0].sample_rate
  k=np.where(abs(x)>.015)[0];x=x[max(0,k[0]-300):k[-1]+1500]
  w=wave.open(T+f"{i}.wav","wb");w.setparams((1,2,sr,0,"NONE",""));w.writeframes((x/abs(x).max()*30000).astype("<i2").tobytes());w.close();D.append(round(len(x)/sr,2))
json.dump({"L":L,"D":D},open(T+"d.json","w"),ensure_ascii=False)
print(sr,D,sum(D))
