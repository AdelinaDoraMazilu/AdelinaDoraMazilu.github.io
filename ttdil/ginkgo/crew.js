/*
 * crew.js: the workers that paint the ginkgo of "Things to do in life" (garden.js gives them
 * their work, worker.js is what each of them does). The page loads this file before the rest,
 * so they are ready by the time the goals have been measured.
 */

// as many as the processor has threads to spare, up to eight (more would only get in each other's
// way); none where they cannot paint
export function call() {
  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') return [];
  const n = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1));
  try {
    return Array.from({ length: n }, () => {
      const w = new Worker(new URL('./worker.js?v=2', import.meta.url), { type: 'module' });
      w.onerror = () => { w.lost = true; };                      // (until garden.js listens)
      return w;
    });
  } catch { return []; }
}
export const first = call();
