cd "$(dirname "$0")"; python3 - <<'P'
import json,base64
d=json.load(open("../tts/d.json"));d["S"]=[.3,3.6,7.1,10.2,13.5,16.9,20.35,23.8,27.9,32.6]
d["L"]=[x.replace("сто один","сто\u00a0один") for x in d["L"]];json.dump(d,open("../tts/vo.json","w"),ensure_ascii=False)
ff="".join("@font-face{font-family:Rubik;font-weight:900;src:url(data:font/woff2;base64,%s);unicode-range:%s}"%(base64.b64encode(open(f"node_modules/@fontsource/rubik/files/rubik-{s}-900-normal.woff2","rb").read()).decode(),u) for s,u in(("cyrillic","U+0400-04FF"),("latin","U+0000-00FF")))
open("head.html","w").write("<meta charset=utf8><style>"+ff+"body{margin:0}</style><span style='font:900 9px Rubik'>Аа1</span><script>window.VO="+json.dumps(d,ensure_ascii=False)+"</script>")
P
npx esbuild main.js --bundle --outfile=b.js --log-level=error && (cat head.html; echo '<script>document.fonts.load("900 20px Rubik","Аа1").then(()=>{const s=document.createElement("script");s.src="b.js";document.body.append(s)})</script>')>i.html
