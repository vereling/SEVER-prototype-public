/** Progress counts completed preparation stages, never elapsed time. */
export type PreparationStep = { label: string; run: () => void | Promise<unknown> };
export type PreparationProgress = { completed: number; total: number; label: string; ready: boolean };

export function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException("Preparation cancelled", "AbortError");
}

/** Two animation frames give the previous DOM update a paint opportunity. */
export function preparationPaint(signal: AbortSignal): Promise<void> {
  throwIfAborted(signal);
  return new Promise((resolve, reject) => {
    let first = 0, second = 0;
    const cancel = () => {
      cancelAnimationFrame(first); cancelAnimationFrame(second);
      signal.removeEventListener("abort", cancel);
      reject(new DOMException("Preparation cancelled", "AbortError"));
    };
    signal.addEventListener("abort", cancel, { once: true });
    first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        signal.removeEventListener("abort", cancel);
        if (signal.aborted) cancel(); else resolve();
      });
    });
  });
}

export async function runPreparation(
  steps: PreparationStep[],
  report: (progress: PreparationProgress) => void,
  signal: AbortSignal,
  paint: (signal: AbortSignal) => Promise<void> = preparationPaint,
) {
  for (let completed = 0; completed < steps.length; completed++) {
    throwIfAborted(signal);
    report({ completed, total: steps.length, label: steps[completed].label, ready: false });
    await paint(signal);
    throwIfAborted(signal);
    await steps[completed].run();
    throwIfAborted(signal);
  }
  report({ completed: steps.length, total: steps.length, label: "Ready", ready: true });
}
