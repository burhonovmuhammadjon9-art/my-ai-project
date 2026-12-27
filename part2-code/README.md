# Қисми 2 бо код (Three.js)
```
npm install
npx esbuild scene.js --bundle --outfile=bundle.js
node render.js frames frames 30 4
python3 audio.py mix.wav
ffmpeg -framerate 30 -i frames/f%04d.jpg -i mix.wav -vf scale=1080:1920,format=yuv420p -crf 19 -shortest part2.mp4
```
Барои рендер Playwright бо Chromium лозим аст, барои садо Python бо numpy.
