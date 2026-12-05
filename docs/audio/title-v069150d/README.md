# Title music — 0.69.150d

Source: owner's Wings of the Farseer.mp3. Original decoded duration 144.0135 s, stereo 48 kHz. Source hash and asset hashes are in public/audio/music/title-manifest.json.

The original first 25 seconds play once. Source 25–97 seconds form the 72-second repeated phrase. Estimated pulse 80 BPM (160 double-time), 96 beats/24 bars if counted in 4/4. The final 1.5 seconds blend with source 23.5–25 seconds using a complementary raised-cosine crossfade. Phrase selection used spectral/chroma comparison; this is not a claim of a human-authored bar transcription.

The shipped pair is sever-title-intro.ogg (1,200,000 decoded frames) and sever-title-loop.ogg (3,456,000 frames). RunMusic decodes and joins them before playback. One native Web Audio source plays the intro once and loops sample-accurately from 25 to 97 seconds. No end-event restarts or timer scheduling. Same music bus/slider and master mute as normal music; no normal music asset or mix changes.

FFmpeg decoded checks: intro→loop maximum channel jump 0.002394, loop→loop 0.004559, each below adjacent-difference RMS~0.005. No full-scale/clipped samples. Loop peak 0.880601 and estimated 4× true peak 0.897446. These are numerical checks, not listening certification.

## Reproduce

Requires Python 3, numpy, scipy and ffmpeg/ffprobe. Run:
python3 docs/audio/title-v069150d/build_title_audio.py "/path/to/Wings of the Farseer.mp3" "/path/to/output"

The source MP3 is not duplicated in the repository. The helper also writes a combined 97-second asset, PCM analysis files and a 12-second preview for local comparison. Only the split intro/loop pair is used by the game. Ogg serial/header bytes may vary when rebuilding; compare decoded samples and recorded frame counts as well as the encoded artifact hashes.

## Verification and listening

See PR94 for final exact-commit checks. New transport and GameAudio tests cover silence during preparation, first gesture/autoplay, repeated gestures, mute/unmute, music slider, load failure/late decode and clean stop/restart. Existing normal-music transport tests remain applicable.

Local Chromium launch is blocked by the cloud environment's socket restriction, including the permitted elevated attempt. No actual browser playback or auditory review is claimed. Grok should test first title load, menu navigation, Start/Test/Boss/Garage, return to title, mute and volume, then audition the intro join at 25 s and return seam at 97 s before publishing.
