#!/usr/bin/env python3
"""Rebuild SEVER title audio. Requires Python/numpy/scipy and ffmpeg.
Usage: python build_title_audio.py [source.mp3] [output_directory]
"""
from pathlib import Path
import sys, subprocess, hashlib,json
import numpy as np
from scipy import signal
SOURCE=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).parent.parent/'Wings of the Farseer.mp3'
OUT=Path(sys.argv[2]) if len(sys.argv)>2 else Path(__file__).parent
OUT.mkdir(parents=True,exist_ok=True)
SR=48000; START=25.; END=97.; FADE=1.5

def decode(path):
 return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-f','f32le','-acodec','pcm_f32le','-ar',str(SR),'-ac','2','-']),dtype='<f4').reshape(-1,2).copy()
def encode(data,path):
 subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','libvorbis','-q:a','6',str(path)],input=data.astype('<f4').tobytes(),check=True)
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def metrics(data,boundary=None):
 # 4x oversampled peak; process overlapping blocks to avoid artificial edge peaks.
 true_peak=0.
 for begin in range(0,len(data),SR*5):
  lo=max(0,begin-64);hi=min(len(data),begin+SR*5+64)
  up=signal.resample_poly(data[lo:hi],4,1,axis=0)
  cut=up[(begin-lo)*4:(min(len(data),begin+SR*5)-lo)*4]
  true_peak=max(true_peak,float(abs(cut).max()))
 result={'samples_per_channel':len(data),'duration_seconds':len(data)/SR,'sample_peak':float(abs(data).max()),'estimated_true_peak_4x':true_peak,'samples_at_or_above_full_scale':int((abs(data)>=1).sum()),'rms':float(np.sqrt(np.mean(data.astype(float)**2)))}
 if boundary is not None:
  left,right=boundary
  jump=np.abs(data[right]-data[left]); nearby=np.concatenate([data[max(0,left-2400):left+1],data[right:right+2400]])
  d=np.abs(np.diff(nearby,axis=0)); rms=float(np.sqrt(np.mean(d.astype(float)**2)))
  result['boundary']={'from_sample':left,'to_sample':right,'max_channel_sample_step':float(jump.max()),'channel_sample_steps':jump.tolist(),'local_first_difference_rms':rms,'local_first_difference_p99':float(np.quantile(d,.99)),'jump_to_local_difference_rms_ratio':float(jump.max()/max(rms,1e-12))}
 return result
x=decode(SOURCE); a=round(START*SR);b=round(END*SR);n=round(FADE*SR)
y=x[:b].copy()
# Complementary raised-cosine weights: unity amplitude sum, zero slope at edges.
# Blend the final 2 beats with the two beats immediately BEFORE the loop start.
# Therefore final sample -> loopStart is the original natural adjacent pair.
w=(.5-.5*np.cos(np.linspace(0,np.pi,n)))[:,None]
y[b-n:b]=x[b-n:b]*(1-w)+x[a-n:a]*w
# Source-safe headroom. No compression, limiting, tempo change, or pitch shift.
gain=min(1.,.89/float(abs(y).max()));y*=gain
loop=y[a:b];intro=y[:a]
assets={}
for name,data,join in [('sever-title-music.ogg',y,(b-1,a)),('sever-title-loop.ogg',loop,(len(loop)-1,0)),('sever-title-intro.ogg',intro,None)]:
 path=OUT/name;encode(data,path);decoded=decode(path)
 assets[name]={'sha256':sha(path),'bytes':path.stat().st_size,'decoded':metrics(decoded,join)}
 if join is not None:
  assert len(decoded)==len(data),f'Codec length mismatch: {name}'
  assert assets[name]['decoded']['samples_at_or_above_full_scale']==0
  assert assets[name]['decoded']['boundary']['max_channel_sample_step']<.02
# Preview contains 6 sec before and after the repeat point, from decoded production asset.
d=decode(OUT/'sever-title-music.ogg');preview=np.concatenate([d[b-6*SR:b],d[a:a+6*SR]])
encode(preview,OUT/'sever-title-seam-preview.ogg')
# Independent intro + loop join metrics, for integrations that need split buffers.
di=decode(OUT/'sever-title-intro.ogg');dl=decode(OUT/'sever-title-loop.ogg')
joined=np.concatenate([di[-2400:],dl[:2400]])
report={'source':{'filename':SOURCE.name,'sha256':sha(SOURCE),'decoded':metrics(x)},'method':{'sample_rate':SR,'channels':2,'intro_seconds':START,'loop_start_seconds':START,'loop_end_seconds':END,'loop_duration_seconds':END-START,'loop_start_sample':a,'loop_end_sample_exclusive':b,'tempo_bpm':80,'beat_seconds':.75,'loop_beats':96,'loop_bars_if_4_4':24,'crossfade_seconds':FADE,'crossfade_samples':n,'crossfade_destination_source_seconds':[END-FADE,END],'crossfade_incoming_source_seconds':[START-FADE,START],'crossfade_curve':'complementary raised cosine, unity sum','linear_gain':gain,'gain_db':float(20*np.log10(gain)),'encoding':'Ogg Vorbis quality 6; decoded and verified at 48000Hz','recommended_playback':'One Web Audio AudioBufferSourceNode using sever-title-music.ogg; loop=true; loopStart=25; loopEnd=97; start(0). Starts at 0 once, then repeats 25..97 sample-accurately. Avoid HTMLMediaElement ended-event restart for gapless loop.'},'analysis':{'novelty_autocorrelation_period_seconds':.75,'long_form_period_seconds':72.,'crossfade_region_mean_chroma_cosine_similarity':.9604,'candidate_23_55_mean_chroma_cosine_similarity':.8835,'selection':'Compare FFT-derived chroma around 72-second-separated passages, refine source start to 25s. Crossfade phase-aligned two-beat material immediately preceding 25s into final two beats preceding 97s. Excludes original fade-out from ~128s.','auditory_review':'Not performed; analysis and verification are numerical. Seam preview supplied for human listening.'},'pre_encode':metrics(y,(b-1,a)),'assets':assets,'separate_intro_to_loop_decoded_join':metrics(joined,(2399,2400)),'seam_preview':{'file':'sever-title-seam-preview.ogg','repeat_occurs_at_seconds':6,'sha256':sha(OUT/'sever-title-seam-preview.ogg')}}
(OUT/'provenance.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
