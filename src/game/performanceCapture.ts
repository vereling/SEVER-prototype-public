/** Bounded, local-only diagnostics. No upload, network, or persistent storage. */
export class PerformanceCapture {
  private intervals = new Float64Array(1800);
  private cpu = new Float64Array(1800);
  private cursor = 0;
  private count = 0;
  reset() { this.cursor = 0; this.count = 0; }
  record(intervalMs: number, cpuMs: number) {
    if (!Number.isFinite(intervalMs) || intervalMs <= 0 || !Number.isFinite(cpuMs) || cpuMs < 0) return;
    this.intervals[this.cursor] = intervalMs;
    this.cpu[this.cursor] = cpuMs;
    this.cursor = (this.cursor + 1) % this.intervals.length;
    this.count = Math.min(this.count + 1, this.intervals.length);
  }
  snapshot() {
    const frames = Array.from(this.intervals.subarray(0, this.count)).sort((a,b) => a-b);
    const cpu = Array.from(this.cpu.subarray(0, this.count)).sort((a,b) => a-b);
    const percentile = (a: number[], p: number) => a.length ? a[Math.ceil(a.length*p)-1] : null;
    return { samples: this.count, windowCapacity: this.intervals.length,
      frameMs: { median: percentile(frames,.5), p95: percentile(frames,.95), p99: percentile(frames,.99), worst: frames.at(-1) ?? null },
      cpuSubmissionMs: { median: percentile(cpu,.5), p95: percentile(cpu,.95), p99: percentile(cpu,.99) },
      framesOver20ms: frames.filter(x=>x>20).length, framesOver33ms: frames.filter(x=>x>33.34).length,
      note: 'RAF intervals and CPU submission time, not GPU time. Playing/visible only; most recent 1800 samples. Reset before each controlled comparison.' };
  }
}

export function referencePerformance(search: string) {
  return new URLSearchParams(search).get('performance') === 'reference';
}
