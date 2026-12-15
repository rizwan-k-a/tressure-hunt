// Runs heavy decoration (WebGL, big canvases) only after the page has loaded and the browser is idle, so it
// never competes with the first paint or the first tap. Returns a cancel function.
export function whenIdle(run) {
  let id = 0;
  let cancelled = false;
  const go = () => {
    if (cancelled) return;
    id = 'requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 2000 }) : setTimeout(run, 300);
  };
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
  return () => {
    cancelled = true;
    removeEventListener('load', go);
    if ('cancelIdleCallback' in window) cancelIdleCallback(id); else clearTimeout(id);
  };
}
