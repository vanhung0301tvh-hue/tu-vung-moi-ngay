/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v25.6 — STYLIZED 3D ENGINE, SFX & ROGUELIKE CORE
 * - Bright Toon 4-step shading (MeshToonMaterial + DataTexture RGBAFormat)
 * - Inverted-hull cel outlines, gradient sky dome, fluffy 3D clouds,
 *   soft radial contact shadows, 3-point warm/cool lighting.
 * - Cross-version Three.js compatible (no CapsuleGeometry / SRGBColorSpace).
 * - Synthesized WebAudio arcade SFX with mute toggle + Hit-stop + Shake.
 * - Shared Roguelike upgrade picker, Campaign/Endless Wave manager,
 *   and Bullet-Time (0.3x) vocab challenge helper.
 * ========================================================================== */

(function () {
  const SFX_MUTE_KEY = 'tamn_game_sfx_muted_v26';
  const BEST_WAVE_KEY = 'tamn_arcade_best_wave_v26';

  function isReducedMotion() {
    try {
      return document.body.classList.contains('reduce-motion') ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  function esc(s) {
    return typeof window.escapeHtml === 'function'
      ? window.escapeHtml(s)
      : String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function loadBestWave(gameId) {
    try {
      const m = JSON.parse(localStorage.getItem(BEST_WAVE_KEY) || '{}');
      return Number(m && m[gameId]) || 0;
    } catch {
      return 0;
    }
  }

  function saveBestWave(gameId, wave) {
    try {
      const m = JSON.parse(localStorage.getItem(BEST_WAVE_KEY) || '{}') || {};
      const w = Math.max(1, Number(wave) || 1);
      if (w > (Number(m[gameId]) || 0)) {
        m[gameId] = w;
        localStorage.setItem(BEST_WAVE_KEY, JSON.stringify(m));
        return true;
      }
    } catch {}
    return false;
  }

  // =========================================================================
  // 1. WEBAUDIO ARCADE SFX (Zero external audio files)
  // =========================================================================
  const Sfx = {
    ctx: null,
    muted: (() => {
      try { return localStorage.getItem(SFX_MUTE_KEY) === '1'; } catch { return false; }
    })(),
    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { this.ctx = new AC(); } catch { return null; }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        try { this.ctx.resume(); } catch {}
      }
      return this.ctx;
    },
    toggleMute() {
      this.muted = !this.muted;
      try { localStorage.setItem(SFX_MUTE_KEY, this.muted ? '1' : '0'); } catch {}
      document.querySelectorAll('.tamn-sfx-toggle').forEach(b => {
        b.textContent = this.muted ? '🔇 Tắt âm' : '🔊 Âm thanh';
        b.setAttribute('aria-pressed', this.muted ? 'true' : 'false');
      });
      if (!this.muted) this.coin();
      return this.muted;
    },
    tone(freq, endFreq, dur, type, vol, delay) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t0 = ctx.currentTime + (delay || 0);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(Math.max(40, freq), t0);
      if (endFreq && endFreq !== freq) {
        o.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol || 0.14, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    },
    noise(dur, freq, vol, delay) {
      const ctx = this.ensure();
      if (!ctx) return;
      const len = Math.max(64, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = freq || 1200;
      const g = ctx.createGain();
      const t0 = ctx.currentTime + (delay || 0);
      g.gain.setValueAtTime(vol || 0.12, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(ctx.destination);
      src.start(t0);
    },
    slash() { this.noise(0.11, 2100, 0.13); this.tone(440, 140, 0.1, 'sawtooth', 0.07); },
    parry() { this.tone(1180, 1560, 0.18, 'triangle', 0.16); this.tone(1760, 2320, 0.28, 'sine', 0.11, 0.03); },
    hit() { this.tone(210, 75, 0.12, 'square', 0.09); this.noise(0.07, 650, 0.1); },
    crit() { this.parry(); this.tone(330, 880, 0.22, 'sawtooth', 0.09); this.noise(0.14, 1500, 0.12, 0.02); },
    shoot() { this.tone(680, 260, 0.08, 'triangle', 0.06); },
    tower() { this.tone(420, 760, 0.12, 'sine', 0.11); this.tone(630, 940, 0.12, 'triangle', 0.09, 0.06); },
    coin() { this.tone(988, 1319, 0.12, 'sine', 0.1); this.tone(1319, 1568, 0.18, 'sine', 0.08, 0.06); },
    card() { this.noise(0.08, 2800, 0.09); this.tone(520, 780, 0.11, 'triangle', 0.08); },
    levelup() {
      [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f * 1.03, 0.22, 'triangle', 0.11, i * 0.065));
    },
    bossRoar() { this.tone(145, 58, 0.45, 'sawtooth', 0.14); this.noise(0.38, 320, 0.14); },
    victory() {
      [523, 659, 784, 1046, 1319].forEach((f, i) => this.tone(f, f, 0.28, 'triangle', 0.11, i * 0.08));
    },
    defeat() {
      [392, 349, 311, 220].forEach((f, i) => this.tone(f, f * 0.94, 0.26, 'sawtooth', 0.09, i * 0.11));
    },
    hurt() { this.tone(180, 90, 0.18, 'sawtooth', 0.13); },
    jump() { this.tone(280, 580, 0.12, 'sine', 0.09); },
    swoosh() { this.noise(0.09, 1400, 0.07); this.tone(320, 520, 0.07, 'sine', 0.05); }
  };

  window.TamnGameSfx = Sfx;

  // =========================================================================
  // 2. THREE.JS STYLIZED TOON FACTORY
  // =========================================================================
  let _gradTex = null;
  let _shadowTex = null;
  const _matCache = {};

  function isAvailable() {
    return Boolean(window.THREE && typeof window.THREE.WebGLRenderer === 'function');
  }

  function makeToonGradient() {
    if (_gradTex) return _gradTex;
    const steps = new Uint8Array([
      72, 72, 72, 255,
      132, 132, 132, 255,
      198, 198, 198, 255,
      255, 255, 255, 255
    ]);
    const tex = new THREE.DataTexture(steps, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    _gradTex = tex;
    return tex;
  }

  function toonMat(color, opts) {
    const o = opts || {};
    if (o.cacheKey && _matCache[o.cacheKey]) return _matCache[o.cacheKey];
    const params = {
      color,
      gradientMap: makeToonGradient()
    };
    if (o.emissive !== undefined) params.emissive = o.emissive;
    if (o.emissiveIntensity !== undefined) params.emissiveIntensity = o.emissiveIntensity;
    if (o.transparent) {
      params.transparent = true;
      params.opacity = o.opacity !== undefined ? o.opacity : 0.85;
    }
    if (o.side) params.side = o.side;
    if (o.map) params.map = o.map;
    const m = new THREE.MeshToonMaterial(params);
    if (o.cacheKey) _matCache[o.cacheKey] = m;
    return m;
  }

  function addOutline(mesh, thickness, color) {
    const s = thickness || 1.05;
    const mat = new THREE.MeshBasicMaterial({
      color: color !== undefined ? color : 0x1e293b,
      side: THREE.BackSide
    });
    const out = new THREE.Mesh(mesh.geometry, mat);
    out.scale.set(s, s, s);
    out.userData.__isOutline = true;
    mesh.add(out);
    return out;
  }

  function getShadowTex() {
    if (_shadowTex) return _shadowTex;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0, 'rgba(15,23,42,0.44)');
    g.addColorStop(0.55, 'rgba(15,23,42,0.2)');
    g.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    _shadowTex = tex;
    return tex;
  }

  function makeContactShadow(radius) {
    const r = radius || 1.0;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(r * 2.2, r * 2.2),
      new THREE.MeshBasicMaterial({
        map: getShadowTex(),
        transparent: true,
        depthWrite: false
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.03;
    return m;
  }

  function makeCapsule(r, len, mat) {
    const g = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), mat);
    const top = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    top.position.y = len / 2;
    const bot = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    bot.position.y = -len / 2;
    g.add(cyl, top, bot);
    return g;
  }

  function makeSkyDome(topHex, midHex, botHex, sunHex) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, topHex || '#0284c7');
    g.addColorStop(0.52, midHex || '#7dd3fc');
    g.addColorStop(1, botHex || '#fef3c7');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 512);
    const tex = new THREE.CanvasTexture(c);
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(72, 20, 14),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false })
    );
    sky.userData.__isSky = true;
    if (sunHex) {
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(3.8, 16, 16),
        new THREE.MeshBasicMaterial({ color: sunHex, fog: false })
      );
      sun.position.set(16, 20, -44);
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(6.6, 16, 16),
        new THREE.MeshBasicMaterial({ color: sunHex, transparent: true, opacity: 0.24, depthWrite: false, fog: false })
      );
      sun.add(halo);
      sky.add(sun);
    }
    return sky;
  }

  function addStylizedLights(scene, opts) {
    const o = opts || {};
    const hemi = new THREE.HemisphereLight(o.sky || 0xffffff, o.ground || 0x93c5fd, Math.min(0.52, (o.hemiInt || 0.5) * 0.5));
    scene.add(hemi);
    const key = new THREE.DirectionalLight(o.keyCol || 0xfffbeb, Math.min(0.85, (o.keyInt || 0.85) * 0.65));
    key.position.set(o.keyX || 9, o.keyY || 14, o.keyZ || 10);
    scene.add(key);
    const rim = new THREE.DirectionalLight(o.rimCol || 0x7dd3fc, Math.min(0.32, (o.rimInt || 0.35) * 0.52));
    rim.position.set(o.rimX || -8, o.rimY || 7, o.rimZ || -10);
    scene.add(rim);
    return { hemi, key, rim };
  }

  function spawnFluffyClouds(scene, count, opts) {
    const o = opts || {};
    const yMin = o.yMin !== undefined ? o.yMin : 6;
    const yMax = o.yMax !== undefined ? o.yMax : 15;
    const spread = o.spread || 36;
    const zMin = o.zMin !== undefined ? o.zMin : -34;
    const zMax = o.zMax !== undefined ? o.zMax : -6;
    const tint = o.color || 0xffffff;
    const mat = new THREE.MeshToonMaterial({
      color: tint,
      emissive: o.cloudShadow || 0xcfe8ff,
      emissiveIntensity: 0.36,
      gradientMap: makeToonGradient()
    });
    const clouds = [];
    for (let i = 0; i < (count || 8); i++) {
      const grp = new THREE.Group();
      const puffs = 4 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const r = 0.95 + (p === 1 || p === 2 ? 0.55 : 0.08) + Math.random() * 0.25;
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
        m.position.set((p - (puffs - 1) / 2) * 1.15, (p % 2) * 0.28, (Math.random() - 0.5) * 0.45);
        m.scale.y = 0.72;
        grp.add(m);
      }
      const sc = 0.75 + Math.random() * 0.85;
      grp.scale.setScalar(sc);
      grp.position.set(
        (Math.random() - 0.5) * spread,
        yMin + Math.random() * (yMax - yMin),
        zMin + Math.random() * (zMax - zMin)
      );
      grp.userData.speed = 0.35 + Math.random() * 0.6;
      grp.userData.spread = spread;
      scene.add(grp);
      clouds.push(grp);
    }
    return {
      clouds,
      update(dt) {
        clouds.forEach(c => {
          c.position.x += c.userData.speed * dt;
          if (c.position.x > c.userData.spread * 0.65) c.position.x = -c.userData.spread * 0.65;
        });
      }
    };
  }

  function makeStylizedFloorTex(primaryHex, altHex, accentHex, tiles) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const n = tiles || 4;
    const step = 256 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? primaryHex : altHex;
        ctx.fillRect(x * step, y * step, step, step);
        if (accentHex) {
          ctx.fillStyle = accentHex;
          ctx.fillRect(x * step + 4, y * step + 4, step - 8, 3);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  // Sculpted Chibi Hippo Hero (35% head, round snout, cute ears, expressive eyes, role outfit)
  function makeHippoHero(role) {
    const root = new THREE.Group();
    root.add(makeContactShadow(0.95));

    const bodyGrp = new THREE.Group();
    root.add(bodyGrp);

    const skinHex = role === 'wizard' ? 0xc4b5fd : 0x93c5fd;
    const snoutHex = 0xfce7f3;
    const bellyHex = 0xf8fafc;
    const suitHex =
      role === 'knight' ? 0xf43f5e :
      role === 'pilot' ? 0x0ea5e9 :
      role === 'wizard' ? 0x0d9488 :
      0xf59e0b;

    const skinMat = toonMat(skinHex);
    const snoutMat = toonMat(snoutHex);
    const bellyMat = toonMat(bellyHex);
    const suitMat = toonMat(suitHex);

    // Chubby torso
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 14), suitMat);
    torso.scale.set(1.0, 1.08, 0.92);
    torso.position.y = 0.85;
    addOutline(torso, 1.06, 0x0f172a);
    bodyGrp.add(torso);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), bellyMat);
    belly.scale.set(0.95, 1.02, 0.5);
    belly.position.set(0, 0.82, 0.42);
    bodyGrp.add(belly);

    // Legs
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.42, 10), skinMat);
    legL.position.set(-0.28, 0.22, 0.05);
    addOutline(legL, 1.08, 0x0f172a);
    const legR = legL.clone();
    legR.position.x = 0.28;
    bodyGrp.add(legL, legR);

    // Head (exaggerated chibi proportion)
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 1.68, 0.06);
    bodyGrp.add(headGrp);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 14), skinMat);
    head.scale.set(1.08, 0.96, 1.0);
    addOutline(head, 1.055, 0x0f172a);
    headGrp.add(head);

    // Cute wide hippo snout
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), snoutMat);
    snout.scale.set(1.22, 0.72, 0.82);
    snout.position.set(0, -0.14, 0.46);
    addOutline(snout, 1.055, 0x0f172a);
    headGrp.add(snout);

    // Nostrils
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const nx of [-0.15, 0.15]) {
      const nos = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), darkMat);
      nos.position.set(nx, -0.05, 0.78);
      headGrp.add(nos);
    }

    // Expressive eyes with shine dot
    for (const ex of [-0.24, 0.24]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), darkMat);
      eye.position.set(ex, 0.12, 0.52);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), whiteMat);
      shine.position.set(ex + 0.03, 0.16, 0.61);
      headGrp.add(eye, shine);
    }

    // Cute ears
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), skinMat);
      ear.position.set(sx * 0.44, 0.48, -0.02);
      ear.scale.set(0.85, 1.05, 0.65);
      addOutline(ear, 1.09, 0x0f172a);
      headGrp.add(ear);
    }

    // Weapon / role accessory
    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.68, 0.95, 0.15);
    bodyGrp.add(weaponPivot);

    if (role === 'knight') {
      // Hero headband + flowing tail
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.09, 8, 24), toonMat(0xf43f5e));
      band.rotation.x = Math.PI / 2 - 0.18;
      band.position.y = 0.28;
      headGrp.add(band);
      // Oversized gleaming toon blade
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.55, 0.08), toonMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 0.45 }));
      blade.position.set(0.15, 0.72, 0.25);
      blade.rotation.z = -0.35;
      addOutline(blade, 1.09, 0x0c4a6e);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.22), toonMat(0xfbbf24));
      guard.position.set(-0.08, 0.12, 0.25);
      guard.rotation.z = -0.35;
      weaponPivot.add(blade, guard);
    } else if (role === 'pilot') {
      // Pilot goggles + mini golden propeller badge
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.07, 8, 24), toonMat(0x92400e));
      strap.rotation.x = Math.PI / 2 - 0.18;
      strap.position.y = 0.28;
      headGrp.add(strap);
      for (const gx of [-0.22, 0.22]) {
        const gRim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 16), toonMat(0xfbbf24));
        gRim.position.set(gx, 0.34, 0.56);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.15, 14), toonMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.4 }));
        lens.position.set(gx, 0.34, 0.57);
        headGrp.add(gRim, lens);
      }
      // Cape
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.75, 0.08), toonMat(0xf97316));
      cape.position.set(0, 0.85, -0.58);
      cape.rotation.x = 0.35;
      bodyGrp.add(cape);
    } else if (role === 'wizard') {
      // Pointed wizard hat + star staff
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.09, 18), toonMat(0x0f766e));
      brim.position.y = 0.54;
      addOutline(brim, 1.06, 0x0f172a);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.95, 14), toonMat(0x0d9488));
      cone.position.set(0, 1.0, -0.05);
      cone.rotation.z = -0.1;
      addOutline(cone, 1.06, 0x0f172a);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), toonMat(0xfde047, { emissive: 0xf59e0b, emissiveIntensity: 0.6 }));
      star.position.set(0.08, 1.48, -0.05);
      headGrp.add(brim, cone, star);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.6, 8), toonMat(0xb45309));
      rod.position.set(0.08, 0.35, 0.15);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), toonMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.7 }));
      orb.position.set(0.08, 1.25, 0.15);
      weaponPivot.add(rod, orb);
    } else {
      // Survivor ranger scarf + blaster
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.11, 8, 20), toonMat(0xf43f5e));
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 1.25;
      bodyGrp.add(scarf);
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.72), toonMat(0x0ea5e9, { emissive: 0x0284c7, emissiveIntensity: 0.25 }));
      gun.position.set(0.08, 0.05, 0.32);
      addOutline(gun, 1.09, 0x0f172a);
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.2, 10), toonMat(0xfde047, { emissive: 0xf59e0b, emissiveIntensity: 0.5 }));
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0.08, 0.05, 0.72);
      weaponPivot.add(gun, muzzle);
    }

    root.userData = { bodyGrp, headGrp, legL, legR, weaponPivot };
    return root;
  }

  // Sun Temple concentric stone floor texture (512x512)
  function makeSunTempleFloorTex() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(0, 0, 512, 512);
    const cx = 256, cy = 256;
    const rad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 250);
    rad.addColorStop(0, '#fef3c7');
    rad.addColorStop(0.55, '#fed7aa');
    rad.addColorStop(1, '#fdba74');
    ctx.fillStyle = rad;
    ctx.beginPath(); ctx.arc(cx, cy, 252, 0, Math.PI * 2); ctx.fill();
    // Sunburst rays
    ctx.save(); ctx.translate(cx, cy);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(251,146,60,0.22)' : 'rgba(255,255,255,0.24)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-26, -245); ctx.lineTo(26, -245); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // Concentric carved rings
    [[232, '#c2410c', 14], [190, '#ea580c', 5], [132, '#f97316', 6], [68, '#fbbf24', 10]].forEach(([r, col, lw]) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    });
    // Corner sun diamond medallion
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.arc(cx, cy, 28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
    return new THREE.CanvasTexture(c);
  }

  // Lush meadow grass floor texture with patches, wildflowers & center stone ring
  function makeMeadowFloorTex() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(0, 0, 512, 512);
    const cx = 256, cy = 256;
    const bg = ctx.createRadialGradient(cx, cy, 30, cx, cy, 260);
    bg.addColorStop(0, '#86efac');
    bg.addColorStop(0.65, '#4ade80');
    bg.addColorStop(1, '#22c55e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 512);
    // Soft organic grass tufts
    for (let i = 0; i < 42; i++) {
      const a = i * 2.39996;
      const d = 35 + ((i * 53) % 195);
      const px = cx + Math.cos(a) * d;
      const py = cy + Math.sin(a) * d;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(22,163,74,0.22)' : 'rgba(187,247,208,0.3)';
      ctx.beginPath(); ctx.ellipse(px, py, 20 + (i % 12), 11 + (i % 6), a, 0, Math.PI * 2); ctx.fill();
    }
    // Center ancient stone ring
    ctx.strokeStyle = 'rgba(255,251,235,0.68)'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(cx, cy, 88, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(21,128,61,0.3)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 165, 0, Math.PI * 2); ctx.stroke();
    // Wildflowers
    for (let i = 0; i < 36; i++) {
      const a = i * 1.97;
      const d = 55 + ((i * 71) % 185);
      const px = cx + Math.cos(a) * d;
      const py = cy + Math.sin(a) * d;
      ctx.fillStyle = i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#ffffff' : '#fbcfe8';
      ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  // 2-tier stylized floating cliff island (top walkable deck + warm tapered cliff underbelly)
  function makeFloatingCliffIsland(radius, topMat, cliffHex, rimHex) {
    const grp = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.98, 0.72, 32), topMat);
    deck.position.y = -0.36;
    addOutline(deck, 1.015, rimHex !== undefined ? rimHex : 0x1e293b);
    grp.add(deck);

    const cMat = toonMat(cliffHex || 0xc2410c);
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius * 0.68, 2.2, 20), cMat);
    tier1.position.y = -1.78;
    addOutline(tier1, 1.02, 0x431407);
    grp.add(tier1);

    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.24, 2.6, 14), toonMat(0x7c2d12));
    tier2.position.y = -3.95;
    grp.add(tier2);
    return grp;
  }

  // Cute multi-part 3D enemy (slime or goblin) with fierce eyes, horns/helm & shadow
  function makeCuteEnemy(kind) {
    const grp = new THREE.Group();
    grp.add(makeContactShadow(0.62));
    const bodyGrp = new THREE.Group();
    grp.add(bodyGrp);

    const isGoblin = kind === 'goblin';
    const col = isGoblin ? 0xef4444 : 0xf97316;
    const mat = toonMat(col);
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const body = new THREE.Mesh(
      isGoblin ? new THREE.SphereGeometry(0.46, 12, 10) : new THREE.SphereGeometry(0.54, 14, 12),
      mat
    );
    body.scale.set(1.06, isGoblin ? 1.02 : 0.84, 0.98);
    body.position.y = isGoblin ? 0.56 : 0.44;
    addOutline(body, 1.08, 0x450a0a);
    bodyGrp.add(body);

    // Eyes
    for (const ex of [-0.18, 0.18]) {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), whiteMat);
      ew.position.set(ex, isGoblin ? 0.64 : 0.5, 0.42);
      const ep = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), darkMat);
      ep.position.set(ex, isGoblin ? 0.63 : 0.5, 0.51);
      bodyGrp.add(ew, ep);
    }

    if (isGoblin) {
      // Helmet + horns
      const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 0.28, 10), toonMat(0x334155));
      helm.position.y = 0.96;
      addOutline(helm, 1.07, 0x0f172a);
      bodyGrp.add(helm);
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 6), toonMat(0xfbbf24));
        horn.position.set(sx * 0.32, 1.12, 0);
        horn.rotation.z = -sx * 0.45;
        bodyGrp.add(horn);
      }
    } else {
      // Cute slime leaf/spike sprout
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 6), toonMat(0xfef08a));
      crest.position.set(0, 0.92, -0.05);
      addOutline(crest, 1.09, 0x7c2d12);
      bodyGrp.add(crest);
    }
    grp.userData = { bodyGrp };
    return grp;
  }

  // Stylized Biplane with Chibi Hippo Pilot facing FORWARD (-Z)
  function makeHippoPlane() {
    const root = new THREE.Group();
    root.add(makeContactShadow(1.35));
    const craft = new THREE.Group();
    root.add(craft);

    const whiteMat = toonMat(0xf8fafc);
    const blueMat = toonMat(0x0284c7);
    const redMat = toonMat(0xe11d48);
    const goldMat = toonMat(0xfbbf24);
    const skinMat = toonMat(0x93c5fd);
    const snoutMat = toonMat(0xfce7f3);

    // Aerodynamic fuselage pointing -Z
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 2.55, 14), whiteMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.set(0, 1.15, 0.1);
    addOutline(fuse, 1.055, 0x0c4a6e);
    craft.add(fuse);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 12), redMat);
    nose.scale.set(1, 0.95, 0.72);
    nose.position.set(0, 1.15, -1.18);
    addOutline(nose, 1.06, 0x450a0a);
    craft.add(nose);

    // Spinning golden propeller
    const propeller = new THREE.Group();
    propeller.position.set(0, 1.15, -1.62);
    const hub = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 10), goldMat);
    hub.rotation.x = -Math.PI / 2;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 0.06), goldMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 0.06), goldMat);
    propeller.add(hub, b1, b2);
    craft.add(propeller);

    // Lower & Upper Biplane Wings
    const wingLow = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 0.95), blueMat);
    wingLow.position.set(0, 0.88, -0.2);
    addOutline(wingLow, 1.045, 0x0c4a6e);
    const wingTop = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 0.82), redMat);
    wingTop.position.set(0, 2.02, -0.25);
    addOutline(wingTop, 1.045, 0x450a0a);
    craft.add(wingLow, wingTop);

    // Wing struts
    for (const sx of [-1.25, 1.25]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.12, 8), goldMat);
      strut.position.set(sx, 1.45, -0.22);
      craft.add(strut);
    }

    // Tail fin & stabilizer
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.56), blueMat);
    hTail.position.set(0, 1.25, 1.25);
    addOutline(hTail, 1.06, 0x0c4a6e);
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.65), redMat);
    vTail.position.set(0, 1.62, 1.28);
    addOutline(vTail, 1.06, 0x450a0a);
    craft.add(hTail, vTail);

    // Dual cyan jet boosters at rear
    for (const ex of [-0.28, 0.28]) {
      const glow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.68, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      glow.rotation.x = Math.PI / 2;
      glow.position.set(ex, 1.12, 1.65);
      craft.add(glow);
    }

    // Chibi Hippo Pilot seated inside cockpit facing -Z
    const pilot = new THREE.Group();
    pilot.position.set(0, 1.68, 0.18);
    const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), skinMat);
    addOutline(pHead, 1.07, 0x0f172a);
    const pSnout = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), snoutMat);
    pSnout.scale.set(1.2, 0.72, 0.8);
    pSnout.position.set(0, -0.06, -0.28);
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.92), goldMat);
    scarf.position.set(0.12, -0.22, 0.45);
    scarf.rotation.y = 0.2;
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 18), toonMat(0x78350f));
    strap.rotation.x = Math.PI / 2 - 0.18;
    strap.position.y = 0.14;
    pilot.add(pHead, pSnout, scarf, strap);
    craft.add(pilot);

    root.userData = { craft, propeller, pilot };
    return root;
  }

  // Sculpted Multi-Part Stylized Boss (emperor / dragon / slime)
  function makeStylizedBoss(theme) {
    const root = new THREE.Group();
    root.add(makeContactShadow(1.75));
    const core = new THREE.Group();
    root.add(core);

    const pCol = theme === 'dragon' ? 0xf97316 : theme === 'slime' ? 0xef4444 : 0xe11d48;
    const bodyMat = toonMat(pCol);
    const navyMat = toonMat(0x1e293b);
    const goldMat = toonMat(0xfbbf24);
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeGlow = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const wingPivotL = new THREE.Group();
    const wingPivotR = new THREE.Group();
    const weaponPivot = new THREE.Group();
    const crown = new THREE.Group();
    let torso;

    if (theme === 'slime') {
      torso = new THREE.Mesh(new THREE.SphereGeometry(1.38, 18, 14), bodyMat);
      torso.scale.set(1.14, 0.92, 1.0);
      torso.position.y = 1.28;
      addOutline(torso, 1.055, 0x450a0a);
      core.add(torso);
      // Big expressive angry cartoon eyes + toothy grin
      for (const ex of [-0.46, 0.46]) {
        const ew = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), whiteMat);
        ew.position.set(ex, 1.56, 1.18);
        const ep = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), darkMat);
        ep.position.set(ex, 1.52, 1.38);
        core.add(ew, ep);
      }
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.16), darkMat);
      mouth.position.set(0, 1.06, 1.22);
      core.add(mouth);
      for (const tx of [-0.24, 0, 0.24]) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 5), whiteMat);
        tooth.rotation.x = Math.PI;
        tooth.position.set(tx, 1.12, 1.3);
        core.add(tooth);
      }
      crown.position.y = 2.52;
      for (let i = -1; i <= 1; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.24, i === 0 ? 0.78 : 0.56, 6), goldMat);
        sp.position.set(i * 0.38, i === 0 ? 0.1 : 0, 0);
        sp.rotation.z = -i * 0.22;
        addOutline(sp, 1.07, 0x78350f);
        crown.add(sp);
      }
      core.add(crown);
    } else if (theme === 'dragon') {
      torso = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), bodyMat);
      torso.scale.set(1.05, 0.92, 1.35);
      torso.position.y = 1.65;
      addOutline(torso, 1.055, 0x7c2d12);
      core.add(torso);
      // Dragon head & snout
      const dHead = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.78, 1.22), bodyMat);
      dHead.position.set(0, 2.38, 1.05);
      addOutline(dHead, 1.06, 0x7c2d12);
      core.add(dHead);
      for (const ex of [-0.36, 0.36]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.12), eyeGlow);
        eye.position.set(ex, 2.52, 1.66);
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 6), goldMat);
        horn.position.set(ex * 1.1, 2.98, 0.78);
        horn.rotation.x = -0.5;
        addOutline(horn, 1.07, 0x78350f);
        core.add(eye, horn);
      }
      // Broad 2-tier wings
      wingPivotL.position.set(-0.9, 2.05, 0.1);
      wingPivotR.position.set(0.9, 2.05, 0.1);
      for (const [pv, sx] of [[wingPivotL, -1], [wingPivotR, 1]]) {
        const inner = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.86, 0.14), bodyMat);
        inner.position.set(sx * 0.85, 0.28, 0);
        inner.rotation.z = sx * 0.22;
        addOutline(inner, 1.06, 0x7c2d12);
        const outer = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.75, 4), goldMat);
        outer.position.set(sx * 1.95, 0.62, 0);
        outer.rotation.z = -sx * 1.15;
        addOutline(outer, 1.06, 0x78350f);
        pv.add(inner, outer);
        core.add(pv);
      }
      // Spiked tail
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.85, 8), bodyMat);
      tail.rotation.x = -Math.PI / 2 - 0.18;
      tail.position.set(0, 1.45, -1.65);
      addOutline(tail, 1.06, 0x7c2d12);
      core.add(tail);
    } else {
      // Emperor / Thunder General: Armored knight body, cape, horned helm, greatsword & golden halo!
      torso = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.72, 1.75, 10), navyMat);
      torso.position.y = 1.45;
      addOutline(torso, 1.055, 0x0f172a);
      core.add(torso);

      const chest = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.96, 1.05), bodyMat);
      chest.position.set(0, 1.72, 0.14);
      addOutline(chest, 1.055, 0x450a0a);
      core.add(chest);

      const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
      coreGem.position.set(0, 1.76, 0.72);
      core.add(coreGem);

      // Crimson flowing cape
      const cape = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.05, 0.14), toonMat(0xbe123c));
      cape.position.set(0, 1.38, -0.68);
      cape.rotation.x = 0.22;
      addOutline(cape, 1.045, 0x450a0a);
      core.add(cape);

      // Golden Rune Halo behind back
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 8, 32), goldMat);
      halo.position.set(0, 2.25, -0.82);
      core.add(halo);

      // Armored helmet + glowing visor eyes + curved golden horns
      const helm = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.88, 0.92), navyMat);
      helm.position.set(0, 2.75, 0.08);
      addOutline(helm, 1.06, 0x0f172a);
      core.add(helm);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.12), darkMat);
      visor.position.set(0, 2.72, 0.54);
      core.add(visor);
      for (const ex of [-0.22, 0.22]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.14), eyeGlow);
        eye.position.set(ex, 2.72, 0.57);
        eye.rotation.z = ex < 0 ? -0.2 : 0.2;
        core.add(eye);
      }
      crown.position.y = 3.18;
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.96, 7), goldMat);
        horn.position.set(sx * 0.56, 0.22, 0);
        horn.rotation.z = -sx * 0.52;
        addOutline(horn, 1.07, 0x78350f);
        crown.add(horn);
      }
      core.add(crown);

      // Armored Pauldrons
      wingPivotL.position.set(-1.12, 2.08, 0);
      wingPivotR.position.set(1.12, 2.08, 0);
      for (const [pv, sx] of [[wingPivotL, -1], [wingPivotR, 1]]) {
        const pdr = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), bodyMat);
        pdr.scale.set(1.2, 0.9, 1.05);
        addOutline(pdr, 1.07, 0x450a0a);
        const rim = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 6), goldMat);
        rim.position.set(sx * 0.34, 0.38, 0);
        rim.rotation.z = -sx * 0.55;
        pv.add(pdr, rim);
        core.add(pv);
      }

      // Giant Greatsword weaponPivot
      weaponPivot.position.set(1.38, 1.55, 0.35);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.45, 0.12), toonMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 0.35 }));
      blade.position.set(0.18, 1.25, 0.35);
      blade.rotation.z = -0.22;
      addOutline(blade, 1.07, 0x78350f);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.2, 0.28), goldMat);
      guard.position.set(-0.04, 0.12, 0.35);
      guard.rotation.z = -0.22;
      weaponPivot.add(blade, guard);
      core.add(weaponPivot);
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.55, 1.88, 32),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    root.add(ring);

    root.userData = { core, torso, bodyMat, wingPivotL, wingPivotR, weaponPivot, crown, ring };
    return root;
  }

  function makeVfx(scene) {
    const items = [];
    const sphereGeo = new THREE.SphereGeometry(0.16, 8, 8);
    const ringGeo = new THREE.TorusGeometry(0.75, 0.09, 8, 28);
    const arcGeo = new THREE.TorusGeometry(1.2, 0.12, 6, 20, Math.PI * 0.8);

    function burst(x, y, z, colHex, count) {
      const n = isReducedMotion() ? Math.min(5, count || 12) : (count || 14);
      for (let i = 0; i < n; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 1 });
        const m = new THREE.Mesh(sphereGeo, mat);
        m.position.set(x, y, z);
        const a = Math.random() * Math.PI * 2;
        const sp = 2.2 + Math.random() * 5.0;
        scene.add(m);
        items.push({
          type: 'p', m, mat,
          vx: Math.cos(a) * sp,
          vy: 1.5 + Math.random() * 4.5,
          vz: Math.sin(a) * sp * 0.8,
          life: 0.45 + Math.random() * 0.35,
          age: 0
        });
      }
    }

    function ring(x, y, z, colHex, scaleMax, flat) {
      const mat = new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
      const m = new THREE.Mesh(ringGeo, mat);
      m.position.set(x, y, z);
      if (flat !== false) m.rotation.x = -Math.PI / 2;
      scene.add(m);
      items.push({ type: 'r', m, mat, sMax: scaleMax || 3.4, life: 0.46, age: 0 });
    }

    function slashArc(x, y, z, colHex, rotY) {
      const mat = new THREE.MeshBasicMaterial({ color: colHex || 0xfde047, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
      const m = new THREE.Mesh(arcGeo, mat);
      m.position.set(x, y, z);
      m.rotation.set(Math.PI / 2, rotY || 0, -Math.PI * 0.4);
      scene.add(m);
      items.push({ type: 'a', m, mat, life: 0.24, age: 0 });
    }

    function update(dt) {
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.age += dt;
        const p = it.age / it.life;
        if (p >= 1) {
          scene.remove(it.m);
          it.mat.dispose();
          items.splice(i, 1);
          continue;
        }
        if (it.type === 'p') {
          it.vy -= 12 * dt;
          it.m.position.x += it.vx * dt;
          it.m.position.y += it.vy * dt;
          it.m.position.z += it.vz * dt;
          it.m.scale.setScalar(Math.max(0.1, 1 - p * 0.85));
          it.mat.opacity = 1 - p;
        } else if (it.type === 'r') {
          it.m.scale.setScalar(0.35 + p * it.sMax);
          it.mat.opacity = (1 - p) * 0.9;
        } else {
          it.m.scale.setScalar(0.8 + p * 1.15);
          it.m.rotation.z += dt * 5;
          it.mat.opacity = 1 - p;
        }
      }
    }

    return { burst, ring, slashArc, update };
  }

  // =========================================================================
  // 3. 3D STAGE WRAPPER (WebGL + DOM Projection + Hit-stop + Shake + Clean Dispose)
  // =========================================================================
  let _activeDispose = null;

  function create3DStage(containerEl, opts) {
    if (_activeDispose) {
      try { _activeDispose(); } catch {}
      _activeDispose = null;
    }
    const o = opts || {};
    const stageEl = document.createElement('div');
    stageEl.className = 'tamn-3d-stage tamn-stylized-stage';
    if (o.bgGradient) stageEl.style.background = o.bgGradient;

    const canvas = document.createElement('canvas');
    canvas.className = 'tamn-3d-canvas tamn-stylized-canvas';
    canvas.dataset.webgl3d = o.gameId || 'stylized';
    stageEl.appendChild(canvas);

    const vignette = document.createElement('div');
    vignette.className = 'tamn-bullet-vignette';
    stageEl.appendChild(vignette);

    const overlay = document.createElement('div');
    overlay.className = 'tamn-stylized-overlay';
    stageEl.appendChild(overlay);

    containerEl.appendChild(stageEl);

    let renderer = null;
    let scene = null;
    let camera = null;
    let vfx = null;
    let useWebGL = false;

    if (isAvailable()) {
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(o.fov || 46, 16 / 9, 0.1, 140);
        vfx = makeVfx(scene);
        useWebGL = true;
      } catch {
        useWebGL = false;
      }
    }

    let width = 800;
    let height = 450;

    function resize() {
      const r = stageEl.getBoundingClientRect();
      width = Math.max(280, Math.round(r.width || 800));
      height = Math.max(240, Math.round(r.height || 420));
      if (useWebGL && renderer && camera) {
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      } else {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
    resize();

    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(resize);
      ro.observe(stageEl);
    } else {
      window.addEventListener('resize', resize);
    }

    let baseCamPos = new THREE.Vector3(0, 6, 14);
    let camLook = new THREE.Vector3(0, 1.5, 0);
    let shakeAmp = 0;
    let shakeTimer = 0;
    let hitStopMs = 0;
    let timeScale = 1.0;
    let bulletTimeActive = false;

    const projVec = useWebGL ? new THREE.Vector3() : null;

    function projectToDom(x, y, z) {
      if (!useWebGL || !camera || !projVec) {
        return { x: width * 0.5 + x * 28, y: height * 0.52 - y * 24 + z * 10, visible: true };
      }
      projVec.set(x, y, z);
      projVec.project(camera);
      const vis = projVec.z >= -1 && projVec.z <= 1;
      return {
        x: (projVec.x * 0.5 + 0.5) * width,
        y: (-projVec.y * 0.5 + 0.5) * height,
        visible: vis
      };
    }

    function setCamera(px, py, pz, lx, ly, lz) {
      baseCamPos.set(px, py, pz);
      camLook.set(lx, ly, lz);
      if (camera) {
        camera.position.copy(baseCamPos);
        camera.lookAt(camLook);
      }
    }

    function shake(amp, dur) {
      if (isReducedMotion()) return;
      shakeAmp = Math.max(shakeAmp, amp || 0.35);
      shakeTimer = Math.max(shakeTimer, dur || 0.22);
    }

    function hitStop(ms) {
      if (isReducedMotion()) return;
      hitStopMs = Math.max(hitStopMs, Math.min(140, ms || 55));
    }

    function setBulletTime(active, scale) {
      bulletTimeActive = Boolean(active);
      timeScale = bulletTimeActive ? (scale || 0.28) : 1.0;
      vignette.classList.toggle('is-active', bulletTimeActive);
    }

    let disposed = false;
    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;
    let onFrame = null;

    if (useWebGL) {
      window.TamnWebGL3D._activeCount = (window.TamnWebGL3D._activeCount || 0) + 1;
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', resize);
      if (useWebGL) {
        window.TamnWebGL3D._activeCount = Math.max(0, (window.TamnWebGL3D._activeCount || 1) - 1);
        scene.traverse(obj => {
          if (obj.geometry && typeof obj.geometry.dispose === 'function' && !obj.userData.__shared) {
            obj.geometry.dispose();
          }
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach(m => {
              if (m && typeof m.dispose === 'function' && !Object.values(_matCache).includes(m)) {
                m.dispose();
              }
            });
          }
        });
        try { renderer.dispose(); } catch {}
      }
    }

    function step(now) {
      if (disposed) return;
      if (!document.body.contains(stageEl)) {
        dispose();
        return;
      }
      const rawDt = Math.min(0.05, Math.max(0.008, (now - lastNow) * 0.001));
      lastNow = now;

      if (hitStopMs > 0) {
        hitStopMs = Math.max(0, hitStopMs - rawDt * 1000);
        if (useWebGL && renderer && scene && camera) renderer.render(scene, camera);
        rafId = requestAnimationFrame(step);
        if (typeof state !== 'undefined' && Array.isArray(state.rafs)) state.rafs.push(rafId);
        return;
      }

      const dt = rawDt * timeScale;
      elapsed += dt;

      if (onFrame) onFrame(dt, rawDt, elapsed);
      if (vfx) vfx.update(dt);

      if (useWebGL && camera && renderer && scene) {
        camera.position.copy(baseCamPos);
        if (shakeTimer > 0) {
          shakeTimer = Math.max(0, shakeTimer - rawDt);
          const f = shakeAmp * Math.min(1, shakeTimer * 5);
          camera.position.x += (Math.random() - 0.5) * f;
          camera.position.y += (Math.random() - 0.5) * f;
        } else {
          shakeAmp = 0;
        }
        camera.lookAt(camLook);
        renderer.render(scene, camera);
      }

      rafId = requestAnimationFrame(step);
      if (typeof state !== 'undefined' && Array.isArray(state.rafs)) state.rafs.push(rafId);
    }

    function start(loopFn) {
      onFrame = loopFn;
      lastNow = performance.now();
      if (onFrame) onFrame(0.016, 0.016, 0);
      if (useWebGL && renderer && scene && camera) renderer.render(scene, camera);
      rafId = requestAnimationFrame(step);
      if (typeof state !== 'undefined' && Array.isArray(state.rafs)) state.rafs.push(rafId);
    }

    _activeDispose = dispose;

    return {
      stageEl,
      canvas,
      overlay,
      vignette,
      useWebGL,
      scene,
      camera,
      vfx,
      getWidth: () => width,
      getHeight: () => height,
      setCamera,
      projectToDom,
      shake,
      hitStop,
      setBulletTime,
      isBulletTime: () => bulletTimeActive,
      start,
      dispose,
      clearOverlay() { overlay.innerHTML = ''; },
      draw2DFallback(drawFn) {
        if (useWebGL) return;
        const ctx = canvas.getContext('2d');
        if (ctx) drawFn(ctx, width, height);
      }
    };
  }

  // =========================================================================
  // 4. SHARED ROGUELIKE UPGRADE MODAL & WORD DISTRACTORS
  // =========================================================================
  function getOptionsForWord(wordObj, count) {
    const k = count || 3;
    const target = wordObj || { word: 'victory', meaning: 'chiến thắng', ipa: '' };
    const dist = typeof window.getGameDistractors === 'function'
      ? window.getGameDistractors(target, k - 1)
      : [
          { word: 'cloud', meaning: 'đám mây' },
          { word: 'shield', meaning: 'chiếc khiên' },
          { word: 'skyway', meaning: 'đường mây' }
        ].slice(0, k - 1);
    return [target, ...dist].sort(() => Math.random() - 0.5);
  }

  function showRoguelikePicker(stageEl, title, subtitle, pool, onPick) {
    const old = stageEl.querySelector('.tamn-roguelike-modal');
    if (old) old.remove();
    const choices = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    Sfx.levelup();
    const modal = document.createElement('div');
    modal.className = 'tamn-roguelike-modal';
    modal.innerHTML = `
      <div class="tamn-roguelike-panel">
        <div class="text-center space-y-1">
          <div class="inline-block px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider">⚡ CHỌN NÂNG CẤP</div>
          <h3 class="text-base sm:text-lg font-black text-slate-900">${esc(title)}</h3>
          ${subtitle ? `<p class="text-xs font-semibold text-slate-600">${esc(subtitle)}</p>` : ''}
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          ${choices.map((c, idx) => `
            <button type="button" data-idx="${idx}" class="tamn-roguelike-card text-left cursor-pointer">
              <div class="flex items-center justify-between gap-2">
                <span class="text-2xl">${c.icon}</span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-black" style="background:${c.badgeBg || '#e0f2fe'};color:${c.badgeFg || '#0369a1'};">${esc(c.tag || 'BUFF')}</span>
              </div>
              <div class="font-black text-sm text-slate-900 mt-1.5">${esc(c.name)}</div>
              <div class="text-xs text-slate-600 leading-snug mt-0.5">${esc(c.desc)}</div>
            </button>
          `).join('')}
        </div>
      </div>`;
    stageEl.appendChild(modal);
    modal.querySelectorAll('.tamn-roguelike-card').forEach(btn => {
      btn.onclick = () => {
        const picked = choices[Number(btn.dataset.idx)];
        Sfx.card();
        modal.remove();
        if (onPick && picked) onPick(picked);
      };
    });
  }

  function hudBarHtml(icon, name, statsHtml, extraOpts) {
    const o = extraOpts || {};
    const modeLabel = o.endless ? '♾️ VÔ TẬN' : '⚔️ CHIẾN DỊCH';
    return `
      <div class="tamn-game-hudbar">
        <div class="flex items-center gap-2 min-w-0">
          <button type="button" onclick="go('games')" class="min-h-[40px] px-3 rounded-xl bg-white/95 border border-slate-200 text-slate-800 text-xs font-black cursor-pointer shrink-0 shadow-sm">← Kho Game</button>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="text-base shrink-0">${icon}</span>
              <span class="text-xs sm:text-sm font-black text-slate-900 truncate">${esc(name)}</span>
              <span class="hidden sm:inline-block px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-black shrink-0">${modeLabel}</span>
            </div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end text-xs font-black">
          ${statsHtml || ''}
          <button type="button" onclick="window.TamnGameSfx.toggleMute()" class="tamn-sfx-toggle min-h-[36px] px-2.5 rounded-xl bg-white/95 border border-slate-200 text-slate-700 text-[11px] font-extrabold cursor-pointer shrink-0">${Sfx.muted ? '🔇 Tắt âm' : '🔊 Âm thanh'}</button>
        </div>
      </div>`;
  }

  function playWordVoice(word) {
    try {
      if (typeof window.playLtWordAudioV18 === 'function') window.playLtWordAudioV18(word);
    } catch {}
  }

  function showFloatBadge(overlayEl, text, colorHex) {
    const el = document.createElement('div');
    el.className = 'tamn-stage-toast';
    el.style.background = colorHex || '#0284c7';
    el.textContent = text;
    overlayEl.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 950);
  }

  function renderTouchJoystick(overlayEl, onMove) {
    const pad = document.createElement('div');
    pad.className = 'tamn-vjoy';
    const knob = document.createElement('div');
    knob.className = 'tamn-vjoy__knob';
    pad.appendChild(knob);
    overlayEl.appendChild(pad);

    let activeId = null;
    let cx = 0;
    let cy = 0;
    const maxR = 34;

    function reset() {
      activeId = null;
      knob.style.transform = 'translate(0px, 0px)';
      onMove(0, 0);
    }

    pad.addEventListener('pointerdown', ev => {
      ev.stopPropagation();
      activeId = ev.pointerId;
      try { pad.setPointerCapture(ev.pointerId); } catch {}
      const r = pad.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      const dx = ev.clientX - cx;
      const dy = ev.clientY - cy;
      const d = Math.hypot(dx, dy) || 1;
      const cl = Math.min(maxR, d);
      const nx = (dx / d) * cl;
      const ny = (dy / d) * cl;
      knob.style.transform = `translate(${nx}px, ${ny}px)`;
      onMove(nx / maxR, ny / maxR);
    });

    pad.addEventListener('pointermove', ev => {
      if (ev.pointerId !== activeId) return;
      ev.stopPropagation();
      const dx = ev.clientX - cx;
      const dy = ev.clientY - cy;
      const d = Math.hypot(dx, dy) || 1;
      const cl = Math.min(maxR, d);
      const nx = (dx / d) * cl;
      const ny = (dy / d) * cl;
      knob.style.transform = `translate(${nx}px, ${ny}px)`;
      onMove(nx / maxR, ny / maxR);
    });

    pad.addEventListener('pointerup', reset);
    pad.addEventListener('pointercancel', reset);
    return { pad, reset };
  }

  function makeWaveGoal(sess) {
    const total = Math.max(5, Number(sess.total) || 10);
    return {
      total,
      wave1End: Math.max(2, Math.floor(total * 0.35)),
      wave2End: Math.max(4, Math.floor(total * 0.7))
    };
  }

  window.TamnStylized3D = {
    isAvailable,
    isReducedMotion,
    loadBestWave,
    saveBestWave,
    toonMat,
    addOutline,
    makeContactShadow,
    makeCapsule,
    makeSkyDome,
    addStylizedLights,
    spawnFluffyClouds,
    makeStylizedFloorTex,
    makeSunTempleFloorTex,
    makeMeadowFloorTex,
    makeFloatingCliffIsland,
    makeCuteEnemy,
    makeHippoPlane,
    makeHippoHero,
    makeStylizedBoss,
    create3DStage,
    getOptionsForWord,
    showRoguelikePicker,
    hudBarHtml,
    playWordVoice,
    showFloatBadge,
    renderTouchJoystick,
    makeWaveGoal,
    Sfx
  };

  // Compatibility shim so legacy checks see TamnWebGL3D as available
  window.TamnWebGL3D = {
    isAvailable,
    _activeCount: 0,
    mount: () => null
  };
})();
