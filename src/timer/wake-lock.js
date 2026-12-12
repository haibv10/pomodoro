let sentinel = null;

export async function keepAwake(on) {
  try {
    if (on && !sentinel && navigator.wakeLock) {
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => {
        sentinel = null;
      });
    }
    if (!on && sentinel) {
      sentinel.release();
      sentinel = null;
    }
  } catch {}
}
