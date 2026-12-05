import numpy as np
from scipy import signal,ndimage
from pathlib import Path
p=Path(__file__).parent
x=np.memmap(p/'source.f32',dtype='float32',mode='r').reshape(-1,2); sr=48000
m=signal.resample_poly(x.mean(axis=1),1,4); fs=12000
f,t,z=signal.stft(m,fs,nperseg=2048,noverlap=1928,boundary=None)
a=abs(z); bands=np.array([np.sqrt((a[(f>=lo)&(f<hi)]**2).sum(axis=0)) for lo,hi in [(30,150),(150,400),(400,1200),(1200,4000),(4000,6000)]])
log=np.log(bands+1e-5); nov=np.maximum(np.diff(log,axis=1),0).mean(axis=0); nov=ndimage.gaussian_filter1d(nov,1)
ac=signal.correlate(nov,nov,mode='full',method='fft')[len(nov)-1:]
for sec in [.375,.75,3,6,12,24,48,72,96]:
 k=round(sec/.01); r=range(k-10,k+11); best=max(r,key=lambda j:ac[j]); print('period',sec,'best',best*.01,'corr',ac[best]/ac[0])
# Pairwise musical similarity using chroma and band envelopes.
valid=(f>=65)&(f<=4000); midi=np.round(69+12*np.log2(f[valid]/440)).astype(int); chroma=np.zeros((12,a.shape[1]))
for pc in range(12):chroma[pc]=(a[valid][midi%12==pc]**1.3).sum(axis=0)
chroma=ndimage.gaussian_filter1d(chroma,10,axis=1); chroma/=np.linalg.norm(chroma,axis=0)+1e-10
best=[]
for period in np.arange(71.8,72.21,.01):
 n=round(period/.01)
 # compare last 3s before endpoints, and next 3s after start/end
 similarity=(chroma[:,:-n]*chroma[:,n:]).sum(axis=0)
 smooth=ndimage.uniform_filter1d(similarity,600)
 for start in np.arange(14,45,.1):
  i=round((start-t[0])/.01); best.append((smooth[i],start,period))
print('candidates',sorted(best,reverse=True)[:30])
np.savez(p/'features.npz',t=t,chroma=chroma,bands=bands,nov=nov)
