// Load the asset manifest and preload illustrated board sprites without blocking play.
// If the manifest, or any runtime board sprite, fails to load, the game stays in the schematic view (X3).

function preloadOnce(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(src);
    img.onerror = () => reject(new Error(`could not load ${src}`));
    img.src = src;
  });
}

/** One retry: a single dropped request should not cost the player the whole illustrated view. */
function preload(src) {
  return preloadOnce(src).catch(() => new Promise((r) => setTimeout(r, 300)).then(() => preloadOnce(`${src}?retry`)));
}

/** @returns {Promise<{ available: boolean, reason?: string, manifest?: object }>} */
export async function loadArt(url = './assets/manifest.json') {
  try {
    const res = await fetch(url);
    if (!res.ok) return { available: false, reason: `manifest returned ${res.status}` };
    const manifest = await res.json();
    const runtime = manifest.assets.filter((a) => a.runtime);
    // The illustrated view needs board sprites; icons alone are not enough.
    if (!runtime.some((a) => a.file.startsWith('assets/sprites/'))) return { available: false, reason: 'no illustrated board sprites have been made yet' };
    await Promise.all(runtime.map((a) => preload(`./${a.file}`)));
    return { available: true, manifest };
  } catch (e) {
    return { available: false, reason: e.message };
  }
}
