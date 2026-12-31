'use strict';
/* ============================================================
   YORKER — Three.js GLB player renderer
   Renders the Mint CC0 cricket models on an overlay WebGL canvas
   in the SAME perspective as the game's 2D broadcast camera.

   World mapping (matches game.js):
     2D world: x = across pitch (0 = centre), y = along pitch, z = height
     Three.js: X = x, Y = z (height, up), Z = y (along pitch)
   ============================================================ */

const GLB_PLAYER = 'https://cdn.mint.gg/owned-artifacts/42334f3434eee2cf4a5b6ce65fcfe763e61c73a17225a19c87f108d7ca987a39';
const GLB_BAT    = 'https://cdn.mint.gg/owned-artifacts/57f5110cc04bdb5a50d4cd18d41bbed2f7c8f22750de56f7af06a094d10128c8';

class ThreeJSRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.playerProto = null;
    this.batProto = null;
    this.playerScale = 24;
    this.ready = false;
    this.queue = [];
    this._pool = [];
    this._used = 0;
    this._tmpV = null;
  }

  async init() {
    if (!window.THREE) throw new Error('THREE not loaded');
    if (!THREE.GLTFLoader) throw new Error('THREE.GLTFLoader not loaded');

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50.2, 1.6, 1, 6000);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(1);

    // Lighting — floodlights + soft sky fill
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    this.scene.add(new THREE.HemisphereLight(0xd6e8ff, 0x1b3a22, 0.7));
    const sun = new THREE.DirectionalLight(0xfff2dc, 1.0);
    sun.position.set(-0.4, 1.0, -0.5);
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0x88bbff, 0.4);
    rim.position.set(0.6, 0.4, 0.8);
    this.scene.add(rim);

    const loader = new THREE.GLTFLoader();
    const [p, b] = await Promise.all([
      loader.loadAsync(GLB_PLAYER),
      loader.loadAsync(GLB_BAT),
    ]);

    // Measure the player model to get its real height, then scale to 46 game units
    const box = new THREE.Box3().setFromObject(p.scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const height = Math.max(0.01, size.y);
    this.playerScale = 46 / height;
    p.scene.position.y = -box.min.y; // feet at y = 0
    this.playerProto = p.scene;

    // Bat: handle at y = 0, blade hanging down
    const bbox = new THREE.Box3().setFromObject(b.scene);
    b.scene.position.y = -bbox.max.y;
    this.batProto = b.scene;

    this._tmpV = new THREE.Vector3();
    this.ready = true;
    console.log('YORKER WebGL ready — player height', height.toFixed(2), 'scale', this.playerScale.toFixed(1));
  }

  _cloneFigure() {
    const g = this.playerProto.clone(true);
    g.traverse(o => {
      if (o.isMesh) {
        o.material = o.material.clone();
        if ('metalness' in o.material) o.material.metalness = 0.05;
        if ('roughness' in o.material) o.material.roughness = 0.85;
      }
    });
    return g;
  }

  _getFigure() {
    let f = this._pool[this._used];
    if (!f) {
      const body = this._cloneFigure();
      const bat = this.batProto.clone(true);
      bat.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); } });
      bat.visible = false;
      const group = new THREE.Group();
      group.add(body);
      group.add(bat);
      this.scene.add(group);
      f = { group, body, bat };
      this._pool.push(f);
    }
    this._used++;
    return f;
  }

  _applyKit(group, kit) {
    const col = new THREE.Color(kit || '#7b5cff');
    group.traverse(o => {
      if (o.isMesh && o.material && o.material.color) {
        o.material.color.copy(col).lerp(new THREE.Color(0xffffff), 0.5);
      }
    });
  }

  /* Queue a figure (called from the game's drawFig3D hook) */
  pushFigure(fig) {
    this.queue.push(fig);
  }

  syncSize(w, h) {
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  /* Render one frame. cam, W, H are from game.js (same units as project()). */
  renderFrame(cam, W, H) {
    if (!this.ready) return;
    const r = this.renderer;

    // Camera matching game.js worldToCam():
    //   forward = (cos yaw * cos pitch, sin pitch * cos yaw? ...) — derived from game.js:
    //   depth = fwd*cos(p) + (-dz)*sin(p)  → forward.y = -sin(p)
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const fx = Math.cos(cam.yaw) * cp, fy = -sp, fz = Math.sin(cam.yaw) * cp;
    // game (x,y,z) -> three (x, z, y)
    this.camera.position.set(cam.x, cam.z, cam.y);
    this._tmpV.set(cam.x + fx, cam.z + fy, cam.y + fz);
    this.camera.lookAt(this._tmpV);
    this.camera.fov = 2 * Math.atan((H / 2) / cam.f) * 180 / Math.PI;
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();

    this._used = 0;
    const s = this.playerScale;
    for (const q of this.queue) {
      const f = this._getFigure();
      const g = f.group;
      g.visible = true;
      g.position.set(q.x, 0, q.y);       // three: X=x, Y=height, Z=y

      // face the ball/pitch: batters face the bowler end (+y in 2D = +Z in three? no: three Z = game y)
      // In three, rotation.y=0 faces -Z. Our game "up the pitch" is toward smaller 2D y = -Z.
      // Non-batters face the striker end (+Z); batters face the bowler end (-Z).
      g.rotation.set(0, q.isBatter ? 0 : Math.PI, 0);
      g.rotation.y += q.face || 0;

      f.body.scale.setScalar(s);

      const phase = q.phase || 0;
      if (q.running) {
        g.position.y = Math.abs(Math.sin(phase * 2)) * 2.4;
        g.rotation.x = 0.14;
      } else if (q.crouch) {
        f.body.scale.set(s, s * 0.76, s);
        g.position.y = 0;
      } else {
        g.position.y = 0;
      }

      // bat for batters
      const hasBat = !!q.isBatter;
      f.bat.visible = hasBat;
      if (hasBat) {
        const swing = q.swing || 0;
        f.bat.position.set(-12, 24, 6);              // held at the batter's hands
        f.bat.rotation.set(0.3 - swing * 2.4, 0.25, -0.35); // raised behind -> through the line
        f.bat.scale.setScalar(16);
      }

      this._applyKit(f.body, q.kit);
    }
    for (let i = this._used; i < this._pool.length; i++) this._pool[i].group.visible = false;

    r.render(this.scene, this.camera);
  }
}

window.ThreeJSRenderer = ThreeJSRenderer;
