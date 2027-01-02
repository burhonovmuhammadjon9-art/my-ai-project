import json,wave,re,difflib,numpy as np,sherpa_onnx
from piper import PiperVoice, SynthesisConfig
T="../tts/";d=json.load(open(T+"d.json"));v=PiperVoice.load(T+"vits-piper-ru_RU-dmitri-medium/ru_RU-dmitri-medium.onnx")
a="../asr/sherpa-onnx-whisper-base/base-"
r=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=a+"encoder.int8.onnx",decoder=a+"decoder.int8.onnx",tokens=a+"tokens.txt",language="ru",num_threads=4)
n=lambda s:re.sub(r"[^а-я]","",s.lower().replace("ё","е").replace("101","стоодин").replace("100","сто"))
for i,(s,D) in enumerate(zip(d["L"],d["D"])):
  best=None
  for k in range(7):
    cs=list(v.synthesize(s,SynthesisConfig(length_scale=[.97,1.0,1.03,1.07][k%4],noise_scale=[.3,.5,.667][k%3],noise_w_scale=.6)))
    x=np.concatenate([c.audio_float_array for c in cs]);q=np.where(abs(x)>.015)[0];x=x[max(0,q[0]-300):q[-1]+1500];L=len(x)/22050
    if abs(L-D)>.17:continue
    z=r.create_stream();z.accept_waveform(22050,np.concatenate([x,np.zeros(22050)]).astype("f"));r.decode_stream(z);t=z.result.text
    sc=difflib.SequenceMatcher(None,n(s),n(t)).ratio()
    if best is None or sc>best[0]:best=(sc,t,x)
  if best:
    x=best[2];w=wave.open(T+f"{i}.wav","wb");w.setparams((1,2,22050,0,"NONE",""));w.writeframes((x/abs(x).max()*30000).astype("<i2").tobytes());w.close()
  print(i,best and (round(best[0],2),best[1]))
