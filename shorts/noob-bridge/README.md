# 99 Fails: a blocky obby Short, made entirely in code

33.5 s, 1080x1920, 30 fps. Three.js for the picture, numpy/scipy for the sound. No Roblox Studio, stock media or AI-generated footage.

    npm install && pip install numpy scipy
    ./build.sh            # needs ffmpeg and Playwright; writes noob-bridge.mp4
    LEVEL=2 ./build.sh    # writes level2.mp4
    LEVEL=3 ./build.sh    # writes level3.mp4

- `src/main.js`: shots, cameras and animation (every frame is a function of time)
- `src/world.js`: map, lava, sky and the bridge of fails
- `src/rig.js`: characters and faces
- `src/ui.js`: captions, chat bubbles and fail counter
- `src/level2.js`, `src/level3.js`: the Level 2 and 3 stories
- `synth.py`: shared instruments, effects, voices and mixer
- `audio.py`, `audio2.py`, `audio3.py`: soundtrack for each level
