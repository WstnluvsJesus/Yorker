// Bootstrap: loads Three.js r128 + GLTFLoader from CDN (no import maps), then the
// YORKER Three.js renderer, then starts it. Any failure leaves the 2D renderer in place.
(async () => {
  window.__yorkerWebGL = { status: 'loading' };
  const load = (src) => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = false;
    s.onload = res; s.onerror = () => rej(new Error('failed to load ' + src));
    document.head.appendChild(s);
  });
  try {
    if (!window.THREE) await load('https://unpkg.com/three@0.128.0/build/three.min.js');
    if (!window.THREE) throw new Error('three.js failed to load');
    if (!window.THREE.GLTFLoader) await load('https://unpkg.com/three@0.128.0/examples/js/loaders/GLTFLoader.js');
    if (!window.THREE.GLTFLoader) throw new Error('GLTFLoader failed to load');
    await load('webgl-threejs.js');
    if (typeof window.__startYorkerWebGL === 'function') {
      await window.__startYorkerWebGL();
    }
    window.__yorkerWebGL.status = (window.threeJSRenderer && window.threeJSRenderer.ready) ? 'ready' : 'failed';
  } catch (e) {
    console.warn('YORKER: WebGL unavailable, using the 2D renderer. (' + (e && e.message) + ')');
    window.__yorkerWebGL.status = 'failed';
  }
})();
