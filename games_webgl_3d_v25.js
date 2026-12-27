/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v25.0 — REAL THREE.JS WEBGL2 PBR 3D ARCADE ENGINE
 * - Hardware-accelerated WebGL2 with ACES Filmic tone mapping, PCF soft shadows,
 *   3-point PBR lighting, procedural CanvasTextures, and 3D VFX shockwaves.
 * - Sculpted multi-part 3D scenes for all 10 action/arcade vocabulary games.
 * - Cleanly disposes GPU resources on unmount; auto-falls back to 2D if unavailable.
 * ========================================================================== */

(function () {
  const TEX_CACHE = {};

  function isReducedMotion() {
    try {
      return document.body.classList.contains('reduce-motion') ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  function isAvailable() {
    return Boolean(window.THREE && typeof window.THREE.WebGLRenderer === 'function');
  }

  function makeCanvasTex(key, size, drawFn, repeatX, repeatY) {
    if (TEX_CACHE[key]) return TEX_CACHE[key];
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (repeatX || repeatY) tex.repeat.set(repeatX || 1, repeatY || 1);
    tex.encoding = THREE.sRGBEncoding;
    TEX_CACHE[key] = tex;
    return tex;
  }

  function gridTex(key, bg, line, accent, rx, ry) {
    return makeCanvasTex(key, 256, (ctx, s) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = line;
      ctx.lineWidth = 3;
      for (let i = 0; i <= 4; i++) {
        const p = (i * s) / 4;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, s); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(s, p); ctx.stroke();
      }
      ctx.fillStyle = accent;
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          ctx.fillRect((i * s) / 4 - 2, (j * s) / 4 - 2, 4, 4);
        }
      }
    }, rx, ry);
  }

  function roadTex() {
    return makeCanvasTex('road_v25', 512, (ctx, s) => {
      ctx.fillStyle = '#141923';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        const v = 22 + ((i * 37) % 28);
        ctx.fillStyle = `rgba(${v},${v + 4},${v + 12},0.35)`;
        ctx.fillRect((i * 73) % s, (i * 131) % s, 3, 3);
      }
      // Subtle tyre tracks
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(s * 0.19, 0, s * 0.11, s);
      ctx.fillRect(s * 0.70, 0, s * 0.11, s);
      // Red/white kerbs
      const segs = 8;
      for (let i = 0; i < segs; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#e11d48' : '#f8fafc';
        ctx.fillRect(0, (i * s) / segs, 28, s / segs);
        ctx.fillRect(s - 28, (i * s) / segs, 28, s / segs);
      }
      // Shoulder stripes
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(30, 0, 5, s);
      ctx.fillRect(s - 35, 0, 5, s);
      // Center dashed line
      ctx.fillStyle = '#f8fafc';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(s / 2 - 5, i * (s / 4) + 14, 10, s / 8);
      }
    }, 1, 6);
  }

  function stoneTex(key, base, mortar, rx, ry) {
    return makeCanvasTex(key, 256, (ctx, s) => {
      ctx.fillStyle = mortar;
      ctx.fillRect(0, 0, s, s);
      const rows = 4, cols = 2, h = s / rows, w = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (w / 2);
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle = base;
          ctx.fillRect(c * w + off + 3, r * h + 3, w - 6, h - 6);
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(c * w + off + 3, r * h + 3, w - 6, 4);
        }
      }
    }, rx, ry);
  }

  function woodTex(key, rx, ry) {
    return makeCanvasTex(key, 256, (ctx, s) => {
      ctx.fillStyle = '#3d2514';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#4d2e18' : '#3a2212';
        ctx.fillRect(0, (i * s) / 8, s, s / 8 - 2);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(0, (i * s) / 8 + s / 8 - 2, s, 2);
      }
    }, rx, ry);
  }

  function makeVfx(scene) {
    const items = [];
    const sphereGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const ringGeo = new THREE.TorusGeometry(0.65, 0.06, 8, 28);

    function burst(x, y, z, colHex, count) {
      const n = count || 18;
      for (let i = 0; i < n; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 1 });
        const m = new THREE.Mesh(sphereGeo, mat);
        m.position.set(x, y, z);
        const a = Math.random() * Math.PI * 2;
        const sp = 1.6 + Math.random() * 4.2;
        scene.add(m);
        items.push({
          type: 'p', m, mat,
          vx: Math.cos(a) * sp,
          vy: (Math.random() - 0.15) * 4.5,
          vz: Math.sin(a) * sp * 0.7,
          life: 0.7 + Math.random() * 0.45,
          age: 0,
        });
      }
    }

    function ring(x, y, z, colHex, scaleMax) {
      const mat = new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
      const m = new THREE.Mesh(ringGeo, mat);
      m.position.set(x, y, z);
      scene.add(m);
      items.push({ type: 'r', m, mat, sMax: scaleMax || 4.0, life: 0.55, age: 0 });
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
          it.vy -= 7.5 * dt;
          it.m.position.x += it.vx * dt;
          it.m.position.y += it.vy * dt;
          it.m.position.z += it.vz * dt;
          it.m.scale.setScalar(1 - p * 0.7);
          it.mat.opacity = 1 - p;
        } else {
          it.m.scale.setScalar(0.5 + p * it.sMax);
          it.mat.opacity = (1 - p) * 0.9;
        }
      }
    }

    return { burst, ring, update };
  }

  function addStandardLights(scene, opts) {
    const o = opts || {};
    const hemi = new THREE.HemisphereLight(o.sky || 0xdbeafe, o.ground || 0x0f172a, o.hemiInt || 0.75);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(o.keyCol || 0xfff7ed, o.keyInt || 1.6);
    key.position.set(o.keyX || 7, o.keyY || 11, o.keyZ || 8);
    key.castShadow = true;
    key.shadow.mapSize.width = 512;
    key.shadow.mapSize.height = 512;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 40;
    key.shadow.camera.left = -12;
    key.shadow.camera.right = 12;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -10;
    scene.add(key);
    const rim = new THREE.PointLight(o.rimCol || 0x38bdf8, o.rimInt || 1.8, 32);
    rim.position.set(o.rimX || -6, o.rimY || 5, o.rimZ || -5);
    scene.add(rim);
    return { hemi, key, rim };
  }

  function stdMat(color, opts) {
    return new THREE.MeshStandardMaterial(Object.assign({ color, metalness: 0.35, roughness: 0.45 }, opts || {}));
  }

  // =========================================================================
  // 10 SCULPTED REAL 3D SCENES
  // =========================================================================
  const SCENES = {
    silksong(scene, camera, vfx) {
      scene.background = new THREE.Color(0x0b0d17);
      scene.fog = new THREE.FogExp2(0x1b0b16, 0.042);
      camera.position.set(0, 3.0, 10.6);
      camera.lookAt(0, 1.5, 0);
      addStandardLights(scene, { sky: 0xfca5a5, ground: 0x05070e, keyCol: 0xffdfb0, keyInt: 1.05, rimCol: 0xe11d48, rimInt: 1.9, rimX: 0, rimY: 5, rimZ: -6 });

      // Glossy marble cathedral floor
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(36, 36),
        stdMat(0xffffff, { map: gridTex('ss_floor', '#160d18', '#3f1526', '#fb7185', 8, 8), metalness: 0.68, roughness: 0.24 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      // Back cathedral rose window glow
      const roseGlow = new THREE.Mesh(new THREE.RingGeometry(1.1, 3.4, 32), new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
      roseGlow.position.set(0, 4.2, -10.5);
      scene.add(roseGlow);

      // 8 Tall fluted stone pillars + warm sconces
      const pMat = stdMat(0xffffff, { map: stoneTex('ss_stone', '#242938', '#0d1018', 1, 4), metalness: 0.25, roughness: 0.65 });
      const capMat = stdMat(0x64748b, { metalness: 0.65, roughness: 0.3 });
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const z = 4 - i * 4.2;
          const x = sx * (5.2 + i * 0.45);
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 8.8, 12), pMat);
          col.position.set(x, 4.4, z);
          col.castShadow = true;
          scene.add(col);
          const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.45, 1.35), capMat);
          base.position.set(x, 0.22, z);
          scene.add(base);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 1.3), capMat);
          cap.position.set(x, 8.7, z);
          scene.add(cap);
          if (i === 1) {
            const torch = new THREE.PointLight(0xfbbf24, 1.6, 10);
            torch.position.set(x - sx * 0.9, 3.8, z);
            scene.add(torch);
            const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
            flame.position.copy(torch.position);
            scene.add(flame);
          }
        }
      }

      // Volumetric light shafts
      const shaftMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      for (let i = -1; i <= 1; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 11, 16, 1, true), shaftMat);
        cone.position.set(i * 3.8, 5.1, -3.5);
        cone.rotation.z = -0.18;
        scene.add(cone);
      }

      // Floating embers
      const embGeo = new THREE.BufferGeometry();
      const embPos = new Float32Array(90 * 3);
      for (let i = 0; i < 90; i++) {
        embPos[i * 3] = (Math.random() - 0.5) * 14;
        embPos[i * 3 + 1] = Math.random() * 6.5;
        embPos[i * 3 + 2] = (Math.random() - 0.5) * 12;
      }
      embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
      const embers = new THREE.Points(embGeo, new THREE.PointsMaterial({ color: 0xfde047, size: 0.14, transparent: true, opacity: 0.85 }));
      scene.add(embers);

      // Sculpted 3D Hornet Hero
      const hero = new THREE.Group();
      hero.position.set(-3.4, 0, 0.4);
      const cloakMat = stdMat(0x9f1239, { metalness: 0.25, roughness: 0.42, emissive: 0x2f0512, emissiveIntensity: 0.45 });
      const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.05, 16, 1), cloakMat);
      cloak.position.y = 1.05;
      cloak.castShadow = true;
      hero.add(cloak);
      const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.72, 0.55, 12), stdMat(0x881337, { roughness: 0.38 }));
      cape.position.y = 1.85;
      hero.add(cape);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 16), stdMat(0xf8fafc, { metalness: 0.12, roughness: 0.25 }));
      head.position.y = 2.38;
      head.scale.set(0.95, 1.08, 0.88);
      head.castShadow = true;
      hero.add(head);
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x090b12 });
      for (const ex of [-0.14, 0.14]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), eyeMat);
        eye.position.set(ex, 2.34, 0.35);
        eye.scale.set(0.85, 1.35, 0.5);
        hero.add(eye);
      }
      // Twin curved crescent horns
      const hornGeo = new THREE.ConeGeometry(0.11, 0.92, 10);
      const hornMat = stdMat(0xf1f5f9, { metalness: 0.15, roughness: 0.22 });
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(hornGeo, hornMat);
        horn.position.set(side * 0.24, 2.98, -0.02);
        horn.rotation.z = -side * 0.24;
        hero.add(horn);
      }
      // Gleaming metallic needle sword
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.08, 2.7, 10), stdMat(0xe2e8f0, { metalness: 0.92, roughness: 0.14, emissive: 0x38bdf8, emissiveIntensity: 0.22 }));
      blade.position.set(1.2, 1.55, 0.35);
      blade.rotation.z = -Math.PI / 2 + 0.08;
      hero.add(blade);
      const hilt = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 16), stdMat(0xf59e0b, { metalness: 0.88, roughness: 0.2 }));
      hilt.position.set(-0.08, 1.45, 0.35);
      hero.add(hilt);
      const heroGlow = new THREE.PointLight(0xe11d48, 0.72, 5.5);
      heroGlow.position.set(0.4, 2.2, 1.2);
      hero.add(heroGlow);
      scene.add(hero);

      // Sculpted 3D Weaver Boss
      const boss = new THREE.Group();
      boss.position.set(3.4, 2.2, -0.2);
      const carapace = new THREE.Mesh(new THREE.IcosahedronGeometry(1.12, 1), stdMat(0x1e293b, { metalness: 0.8, roughness: 0.25, emissive: 0x3b0714, emissiveIntensity: 0.35 }));
      carapace.castShadow = true;
      boss.add(carapace);
      const bMask = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 16), stdMat(0xf8fafc, { roughness: 0.25, metalness: 0.15 }));
      bMask.position.set(-0.35, 0.55, 0.72);
      boss.add(bMask);
      for (const bx of [-0.52, -0.18]) {
        const bEye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
        bEye.position.set(bx, 0.56, 1.24);
        boss.add(bEye);
      }
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.06, 10, 48), stdMat(0xfb7185, { emissive: 0xe11d48, emissiveIntensity: 1.2, metalness: 0.8, roughness: 0.2 }));
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.045, 10, 48), stdMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 1.1, metalness: 0.9, roughness: 0.2 }));
      ring2.rotation.x = Math.PI / 2.2;
      boss.add(ring1, ring2);
      const orbs = [];
      for (let i = 0; i < 4; i++) {
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), stdMat(0xf43f5e, { emissive: 0xf43f5e, emissiveIntensity: 1.4 }));
        boss.add(orb);
        orbs.push(orb);
      }
      const bossLight = new THREE.PointLight(0xf43f5e, 2.2, 10);
      boss.add(bossLight);
      scene.add(boss);

      let prevDash = 0;
      return {
        update(t, dt, st) {
          const dash = Number(st.dash || 0);
          if (dash > 0.85 && prevDash <= 0.85) {
            vfx.ring(2.6, 1.9, 0.2, 0xfde047, 3.2);
            vfx.burst(2.8, 2.0, 0.2, 0xfb7185, 22);
          }
          prevDash = dash;
          hero.position.x = -3.4 + (dash > 0 ? Math.sin(dash * Math.PI) * 5.2 : 0);
          hero.position.y = Math.sin(t * 3.8) * 0.1;
          hero.rotation.z = dash > 0 ? -0.22 : Math.sin(t * 1.9) * 0.03;
          boss.position.y = 2.25 + Math.sin(t * 2.2) * 0.24;
          boss.rotation.y = -0.35 + Math.sin(t * 0.9) * 0.14;
          ring1.rotation.x = t * 1.1; ring1.rotation.y = t * 0.7;
          ring2.rotation.z = -t * 0.9;
          orbs.forEach((o, i) => {
            const a = t * 1.8 + (i * Math.PI) / 2;
            o.position.set(Math.cos(a) * 1.95, Math.sin(a * 1.5) * 0.7, Math.sin(a) * 1.95);
            o.rotation.y = t * 2.4;
          });
          const pArr = embGeo.attributes.position.array;
          for (let i = 0; i < 90; i++) {
            pArr[i * 3 + 1] += dt * (0.45 + (i % 5) * 0.14);
            if (pArr[i * 3 + 1] > 6.5) pArr[i * 3 + 1] = 0.1;
          }
          embGeo.attributes.position.needsUpdate = true;
        },
        trigger(ev) {
          if (ev === 'hit' || ev === 'dash') {
            vfx.ring(3.0, 2.0, 0.2, 0xfde047, 3.6);
            vfx.burst(3.0, 2.0, 0.2, 0xf43f5e, 26);
          } else if (ev === 'hurt') {
            vfx.burst(-3.0, 1.8, 0.4, 0xf87171, 18);
          }
        },
      };
    },

    f1_racer(scene, camera, vfx) {
      scene.background = new THREE.Color(0x0c1930);
      scene.fog = new THREE.FogExp2(0x162447, 0.022);
      camera.position.set(0, 3.2, 8.2);
      camera.lookAt(0, 0.8, -10);
      addStandardLights(scene, { sky: 0xfdba74, ground: 0x0f172a, keyCol: 0xff9e2c, keyInt: 1.35, keyX: 0, keyY: 7, keyZ: -14, rimCol: 0x38bdf8, rimInt: 1.5, rimX: 0, rimY: 4, rimZ: 8 });

      // Glowing sunset sphere
      const sun = new THREE.Mesh(new THREE.SphereGeometry(5.8, 24, 24), new THREE.MeshBasicMaterial({ color: 0xff6b00 }));
      sun.position.set(0, 2.8, -42);
      scene.add(sun);
      const sunRing = new THREE.Mesh(new THREE.RingGeometry(5.8, 8.6, 36), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.28, side: THREE.DoubleSide }));
      sunRing.position.set(0, 2.8, -41.5);
      scene.add(sunRing);

      // Asphalt track & textured side grounds
      const rTex = roadTex();
      const road = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 76), stdMat(0xffffff, { map: rTex, roughness: 0.58, metalness: 0.22 }));
      road.rotation.x = -Math.PI / 2;
      road.position.z = -24;
      road.receiveShadow = true;
      scene.add(road);

      const gTex = gridTex('f1_side', '#0b1c36', '#0284c7', '#fbbf24', 12, 18);
      const side = new THREE.Mesh(new THREE.PlaneGeometry(90, 80), stdMat(0xffffff, { map: gTex, roughness: 0.5, metalness: 0.45 }));
      side.rotation.x = -Math.PI / 2;
      side.position.set(0, -0.05, -24);
      scene.add(side);

      // Overhead glowing racing gantries
      const arches = [];
      const archMat = stdMat(0x1e293b, { metalness: 0.85, roughness: 0.25 });
      const ledMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const ledGold = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      for (let i = 0; i < 6; i++) {
        const g = new THREE.Group();
        const lx = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 0.42), archMat);
        lx.position.set(-6.0, 2.2, 0);
        const rx = lx.clone(); rx.position.x = 6.0;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.42, 0.48), archMat);
        bar.position.y = 4.35;
        const strip = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.14, 0.18), i % 2 === 0 ? ledMat : ledGold);
        strip.position.set(0, 4.1, 0.25);
        g.add(lx, rx, bar, strip);
        g.position.z = -i * 12;
        scene.add(g);
        arches.push(g);
      }

      function buildF1Car(bodyHex, accentHex) {
        const car = new THREE.Group();
        const body = stdMat(bodyHex, { metalness: 0.72, roughness: 0.22 });
        const dark = stdMat(0x0f172a, { metalness: 0.65, roughness: 0.4 });
        const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.46, 3.2), body);
        chassis.position.y = 0.52;
        chassis.castShadow = true;
        car.add(chassis);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.5, 4), body);
        nose.rotation.x = -Math.PI / 2;
        nose.rotation.z = Math.PI / 4;
        nose.position.set(0, 0.46, -2.15);
        car.add(nose);
        const fWing = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.55), stdMat(accentHex, { metalness: 0.7, roughness: 0.25 }));
        fWing.position.set(0, 0.28, -2.35);
        car.add(fWing);
        const rWing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.12, 0.55), dark);
        rWing.position.set(0, 1.15, 1.45);
        car.add(rWing);
        for (const sx of [-0.82, 0.82]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.25), dark);
          post.position.set(sx, 0.86, 1.45);
          car.add(post);
        }
        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), stdMat(0x0284c7, { metalness: 0.92, roughness: 0.08 }));
        canopy.position.set(0, 0.88, -0.15);
        canopy.scale.set(0.95, 0.72, 1.5);
        car.add(canopy);
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), stdMat(0xfbbf24, { metalness: 0.8, roughness: 0.2 }));
        helmet.position.set(0, 0.98, 0.0);
        car.add(helmet);
        const wheels = [];
        for (const [wx, wz] of [[-1.02, -1.35], [1.02, -1.35], [-1.05, 1.18], [1.05, 1.18]]) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.42, 16), stdMat(0x090b10, { roughness: 0.85, metalness: 0.1 }));
          w.rotation.z = Math.PI / 2;
          w.position.set(wx, 0.42, wz);
          const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.45, 12), stdMat(0xe2e8f0, { metalness: 0.92, roughness: 0.18 }));
          rim.rotation.z = Math.PI / 2;
          rim.position.set(wx, 0.42, wz);
          car.add(w, rim);
          wheels.push(w);
        }
        const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
        const flameL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.6, 12), flameMat);
        flameL.rotation.x = Math.PI / 2;
        flameL.position.set(-0.34, 0.46, 2.3);
        const flameR = flameL.clone(); flameR.position.x = 0.34;
        car.add(flameL, flameR);
        return { car, wheels, flameL, flameR };
      }

      const player = buildF1Car(0xb91c1c, 0xf59e0b);
      player.car.position.set(-1.6, 0, 2.2);
      scene.add(player.car);

      const rival = buildF1Car(0x38bdf8, 0x0f172a);
      rival.car.position.set(2.0, 0, -3.5);
      scene.add(rival.car);

      let speedAcc = 0;
      return {
        update(t, dt, st) {
          const boost = Number(st.boost || 0);
          const spd = 1.0 + boost * 1.6;
          speedAcc += dt * spd;
          rTex.offset.y -= dt * (1.2 + boost * 2.2);
          gTex.offset.y -= dt * (0.9 + boost * 1.6);
          arches.forEach(a => {
            a.position.z += dt * (16 + boost * 28);
            if (a.position.z > 10) a.position.z -= 72;
          });
          player.wheels.forEach(w => { w.rotation.x -= dt * 16 * spd; });
          rival.wheels.forEach(w => { w.rotation.x -= dt * 14; });
          const fScale = 0.7 + boost * 1.8 + Math.sin(t * 26) * 0.15;
          player.flameL.scale.set(1, fScale, 1);
          player.flameR.scale.set(1, fScale, 1);
          player.car.position.x = -1.5 + Math.sin(t * 1.4) * 0.45;
          rival.car.position.z = -3.8 + boost * -1.4 + Math.sin(t * 1.1) * 1.8;
          camera.fov = 52 + boost * 14;
          camera.updateProjectionMatrix();
        },
        trigger(ev) {
          if (ev === 'boost') {
            vfx.burst(-1.5, 0.7, 4.4, 0x38bdf8, 20);
            vfx.ring(-1.5, 0.9, 4.2, 0xfbbf24, 2.2);
          }
        },
      };
    },

    galaxy_shooter(scene, camera, vfx) {
      scene.background = new THREE.Color(0x030816);
      camera.position.set(0, 5.2, 12.6);
      camera.lookAt(0, 0.4, -3.5);
      addStandardLights(scene, { sky: 0x7dd3fc, ground: 0x020617, keyCol: 0xbae6fd, keyInt: 1.5, rimCol: 0xfbbf24, rimInt: 2.2, rimX: 7, rimY: 4, rimZ: -6 });

      const sGeo = new THREE.BufferGeometry();
      const sPos = new Float32Array(260 * 3);
      for (let i = 0; i < 260; i++) {
        sPos[i * 3] = (Math.random() - 0.5) * 34;
        sPos[i * 3 + 1] = (Math.random() - 0.5) * 18;
        sPos[i * 3 + 2] = -Math.random() * 44;
      }
      sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
      const stars = new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.14 }));
      scene.add(stars);

      // Ringed planet
      const planet = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 24), stdMat(0x0ea5e9, { roughness: 0.55, metalness: 0.25, emissive: 0x082f49, emissiveIntensity: 0.6 }));
      planet.position.set(-7.5, 3.2, -16);
      scene.add(planet);
      const pRing = new THREE.Mesh(new THREE.RingGeometry(4.4, 6.2, 36), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.42, side: THREE.DoubleSide }));
      pRing.position.copy(planet.position);
      pRing.rotation.set(1.18, 0.25, 0.1);
      scene.add(pRing);

      // Starfighter
      const ship = new THREE.Group();
      ship.position.set(0, 0.1, 2.8);
      const hull = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.8, 6), stdMat(0xe2e8f0, { metalness: 0.85, roughness: 0.2 }));
      hull.rotation.x = -Math.PI / 2;
      ship.add(hull);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.15), stdMat(0x0284c7, { metalness: 0.72, roughness: 0.25 }));
      wingL.position.set(0, -0.08, 0.35);
      ship.add(wingL);
      const glass = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), stdMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.85, roughness: 0.1 }));
      glass.scale.set(0.85, 0.65, 1.45);
      glass.position.set(0, 0.28, -0.15);
      ship.add(glass);
      for (const ex of [-0.45, 0.45]) {
        const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 10), stdMat(0x334155, { metalness: 0.8, roughness: 0.25 }));
        eng.rotation.x = Math.PI / 2;
        eng.position.set(ex, 0, 1.1);
        ship.add(eng);
        const jet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        jet.position.set(ex, 0, 1.6);
        ship.add(jet);
      }
      scene.add(ship);

      // Alien Dreadnought fleet
      const aliens = [];
      for (let i = 0; i < 3; i++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), stdMat(0x1e293b, { metalness: 0.78, roughness: 0.28, emissive: 0x451a03, emissiveIntensity: 0.4 }));
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
        const halo = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.06, 8, 28), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
        halo.rotation.x = Math.PI / 2;
        g.add(body, core, halo);
        g.position.set((i - 1) * 3.8, 1.6 + (i % 2) * 0.6, -5.5 - i * 1.4);
        scene.add(g);
        aliens.push(g);
      }

      const bolts = [];
      function fireLaser() {
        for (const ox of [-0.9, 0.9]) {
          const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
          b.rotation.x = Math.PI / 2;
          b.position.set(ship.position.x + ox, ship.position.y, ship.position.z - 1.2);
          scene.add(b);
          bolts.push(b);
        }
      }

      let prevFire = 0;
      return {
        update(t, dt, st) {
          planet.rotation.y += dt * 0.14;
          ship.position.x = Math.sin(t * 1.2) * 1.6;
          ship.rotation.z = -Math.cos(t * 1.2) * 0.22;
          aliens.forEach((a, i) => {
            a.position.y = 1.65 + Math.sin(t * 2 + i * 2) * 0.42;
            a.rotation.y += dt * 0.9;
          });
          const pArr = sGeo.attributes.position.array;
          for (let i = 0; i < 260; i++) {
            pArr[i * 3 + 2] += dt * 10;
            if (pArr[i * 3 + 2] > 10) pArr[i * 3 + 2] = -40;
          }
          sGeo.attributes.position.needsUpdate = true;
          for (let i = bolts.length - 1; i >= 0; i--) {
            bolts[i].position.z -= dt * 28;
            if (bolts[i].position.z < -20) {
              scene.remove(bolts[i]);
              bolts.splice(i, 1);
            }
          }
          if (st.laser > 0.7 && prevFire <= 0.7) fireLaser();
          prevFire = Number(st.laser || 0);
        },
        trigger(ev) {
          if (ev === 'fire') {
            fireLaser();
            vfx.burst(0, 1.6, -5.5, 0xfbbf24, 24);
            vfx.ring(0, 1.6, -5.5, 0x38bdf8, 3.0);
          }
        },
      };
    },

    wizard_td(scene, camera, vfx) {
      scene.background = new THREE.Color(0x071826);
      scene.fog = new THREE.FogExp2(0x092032, 0.032);
      camera.position.set(-0.2, 5.8, 14.5);
      camera.lookAt(-0.4, 2.8, 0);
      addStandardLights(scene, { sky: 0xbae6fd, ground: 0x042f2e, keyCol: 0xecfeff, keyInt: 1.45, rimCol: 0x10b981, rimInt: 2.5, rimX: -4.5, rimY: 5, rimZ: 2 });

      // Glowing emerald moat floor
      const moat = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), stdMat(0xffffff, { map: gridTex('td_moat', '#06202e', '#0d9488', '#34d399', 8, 8), metalness: 0.72, roughness: 0.22 }));
      moat.rotation.x = -Math.PI / 2;
      scene.add(moat);

      // Stone bridge
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(18, 0.6, 3.4), stdMat(0xffffff, { map: stoneTex('td_stone', '#475569', '#1e293b', 6, 1), roughness: 0.7 }));
      bridge.position.set(1.5, 0.3, 0);
      bridge.receiveShadow = true;
      scene.add(bridge);

      // Arcane Citadel Tower
      const tower = new THREE.Group();
      tower.position.set(-4.6, 0, 0);
      const keep = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 4.4, 12), stdMat(0xffffff, { map: stoneTex('td_keep', '#334155', '#0f172a', 3, 2), roughness: 0.58 }));
      keep.position.y = 2.2;
      keep.castShadow = true;
      tower.add(keep);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const mer = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 0.45), stdMat(0x64748b, { roughness: 0.5 }));
        mer.position.set(Math.cos(a) * 1.48, 4.65, Math.sin(a) * 1.48);
        tower.add(mer);
      }
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.88), stdMat(0x34d399, { emissive: 0x10b981, emissiveIntensity: 1.35, metalness: 0.6, roughness: 0.12 }));
      crystal.position.y = 6.2;
      tower.add(crystal);
      const cRing = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
      cRing.position.y = 6.2;
      tower.add(cRing);
      const cLight = new THREE.PointLight(0x34d399, 2.8, 12);
      cLight.position.y = 6.2;
      tower.add(cLight);
      scene.add(tower);

      // Marching Armored Golems
      const golems = [];
      for (let i = 0; i < 3; i++) {
        const g = new THREE.Group();
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.72), stdMat(0xbe123c, { metalness: 0.55, roughness: 0.35, emissive: 0x3b0714, emissiveIntensity: 0.3 }));
        torso.position.y = 1.25;
        const gHead = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.52), stdMat(0x1e293b, { metalness: 0.6, roughness: 0.35 }));
        gHead.position.y = 2.08;
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
        visor.position.set(0, 2.1, -0.28);
        g.add(torso, gHead, visor);
        g.position.set(2.5 + i * 2.5, 0.6, (i % 2 === 0 ? -0.5 : 0.5));
        scene.add(g);
        golems.push(g);
      }

      return {
        update(t) {
          crystal.rotation.y = t * 1.4;
          crystal.position.y = 6.2 + Math.sin(t * 2.6) * 0.25;
          cRing.rotation.x = t * 1.1; cRing.rotation.y = -t * 0.8;
          golems.forEach((g, i) => {
            g.position.y = 0.6 + Math.abs(Math.sin(t * 3.5 + i)) * 0.16;
            g.position.x = 1.8 + i * 2.4 + Math.sin(t * 0.8 + i) * 0.45;
          });
        },
        trigger(ev) {
          if (ev === 'cast') {
            vfx.ring(2.0, 1.8, 0, 0x34d399, 3.4);
            vfx.burst(2.2, 1.8, 0, 0xfbbf24, 24);
          }
        },
      };
    },

    shadow(scene, camera, vfx) {
      scene.background = new THREE.Color(0x0b1220);
      scene.fog = new THREE.FogExp2(0x101c30, 0.036);
      camera.position.set(0, 2.7, 9.8);
      camera.lookAt(0, 1.6, 0);
      addStandardLights(scene, { sky: 0xfef3c7, ground: 0x0f172a, keyCol: 0xfffbeb, keyInt: 1.4, keyX: 0, keyY: 8, keyZ: -10, rimCol: 0xf59e0b, rimInt: 2.2, rimX: 0, rimY: 3, rimZ: 6 });

      const moon = new THREE.Mesh(new THREE.SphereGeometry(4.2, 24, 24), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
      moon.position.set(0, 4.6, -18);
      scene.add(moon);

      const deck = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), stdMat(0xffffff, { map: woodTex('dojo_wood', 6, 4), roughness: 0.62, metalness: 0.15 }));
      deck.rotation.x = -Math.PI / 2;
      deck.receiveShadow = true;
      scene.add(deck);

      // Crimson Torii gate
      const toriiMat = stdMat(0xbe123c, { roughness: 0.38, metalness: 0.25 });
      const torii = new THREE.Group();
      torii.position.set(0, 0, -5.5);
      for (const sx of [-2.4, 2.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 5.2, 12), toriiMat);
        post.position.set(sx, 2.6, 0);
        torii.add(post);
      }
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.48, 0.56), stdMat(0x0f172a, { roughness: 0.4 }));
      topBar.position.y = 5.2;
      const subBar = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.32, 0.34), toriiMat);
      subBar.position.y = 4.25;
      torii.add(topBar, subBar);
      scene.add(torii);

      function buildSamurai(armorHex, kasaHex, dir) {
        const g = new THREE.Group();
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 1.55, 10), stdMat(armorHex, { metalness: 0.65, roughness: 0.32 }));
        torso.position.y = 1.35;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), stdMat(0x0f172a, { roughness: 0.3 }));
        head.position.y = 2.38;
        const kasa = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.42, 16), stdMat(kasaHex, { roughness: 0.6 }));
        kasa.position.y = 2.75;
        const katana = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.06, 0.1), stdMat(0xf8fafc, { metalness: 0.95, roughness: 0.1, emissive: 0x38bdf8, emissiveIntensity: 0.2 }));
        katana.position.set(dir * 1.15, 1.58, 0.3);
        katana.rotation.z = dir * 0.12;
        g.add(torso, head, kasa, katana);
        return g;
      }

      const hero = buildSamurai(0x0284c7, 0xf59e0b, 1);
      hero.position.set(-2.6, 0, 0.4);
      const foe = buildSamurai(0x1e293b, 0xbe123c, -1);
      foe.position.set(2.6, 0, 0.4);
      scene.add(hero, foe);

      return {
        update(t, dt, st) {
          const sl = Number(st.slash || 0);
          hero.position.x = -2.6 + (sl > 0 ? Math.sin(sl * Math.PI) * 3.8 : 0);
          foe.position.x = 2.6 + (sl > 0 ? Math.sin(sl * Math.PI) * 0.45 : 0);
          hero.position.y = Math.sin(t * 3.2) * 0.08;
          foe.position.y = Math.sin(t * 2.8 + 1) * 0.08;
        },
        trigger(ev) {
          if (ev === 'slash' || ev === 'hit') {
            vfx.burst(1.2, 1.8, 0.4, 0xfbbf24, 24);
            vfx.ring(1.2, 1.8, 0.4, 0x38bdf8, 3.0);
          }
        },
      };
    },

    archery(scene, camera, vfx) {
      scene.background = new THREE.Color(0x0f2b48);
      scene.fog = new THREE.FogExp2(0x123254, 0.025);
      camera.position.set(0, 2.8, 10.2);
      camera.lookAt(0, 1.8, -6);
      addStandardLights(scene, { sky: 0xe0f2fe, ground: 0x064e3b, keyCol: 0xfef08a, keyInt: 1.8, rimCol: 0x38bdf8, rimInt: 1.4 });

      const turf = new THREE.Mesh(new THREE.PlaneGeometry(40, 42), stdMat(0xffffff, { map: gridTex('arch_turf', '#065f46', '#047857', '#34d399', 8, 8), roughness: 0.78, metalness: 0.08 }));
      turf.rotation.x = -Math.PI / 2;
      turf.receiveShadow = true;
      scene.add(turf);

      // 3D Concentric Target
      const target = new THREE.Group();
      target.position.set(0, 2.1, -6.5);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.6, 0.28), stdMat(0x78350f, { roughness: 0.75 }));
      stand.position.set(0, -1.0, -0.45);
      stand.rotation.x = 0.22;
      target.add(stand);
      const colors = [0xf8fafc, 0x0f172a, 0x0284c7, 0xe11d48, 0xfbbf24];
      const radii = [2.1, 1.68, 1.26, 0.84, 0.42];
      radii.forEach((r, idx) => {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.14 + idx * 0.02, 32), stdMat(colors[idx], { roughness: idx === 4 ? 0.2 : 0.45, metalness: idx === 4 ? 0.85 : 0.15 }));
        disc.rotation.x = Math.PI / 2;
        disc.position.z = idx * 0.03;
        target.add(disc);
      });
      scene.add(target);

      const arrow = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.6, 8), stdMat(0xd97706, { roughness: 0.5 }));
      shaft.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.35, 8), stdMat(0xe2e8f0, { metalness: 0.9, roughness: 0.15 }));
      tip.rotation.x = -Math.PI / 2; tip.position.z = -1.45;
      const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.42), stdMat(0xe11d48, { roughness: 0.4 }));
      fletch.position.z = 1.1;
      arrow.add(shaft, tip, fletch);
      arrow.position.set(0, 1.8, 5.2);
      scene.add(arrow);

      let flyT = 1;
      return {
        update(t, dt) {
          target.position.x = Math.sin(t * 0.9) * 1.1;
          if (flyT < 1) {
            flyT = Math.min(1, flyT + dt * 2.4);
            arrow.position.set(target.position.x * flyT, 1.8 + Math.sin(flyT * Math.PI) * 1.2 + 0.3 * flyT, 5.2 - flyT * 10.7);
          }
        },
        trigger(ev) {
          if (ev === 'hit' || ev === 'shoot') {
            flyT = 0;
            vfx.burst(target.position.x, 2.1, -6.1, 0xfbbf24, 20);
            vfx.ring(target.position.x, 2.1, -6.1, 0xfbbf24, 2.6);
          }
        },
      };
    },

    deep_fishing(scene, camera, vfx) {
      scene.background = new THREE.Color(0x04243b);
      scene.fog = new THREE.FogExp2(0x04243b, 0.055);
      camera.position.set(0, 2.2, 9.8);
      camera.lookAt(0, 0.8, 0);
      addStandardLights(scene, { sky: 0x38bdf8, ground: 0x021220, keyCol: 0x7dd3fc, keyInt: 1.7, rimCol: 0x34d399, rimInt: 1.8 });

      const sand = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), stdMat(0x0c4a6e, { roughness: 0.9, metalness: 0.05 }));
      sand.rotation.x = -Math.PI / 2; sand.position.y = -2.2;
      scene.add(sand);

      // Sunlit caustic shafts
      const rayMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      for (let i = -2; i <= 2; i++) {
        const ray = new THREE.Mesh(new THREE.ConeGeometry(1.8, 12, 12, 1, true), rayMat);
        ray.position.set(i * 2.8, 4.0, -3.5);
        ray.rotation.z = 0.22;
        scene.add(ray);
      }

      // Swimming sculpted 3D fishes
      const fishes = [];
      const fishCols = [0xf59e0b, 0x38bdf8, 0xf43f5e, 0x34d399];
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12), stdMat(fishCols[i], { metalness: 0.35, roughness: 0.28, emissive: fishCols[i], emissiveIntensity: 0.22 }));
        body.scale.set(1.55, 0.78, 0.55);
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.75, 4), stdMat(fishCols[i], { roughness: 0.35 }));
        tail.rotation.z = Math.PI / 2; tail.position.x = -0.95;
        f.add(body, tail);
        scene.add(f);
        fishes.push({ g: f, tail, r: 2.2 + i * 0.95, y: -0.4 + i * 0.85, sp: 0.55 + i * 0.14 });
      }

      // Fishing hook line
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 6.8, 6), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
      line.position.set(0, 3.0, 0.5);
      const lure = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), stdMat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 1.0, metalness: 0.85, roughness: 0.18 }));
      lure.position.set(0, -0.4, 0.5);
      scene.add(line, lure);

      return {
        update(t) {
          lure.position.y = -0.3 + Math.sin(t * 2.2) * 0.35;
          fishes.forEach((it, i) => {
            const a = t * it.sp + i * 1.7;
            it.g.position.set(Math.cos(a) * it.r, it.y + Math.sin(t * 2 + i) * 0.25, Math.sin(a) * it.r * 0.55);
            it.g.rotation.y = -a + Math.PI / 2;
            it.tail.rotation.y = Math.sin(t * 8 + i) * 0.35;
          });
        },
        trigger() {
          vfx.burst(0, 0.2, 0.5, 0x38bdf8, 22);
          vfx.ring(0, 0.2, 0.5, 0xfbbf24, 2.8);
        },
      };
    },

    bubble_pop(scene, camera, vfx) {
      scene.background = new THREE.Color(0x061322);
      camera.position.set(0, 1.8, 10.2);
      camera.lookAt(0, 1.2, 0);
      addStandardLights(scene, { sky: 0xbae6fd, ground: 0x0f172a, keyCol: 0xffffff, keyInt: 1.6, rimCol: 0x34d399, rimInt: 2.2 });

      const orbs = [];
      const cols = [0x38bdf8, 0xfbbf24, 0x34d399, 0xf43f5e, 0x0ea5e9];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 6; c++) {
          const m = new THREE.Mesh(
            new THREE.SphereGeometry(0.68, 20, 20),
            stdMat(cols[(r + c) % cols.length], { metalness: 0.55, roughness: 0.12, emissive: cols[(r + c) % cols.length], emissiveIntensity: 0.28 })
          );
          m.position.set((c - 2.5) * 1.55 + (r % 2) * 0.55, 3.2 - r * 1.25, -r * 0.6);
          scene.add(m);
          orbs.push({ m, baseY: m.position.y, ph: r * 1.3 + c * 0.7 });
        }
      }
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 1.45, 16), stdMat(0xe2e8f0, { metalness: 0.85, roughness: 0.2 }));
      cannon.position.set(0, -1.6, 2.2);
      cannon.rotation.x = -0.35;
      scene.add(cannon);

      return {
        update(t) {
          orbs.forEach(o => { o.m.position.y = o.baseY + Math.sin(t * 2.2 + o.ph) * 0.14; });
          cannon.rotation.z = Math.sin(t * 1.4) * 0.25;
        },
        trigger() {
          vfx.burst(0, 1.8, 0.4, 0x38bdf8, 22);
          vfx.ring(0, 1.8, 0.4, 0xfbbf24, 3.0);
        },
      };
    },

    brick_breaker(scene, camera, vfx) {
      scene.background = new THREE.Color(0x061121);
      camera.position.set(0, 5.4, 10.6);
      camera.lookAt(0, 0.5, -1);
      addStandardLights(scene, { sky: 0x7dd3fc, ground: 0x020617, keyCol: 0xfef3c7, keyInt: 1.5, rimCol: 0x38bdf8, rimInt: 2.2 });

      const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 22), stdMat(0xffffff, { map: gridTex('bb_floor', '#071426', '#0ea5e9', '#fbbf24', 6, 8), roughness: 0.28, metalness: 0.65 }));
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);

      const cols = [0xf43f5e, 0xf59e0b, 0x34d399, 0x38bdf8];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 6; c++) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.58, 0.72), stdMat(cols[r], { metalness: 0.5, roughness: 0.22, emissive: cols[r], emissiveIntensity: 0.3 }));
          b.position.set((c - 2.5) * 1.78, 1.2 + (3 - r) * 0.72, -3.5);
          scene.add(b);
        }
      }
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.36, 0.72), stdMat(0x38bdf8, { metalness: 0.8, roughness: 0.18, emissive: 0x0284c7, emissiveIntensity: 0.45 }));
      paddle.position.set(0, 0.35, 3.6);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 18), stdMat(0xfde047, { emissive: 0xf59e0b, emissiveIntensity: 1.2, metalness: 0.7, roughness: 0.15 }));
      const bLight = new THREE.PointLight(0xfbbf24, 2.0, 9);
      ball.add(bLight);
      scene.add(paddle, ball);

      return {
        update(t) {
          paddle.position.x = Math.sin(t * 1.8) * 3.0;
          ball.position.set(Math.sin(t * 2.4) * 3.6, 0.75 + Math.abs(Math.sin(t * 3.2)) * 1.8, Math.cos(t * 1.9) * 2.6);
        },
        trigger() {
          vfx.burst(0, 2.0, -2.5, 0xfbbf24, 22);
          vfx.ring(0, 2.0, -2.5, 0x38bdf8, 3.0);
        },
      };
    },

    dino_runner(scene, camera, vfx) {
      scene.background = new THREE.Color(0x0b172e);
      scene.fog = new THREE.FogExp2(0x0f2540, 0.025);
      camera.position.set(-1.5, 3.2, 9.8);
      camera.lookAt(1.5, 1.2, -3);
      addStandardLights(scene, { sky: 0x6ee7b7, ground: 0x020617, keyCol: 0xfef3c7, keyInt: 1.6, rimCol: 0x10b981, rimInt: 2.2 });

      const gTex = gridTex('dino_floor', '#071b2e', '#10b981', '#fde047', 10, 12);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(52, 60), stdMat(0xffffff, { map: gTex, roughness: 0.4, metalness: 0.52 }));
      ground.rotation.x = -Math.PI / 2;
      scene.add(ground);

      // Sculpted 3D Cyber T-Rex
      const dino = new THREE.Group();
      dino.position.set(-2.5, 0, 0.4);
      const dMat = stdMat(0x10b981, { metalness: 0.58, roughness: 0.28, emissive: 0x064e3b, emissiveIntensity: 0.35 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.0), dMat);
      body.position.y = 1.45;
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 0.92), dMat);
      head.position.set(0.95, 2.35, 0);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.98), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
      visor.position.set(1.25, 2.48, 0);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.4, 6), dMat);
      tail.rotation.z = Math.PI / 2 + 0.25; tail.position.set(-1.35, 1.35, 0);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.95, 0.36), stdMat(0x047857, { metalness: 0.6 }));
      legL.position.set(-0.2, 0.48, 0.32);
      const legR = legL.clone(); legR.position.z = -0.32;
      dino.add(body, head, visor, tail, legL, legR);
      scene.add(dino);

      const obstacles = [];
      for (let i = 0; i < 3; i++) {
        const ob = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.5, 1.4), stdMat(0xf43f5e, { emissive: 0xe11d48, emissiveIntensity: 0.55, metalness: 0.5, roughness: 0.25 }));
        ob.position.set(6 + i * 7, 0.75, 0.4);
        scene.add(ob);
        obstacles.push(ob);
      }

      return {
        update(t, dt, st) {
          gTex.offset.x += dt * 1.4;
          const jump = Number(st.jump || 0);
          dino.position.y = jump > 0 ? Math.sin(jump * Math.PI) * 2.8 : Math.abs(Math.sin(t * 7)) * 0.18;
          legL.rotation.z = Math.sin(t * 11) * 0.45;
          legR.rotation.z = -Math.sin(t * 11) * 0.45;
          obstacles.forEach(ob => {
            ob.position.x -= dt * 7.5;
            if (ob.position.x < -10) ob.position.x += 21;
          });
        },
        trigger() {
          vfx.burst(-1.8, 1.8, 0.4, 0x34d399, 20);
          vfx.ring(-2.2, 1.2, 0.4, 0xfde047, 2.5);
        },
      };
    },
  };

  let _activeDispose = null;
  function mount(canvasEl, sceneId, getStateFn) {
    if (!isAvailable() || !canvasEl || !SCENES[sceneId]) return null;
    if (typeof _activeDispose === 'function') { try { _activeDispose(); } catch {} _activeDispose = null; }
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const logW = 800, logH = 350;
    const camera = new THREE.PerspectiveCamera(50, logW / logH, 0.1, 120);
    renderer.setSize(logW, logH, false);

    const vfx = makeVfx(scene);
    const ctrl = SCENES[sceneId](scene, camera, vfx);
    canvasEl.dataset.webgl3d = sceneId;
    window.TamnWebGL3D._activeCount = (window.TamnWebGL3D._activeCount || 0) + 1;

    let disposed = false;
    let lastNow = performance.now();
    let rafId = 0;

    function dispose() {
      if (disposed) return;
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.TamnWebGL3D._activeCount = Math.max(0, (window.TamnWebGL3D._activeCount || 1) - 1);
      scene.traverse(obj => {
        if (obj.geometry && typeof obj.geometry.dispose === 'function') obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach(m => { if (m && typeof m.dispose === 'function') m.dispose(); });
        }
      });
      try { renderer.dispose(); } catch {}
    }

    function frame(now) {
      if (disposed) return;
      if (!document.body.contains(canvasEl)) {
        dispose();
        return;
      }
      const dt = Math.min(0.05, Math.max(0.008, (now - lastNow) * 0.001));
      lastNow = now;
      const t = isReducedMotion() ? 0 : now * 0.001;
      const st = typeof getStateFn === 'function' ? (getStateFn() || {}) : {};
      if (ctrl && typeof ctrl.update === 'function') ctrl.update(t, dt, st);
      vfx.update(dt);
      renderer.render(scene, camera);
      if (!isReducedMotion()) {
        rafId = requestAnimationFrame(frame);
        if (typeof state !== 'undefined' && Array.isArray(state.rafs)) state.rafs.push(rafId);
      }
    }

    // Initial synchronous draw so frame 1 is immediately sharp
    const initSt = typeof getStateFn === 'function' ? (getStateFn() || {}) : {};
    if (ctrl && typeof ctrl.update === 'function') ctrl.update(0.35, 0.016, initSt);
    renderer.render(scene, camera);
    if (!isReducedMotion()) {
      rafId = requestAnimationFrame(frame);
      if (typeof state !== 'undefined' && Array.isArray(state.rafs)) state.rafs.push(rafId);
    }

    _activeDispose = dispose;
    return {
      trigger(ev) {
        if (disposed) return;
        if (ctrl && typeof ctrl.trigger === 'function') ctrl.trigger(ev);
        if (isReducedMotion()) renderer.render(scene, camera);
      },
      dispose,
    };
  }

  window.TamnWebGL3D = { isAvailable, mount, _activeCount: 0 };
})();
