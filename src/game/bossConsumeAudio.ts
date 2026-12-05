type Point = { x:number; y:number; z:number };

/** One predecoded voice, with a reusable spatial graph. Never schedules a late cue. */
export class BossConsumeAudio {
  private buffer: AudioBuffer | null = null;
  private loading: Promise<boolean> | null = null;
  private source: AudioBufferSourceNode | null = null;
  private elapsed = -1;
  private finished = false;
  private readonly panner: PannerNode;
  constructor(private ctx:AudioContext, output:AudioNode) {
    this.panner=ctx.createPanner();
    this.panner.panningModel="HRTF";
    this.panner.distanceModel="inverse";
    this.panner.refDistance=30;
    this.panner.maxDistance=200;
    this.panner.rolloffFactor=.45;
    this.panner.connect(output);
  }
  preload(signal?:AbortSignal):Promise<boolean> {
    if(this.buffer)return Promise.resolve(true);
    if(this.loading)return this.loading;
    this.loading=(async()=>{
      try {
        if(signal?.aborted)return false;
        const response=await fetch("/sfx/mastermind-consume.mp3",{signal});
        if(!response.ok)throw new Error("Consume sound "+response.status);
        const bytes=await response.arrayBuffer();
        if(signal?.aborted)return false;
        const decoded=await this.ctx.decodeAudioData(bytes);
        // Decoders cannot always be aborted. Ignore a late result rather than
        // move its mono conversion into active play after the boot deadline.
        if(signal?.aborted)return false;
        // A mono emitter gives the supplied stereo clip a definite head location.
        const mono=this.ctx.createBuffer(1,decoded.length,decoded.sampleRate);
        const data=mono.getChannelData(0);
        for(let c=0;c<decoded.numberOfChannels;c++){
          const channel=decoded.getChannelData(c);
          for(let i=0;i<data.length;i++)data[i]+=channel[i]/decoded.numberOfChannels;
        }
        this.buffer=mono;
        return true;
      } catch(error) {
        if(!signal?.aborted)console.warn("Mastermind consume audio unavailable",error);
        return false;
      }
      finally { this.loading=null; }
    })();
    return this.loading;
  }
  private place(target:PannerNode | AudioListener,p:Point) {
    if (target.positionX) {
      target.positionX.value=p.x;target.positionY.value=p.y;target.positionZ.value=p.z;
    } else target.setPosition(p.x,p.y,p.z);
  }
  sync(elapsed:number,paused:boolean,head:Point,eye:Point,forward:Point,up:Point) {
    // A fresh encounter may replace the old one without an intervening draw.
    if(elapsed<this.elapsed-.05)this.stop();
    this.elapsed=elapsed;
    this.place(this.panner,head);
    const listener=this.ctx.listener;
    this.place(listener,eye);
    if (listener.forwardX) {
      listener.forwardX.value=forward.x;listener.forwardY.value=forward.y;listener.forwardZ.value=forward.z;
      listener.upX.value=up.x;listener.upY.value=up.y;listener.upZ.value=up.z;
    } else listener.setOrientation(forward.x,forward.y,forward.z,up.x,up.y,up.z);
    if(paused){this.pause();return;}
    if(this.source||this.finished||!this.buffer||this.ctx.state!=="running")return;
    if(elapsed>=this.buffer.duration){this.finished=true;return;}
    const source=this.ctx.createBufferSource();
    source.buffer=this.buffer;source.connect(this.panner);this.source=source;
    source.onended=()=>{if(this.source===source){this.source=null;this.finished=true;}source.disconnect();};
    // Decode completion never calls play: a reset/exit cannot resurrect old audio.
    // If loading was late, seek to the phase clock rather than delay its opening.
    source.start(0,Math.max(0,elapsed));
  }
  pause() {
    if(!this.source)return;
    const source=this.source;this.source=null;source.onended=null;
    source.stop();source.disconnect();
  }
  stop() {this.pause();this.elapsed=-1;this.finished=false;}
}
