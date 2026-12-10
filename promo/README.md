# Promo videos (made FROM the running app)

Scripts that drive the real app with Playwright, record it, and assemble the videos with ffmpeg.
Nothing here changes the emulator. Output goes to `promo/out/` (not in git); set `PROMO_OUT=/some/dir` to move it.

Needs: Node + Playwright (Chromium), ffmpeg, Python 3 with numpy and Pillow, and `node serve.js` running (http://localhost:8048;
start it with `setsid nohup node serve.js &` so it is not stopped between commands).
Run from this folder, with `NODE_PATH` pointing to Playwright if it is installed globally: `NODE_PATH=$(npm root -g) node trailer.js`.

## Videos made
| File | What | Size |
|---|---|---|
| `zeddesk-trailer.mp4` | trailer, 16:9 | about 44 s, 1920x1080 |
| `zeddesk-tour.mp4` (+ `-720p`) | tour of all machines, 16:9 | about 2:36 |
| `zeddesk-portrait.mp4` | portrait, 9:16 | about 56 s, 1080x1920 |
| `zeddesk-tiktok.mp4` | TikTok cut, 9:16 | about 38 s, 1080x1920 |
| `*-phone.mp4` | same videos for phones that cannot play the first files: H.264 Main profile, stereo 48 kHz, 720p | 4-10 MB |

What is in them:
- **Intro (all videos):** ten quick 80s slides (a blip each), then the tag "Remember the 80s?" with the voice, then the white screen with the copyright line in the Spectrum's own ROM font, then the tape stripes while the zeddesk title loads in rows, then the rainbow stripes. Made in the page by `intro2.js` (no pictures; everything is drawn from blocks; no real people).
- **Music:** a chiptune made in code (`music.py`, no copyright). It is muted while the tape plays and softer under the voice.
- **Voice:** English, female (Kokoro model, voice `bf_emma`), one short line per scene. Without the Kokoro files `asm.py` falls back to espeak-ng (robot voice).
- **Tape sound:** a tone and a burst/data noise made in code from the border stripes of the recorded clip (`states.py`, `asm.py`). The tape is trimmed to the real order of a program: header (tone + short burst), then data (tone + data). Two tones, not three.
- **Captions:** drawn in the page (`lib.js` `cap`), English, large.
- **Scenes:** shelf and 3D unboxing, channel changes, Deathchase (Micromega, 1983, an original: ZXDB lists it as Available) loading from tape and playing with the joystick, the joystick (PC desk: Kempston / Sinclair / Cursor; phone: the touch stick and FIRE), the magnifying glass, dragging, the manual, and the end card.
- **End cards:** show https://akisbelibassakis.github.io/zeddesk/ and the fan-project note. Change the address in `trailer.js` and `portrait.js` (search for `Free in your browser`).

## Files
- `lib.js` recording helper (`run`) and caption helper (`cap`). Settings from the environment: `PROMO_OUT` (output folder), `CLIP_SUFFIX` (added to every clip name), `CAP_BOTTOM` and `CAP_MAXW` (caption place on phones).
- `trailer.js`, `tour.js`, `portrait.js`, `dc.js`, `mm.js` (Manic Miner 4, no longer used), `joy.js`, `intro2.js` record the scenes (an optional argument picks one scene). `intro.js` is the first, simpler intro (not used any more); `joymock.js` and `more.js` made the mock pictures (the extra slide candidates are still in `intro2.js`, index 8 and up).
- `intro2.js` the intro. The ten slides in use are listed in `ORDER`; the times are in `P`.
- `states.py` and `intro_states.py` write `<clip>_states.txt`: one letter per 0.1 s (`p` tone, `d` data, `b` blip, `-` silence) that `asm.py` turns into sound.
- `music.py` the chiptune. `say.py` speaks the lines with Kokoro. `asm.py` joins the clips (cross-fades), mixes music, tape sound and voice, and writes the mp4.
- `mk_trailer.py`, `mk_tour.py`, `mk_portrait.py`, `mk_tiktok.py` list which part of which clip is used: `(file, start s, length s, speed[, 1 = tape sound])`, and which line is spoken where: `(segment number, seconds into it, text)`.

## How to remake
1. **Record the clips** (to `out/clips/*.webm`):
   `node trailer.js` · `node tour.js` · `node portrait.js` (phone, 540x960) · `node dc.js` (Deathchase: `L` PC desk, `P` phone with captions, `G` phone playing; real-speed tape loading) · `node joy.js` · `node intro2.js rec` (the intro, PC and phone).
2. **Tape sound maps:** `python3 states.py dc 455:118:680:520` · `python3 states.py dc-P 20:80:500:380` · `python3 intro_states.py`.
   The intro clips start 2.0 s after the page opens: check with a frame if you change the page or the machine.
3. **Music:** `python3 music.py 60 out/music40.wav 132` · `python3 music.py 170 out/music170.wav 124` · `python3 music.py 65 out/music45p.wav 128`.
4. **Voice (optional):** get the Kokoro files `kokoro-v1.0.int8.onnx` and `voices-v1.0.bin` from the GitHub release `model-files-v1.0` of `thewh1teagle/kokoro-onnx` (Apache 2.0; keep them outside the repo), make a Python venv with `kokoro-onnx soundfile numpy`, then
   `export VOICE=bf_emma KOKORO_PY=/path/to/venv/bin/python KOKORO_MODELS=/path/to/model/folder`.
5. **Assemble:** `python3 mk_trailer.py` · `python3 mk_tour.py` · `python3 mk_portrait.py`.
   720p tour: `ffmpeg -i out/zeddesk-tour.mp4 -vf scale=1280:720 -c:v libx264 -crf 24 -c:a aac out/zeddesk-tour-720p.mp4`.
   Phone copy: `ffmpeg -i X.mp4 -vf scale=1280:720,format=yuv420p -c:v libx264 -profile:v main -level 3.1 -crf 23 -r 25 -ac 2 -ar 48000 -c:a aac -b:a 128k -movflags +faststart X-phone.mp4` (portrait: `scale=720:1280`).

### The TikTok cut
Captions must stay above TikTok's bottom buttons, and the intro must be fast, so the clips are recorded again with these settings:
`export TIKTOK=1 CLIP_SUFFIX=-tt CAP_BOTTOM=24% CAP_MAXW=74%`, then `node portrait.js a`, `b`, `d`, `CLIP_SUFFIX=-tt node dc.js P` (with the same settings) and `node intro2.js rec` (the faster intro and the bigger link on two lines), then `python3 intro_states.py` and `python3 states.py dc-P-tt 20:80:500:380`, then `python3 mk_tiktok.py` (it also levels the loudness and encodes for phones). Put the same address in your bio or caption: links in a TikTok video are not clickable.

## Things that went wrong before (look here first)
- **A segment that asks for more seconds than its clip has** makes the video freeze after it (the cross-fade chain stops). `asm.py` now prints `WARNING segment ...`; fix the length in the `mk_*.py` file.
- **Two builds at the same time** write the same temporary files in `out/` (`mix.wav`, `say*.wav`, `lines.json`): run one build at a time.
- **Voice lines are tied to segment numbers.** If you add or remove a segment, change the numbers in `narr`. `asm.py` warns when a line is longer than its segment. Numerals are read badly by the voice ("1980"): write them as words.
- **`node serve.js` stops by itself** between commands: if recording says `ERR_CONNECTION_REFUSED`, start it again.
- **Recordings are in real time** (25 fps), so a slow machine may need longer waits in the scripts.
- **Deathchase:** after loading press `2` (Kempston) with the joystick plugged in; hold the arrow up to speed up, left and right steer, Alt fires (on a phone: drag the touch stick up-left or up-right). Keys must be held a moment (`press(k,{delay:300})`). Manic Miner 4 (`mm.js`) needed: any key, `1` (tune), Enter. The original Manic Miner is "Distribution denied - still for sale" in ZXDB: do not use it.
- **Games must be marked Available in ZXDB** (check with the catalogue search or `api.zxinfo.dk`); other 1980s originals that are: Hungry Horace, Horace Goes Skiing, Chequered Flag, Skool Daze, Ant Attack, Daley Thompson's Decathlon.
