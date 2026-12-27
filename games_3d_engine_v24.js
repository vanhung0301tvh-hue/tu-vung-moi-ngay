/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v24.0 — 3D PERSPECTIVE & LIGHTING ARCADE ENGINE
 * - Zero external dependencies, HiDPI 60FPS, respects prefers-reduced-motion.
 * - Upgrades all 10 Action/Canvas arcade games with true perspective projection,
 *   3D extruded geometry, volumetric lighting, Fresnel spheres, cast shadows,
 *   3D shockwave rings, embers/sparks, and mobile touch controls.
 * - Zero forbidden purple tones, Astryx Dark/Light semantic UI controls.
 * ========================================================================== */

(function () {
  function isReducedMotion() {
    try {
      return document.body.classList.contains('reduce-motion') ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  function setupCanvas(cv, logW, logH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(logW * dpr);
    cv.height = Math.round(logH * dpr);
    cv.style.aspectRatio = `${logW} / ${logH}`;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function proj(x, y, z, cx, cy, fov) {
    const f = fov || 320;
    const denom = Math.max(12, f + z);
    const scale = f / denom;
    return { sx: cx + x * scale, sy: cy + y * scale, scale };
  }

  function drawPerspectiveGrid(ctx, W, H, horizonY, scrollZ, opts) {
    const o = opts || {};
    const topCol = o.topCol || '#071527';
    const botCol = o.botCol || '#0d2847';
    const lineCol = o.lineCol || 'rgba(56,189,248,0.28)';
    const glowCol = o.glowCol || 'rgba(14,165,233,0.45)';
    const cols = o.cols || 14;
    const rows = o.rows || 12;

    const fg = ctx.createLinearGradient(0, horizonY, 0, H);
    fg.addColorStop(0, topCol);
    fg.addColorStop(0.55, botCol);
    fg.addColorStop(1, '#020612');
    ctx.fillStyle = fg;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    // Specular floor reflection pool directly below horizon (Blender glossy ground bounce)
    const cx = W * 0.5;
    const pool = ctx.createRadialGradient(cx, horizonY + 14, 12, cx, horizonY + 26, W * 0.44);
    pool.addColorStop(0, glowCol);
    pool.addColorStop(0.45, 'rgba(255,255,255,0.06)');
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    // Volumetric horizon mist band (layered atmospheric separation)
    const hg = ctx.createLinearGradient(0, horizonY - 22, 0, horizonY + 34);
    hg.addColorStop(0, 'rgba(56,189,248,0)');
    hg.addColorStop(0.42, glowCol);
    hg.addColorStop(0.62, 'rgba(255,255,255,0.16)');
    hg.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, horizonY - 22, W, 56);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, W, H - horizonY);
    ctx.clip();

    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1.25;
    for (let i = -cols; i <= cols; i++) {
      const bx = cx + i * (W / (cols * 0.86));
      ctx.globalAlpha = Math.max(0.22, 1 - Math.abs(i) / (cols + 3));
      ctx.beginPath();
      ctx.moveTo(cx + i * 5.5, horizonY);
      ctx.lineTo(bx, H);
      ctx.stroke();
    }
    const zOff = ((scrollZ % 1) + 1) % 1;
    for (let r = 0; r < rows; r++) {
      const p = (r + zOff) / rows;
      const y = horizonY + Math.pow(p, 2.22) * (H - horizonY);
      ctx.globalAlpha = Math.min(1, 0.12 + p * 0.88);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    // Foreground ground AO vignette anchoring bottom edge
    ctx.globalAlpha = 1;
    const ao = ctx.createLinearGradient(0, H - 36, 0, H);
    ao.addColorStop(0, 'rgba(2,6,18,0)');
    ao.addColorStop(1, 'rgba(2,6,18,0.52)');
    ctx.fillStyle = ao;
    ctx.fillRect(0, H - 36, W, 36);
    ctx.restore();
  }

  function draw3DBox(ctx, x, y, w, h, d, topCol, frontCol, sideCol, rimCol) {
    // Soft elliptical Contact AO shadow (grounds mesh cleanly on floor)
    ctx.save();
    const shCx = x + w * 0.5 + d * 0.34;
    const shCy = y + h + 1;
    const shRx = Math.max(10, w * 0.62 + d * 0.45);
    const shRy = Math.max(4, Math.min(10, d * 0.48 + 3));
    const shG = ctx.createRadialGradient(shCx, shCy, 2, shCx, shCy, shRx);
    shG.addColorStop(0, 'rgba(2,6,23,0.56)');
    shG.addColorStop(0.65, 'rgba(2,6,23,0.22)');
    shG.addColorStop(1, 'rgba(2,6,23,0)');
    ctx.fillStyle = shG;
    ctx.beginPath();
    ctx.ellipse(shCx, shCy, shRx, shRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const dx = d;
    const dy = d * 0.62;

    // Top extruded face (Key Light LGT_Key_Main from top-left)
    const tg = ctx.createLinearGradient(x, y - dy, x + w + dx, y);
    tg.addColorStop(0, topCol);
    tg.addColorStop(1, frontCol);
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y - dy);
    ctx.lineTo(x + w + dx, y - dy);
    ctx.lineTo(x + w, y);
    ctx.closePath();
    ctx.fill();

    // Side extruded face (Cool Fill bounce LGT_Fill_Soft)
    const sg = ctx.createLinearGradient(x + w, y - dy, x + w + dx, y + h);
    sg.addColorStop(0, sideCol);
    sg.addColorStop(0.58, frontCol);
    sg.addColorStop(1, sideCol);
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + w + dx, y - dy);
    ctx.lineTo(x + w + dx, y + h - dy);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();

    // Front lit face (3-point vertical shading)
    const fg = ctx.createLinearGradient(x, y, x + w * 0.35, y + h);
    fg.addColorStop(0, topCol);
    fg.addColorStop(0.24, frontCol);
    fg.addColorStop(1, sideCol);
    ctx.fillStyle = fg;
    ctx.fillRect(x, y, w, h);

    // Tier-2 hard-surface panel break (prevents boxy silhouette on larger meshes)
    if (w >= 20 && h >= 16) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
      ctx.strokeStyle = 'rgba(2,6,23,0.28)';
      ctx.beginPath();
      ctx.moveTo(x + 4, y + h * 0.52);
      ctx.lineTo(x + w - 4, y + h * 0.52);
      ctx.stroke();
      ctx.restore();
    }

    // Bevel catchlight & Rim Back edge (LGT_Rim_Back)
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.fillRect(x + 1, y + 1, Math.max(2, w - 2), Math.max(1.5, Math.min(3, h * 0.14)));
    ctx.strokeStyle = rimCol || 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w + dx, y - dy);
    ctx.stroke();
  }

  function draw3DSphere(ctx, x, y, r, hiCol, midCol, darkCol, rimCol) {
    // Soft additive outer bloom for luminous separation against dark arenas
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bloom = ctx.createRadialGradient(x, y, r * 0.55, x, y, r * 1.65);
    bloom.addColorStop(0, midCol);
    bloom.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Base radial PBR shading
    const g = ctx.createRadialGradient(x - r * 0.34, y - r * 0.36, r * 0.06, x, y, r);
    g.addColorStop(0, hiCol);
    g.addColorStop(0.46, midCol);
    g.addColorStop(0.88, darkCol);
    g.addColorStop(1, darkCol);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Fresnel backlight rim crescent (lower-right bounce separating silhouette)
    ctx.save();
    ctx.strokeStyle = rimCol || 'rgba(255,255,255,0.52)';
    ctx.lineWidth = Math.max(1.2, r * 0.09);
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, r - 1), -0.35, 1.85);
    ctx.stroke();
    ctx.restore();

    // Dual anisotropic specular catchlights
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.32, y - r * 0.34, r * 0.24, r * 0.11, -0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.beginPath();
    ctx.arc(x - r * 0.1, y - r * 0.54, Math.max(1, r * 0.065), 0, Math.PI * 2);
    ctx.fill();
  }

  function drawVolumetricBeam(ctx, x1, y1, x2, y2, width, coreCol, glowCol, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.lineCap = 'round';
    ctx.strokeStyle = glowCol;
    ctx.lineWidth = width * 3.1;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = glowCol;
    ctx.lineWidth = width * 1.6;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = coreCol;
    ctx.lineWidth = Math.max(1.5, width * 0.62);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
  }

  function applyBlenderLookdevPass(ctx, W, H, opts) {
    const o = opts || {};
    const keyX = o.keyX == null ? W * 0.24 : o.keyX;
    const shaftCol = o.shaftCol || 'rgba(125,211,252,0.09)';
    const sway = isReducedMotion() ? 0 : Math.sin((o.t || 0) * 0.45) * 18;

    // 1. Two subtle angled volumetric light shafts (additive atmospheric depth)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) {
      const sx = keyX + i * W * 0.34 + sway * (i === 0 ? 1 : -0.7);
      const sw = i === 0 ? 120 : 88;
      const g = ctx.createLinearGradient(sx, 0, sx + 90, H * 0.85);
      g.addColorStop(0, shaftCol);
      g.addColorStop(0.55, shaftCol.replace(/[\d.]+\)$/, '0.035)'));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx - sw * 0.35, 0);
      ctx.lineTo(sx + sw * 0.35, 0);
      ctx.lineTo(sx + sw * 1.25, H);
      ctx.lineTo(sx - sw * 0.15, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2. AgX-inspired filmic vignette (focuses attention onto center silhouette)
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.36, W * 0.5, H * 0.5, W * 0.66);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,6,18,0.44)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 3. Minimal 8px viewport framing ticks
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    const m = 8, l = 9;
    ctx.beginPath();
    ctx.moveTo(m, m + l); ctx.lineTo(m, m); ctx.lineTo(m + l, m);
    ctx.moveTo(W - m - l, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + l);
    ctx.moveTo(m, H - m - l); ctx.lineTo(m, H - m); ctx.lineTo(m + l, H - m);
    ctx.moveTo(W - m - l, H - m); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m, H - m - l);
    ctx.stroke();
    ctx.restore();
  }

  function drawDiegeticTag(ctx, x, y, text, accent) {
    ctx.save();
    ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const tw = ctx.measureText(text).width;
    const pw = tw + 16, ph = 22;
    ctx.fillStyle = 'rgba(6,16,32,0.84)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x - pw / 2, y - ph / 2, pw, ph, 11) : ctx.rect(x - pw / 2, y - ph / 2, pw, ph);
    ctx.fill();
    ctx.strokeStyle = accent || '#38bdf8';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function createParticles() {
    const sparks = [];
    const rings = [];
    const texts = [];
    return {
      burst(x, y, col, n, spd) {
        const cnt = isReducedMotion() ? Math.min(4, n || 10) : (n || 16);
        for (let i = 0; i < cnt; i++) {
          const ang = (Math.PI * 2 * i) / cnt + (Math.random() - 0.5) * 0.5;
          const v = (spd || 4.5) * (0.45 + Math.random() * 0.85);
          sparks.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 1.2, sz: 2.2 + Math.random() * 3.4, life: 1, col });
        }
      },
      ring(x, y, col, maxR) {
        rings.push({ x, y, r: 8, maxR: maxR || 64, life: 1, col });
      },
      popText(x, y, txt, col) {
        texts.push({ x, y, vy: -1.15, txt, col: col || '#fde047', life: 1 });
      },
      updateAndDraw(ctx) {
        // Dual-ring 3D perspective shockwaves
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = rings.length - 1; i >= 0; i--) {
          const rg = rings[i];
          rg.r += (rg.maxR - rg.r) * 0.16;
          rg.life -= 0.045;
          if (rg.life <= 0) { rings.splice(i, 1); continue; }
          ctx.globalAlpha = rg.life * 0.88;
          ctx.strokeStyle = rg.col;
          ctx.lineWidth = 3 * rg.life;
          ctx.beginPath();
          ctx.ellipse(rg.x, rg.y, rg.r, rg.r * 0.36, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = rg.life * 0.42;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(rg.x, rg.y, rg.r * 0.68, rg.r * 0.24, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Additive velocity-aligned ember streaks
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vy += 0.16;
          sp.life -= 0.032;
          if (sp.life <= 0) { sparks.splice(i, 1); continue; }
          ctx.globalAlpha = sp.life;
          ctx.strokeStyle = sp.col;
          ctx.lineCap = 'round';
          ctx.lineWidth = Math.max(1.4, sp.sz * 0.65);
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(sp.x - sp.vx * 2.1, sp.y - sp.vy * 2.1);
          ctx.stroke();
        }
        ctx.restore();

        for (let i = texts.length - 1; i >= 0; i--) {
          const tx = texts[i];
          tx.y += tx.vy;
          tx.life -= 0.025;
          if (tx.life <= 0) { texts.splice(i, 1); continue; }
          ctx.save();
          ctx.globalAlpha = tx.life;
          ctx.font = '900 16px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.strokeStyle = 'rgba(2,6,23,0.9)';
          ctx.lineWidth = 4;
          ctx.strokeText(tx.txt, tx.x, tx.y);
          ctx.fillStyle = tx.col;
          ctx.fillText(tx.txt, tx.x, tx.y);
          ctx.restore();
        }
      }
    };
  }

  window.Game3DEngineV24 = {
    isReducedMotion,
    setupCanvas,
    proj,
    drawPerspectiveGrid,
    draw3DBox,
    draw3DSphere,
    drawVolumetricBeam,
    applyBlenderLookdevPass,
    drawDiegeticTag,
    createParticles
  };

  const esc = (s) => typeof window.escapeHtml === 'function' ? window.escapeHtml(s) : String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const jsa = (s) => typeof window.jsStrAttr === 'function' ? window.jsStrAttr(s) : JSON.stringify(String(s || '')).replace(/"/g, '&quot;');

  // =========================================================================
  // 1. HOLLOW KNIGHT: SILKSONG 3D — PHARLOOM CITADEL BOSS ARENA
  // =========================================================================
  function renderSilksong3D(v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'silksong', gameName: 'Hollow Knight: Silksong 3D', icon: '🕷️', rewardCoins: 15 });
    const fx = createParticles();
    const ss = {
      score: 0, combo: 0, masks: 5, silk: 0, dash: 0, shake: 0, bossHp: 100,
      embers: Array.from({ length: 34 }, () => ({ x: Math.random() * 800, y: Math.random() * 240, r: 1 + Math.random() * 2.4, vy: 0.35 + Math.random() * 0.9, ph: Math.random() * 6.28 }))
    };
    v.innerHTML = `
      <div class="space-y-3 max-w-4xl mx-auto min-w-0">
        ${arcadeTopBarHtml('🕷️', 'Hollow Knight: Silksong 3D', `<span id="ss-m">🤍🤍🤍🤍🤍</span><span id="ss-c" class="text-amber-500">🔥 x0</span><span id="ss-p" class="text-rose-500">0 PTS</span>`)}
        <div class="tamn-3d-stage">
          <div class="absolute top-2.5 left-3 right-3 flex justify-between items-center text-[11px] text-white font-extrabold z-10 pointer-events-none">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="px-2 py-0.5 rounded-full bg-rose-700/90 border border-rose-300/40 shrink-0">PHARLOOM 3D</span>
              <span id="ss-boss-lbl" class="font-mono text-rose-100 truncate">BOSS: 100%</span>
            </div>
            <button id="ss-storm" disabled class="pointer-events-auto px-2.5 py-1 rounded-xl font-black cursor-pointer disabled:opacity-80 border border-rose-300/50 shadow" style="background:linear-gradient(135deg,#be123c,#d97706);color:#fff;">🕸️ Tơ 0%</button>
          </div>
          <canvas id="ss-cv" class="tamn-3d-canvas"></canvas>
        </div>
        <div id="ss-box" class="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-4 sm:p-5 text-center space-y-3 shadow-sm"></div>
      </div>`;

    const cv = document.getElementById('ss-cv'), W = 800, H = 260;
    const _glStage = (window.TamnWebGL3D && typeof window.TamnWebGL3D.mount === 'function') ? window.TamnWebGL3D.mount(cv, 'silksong', () => ({ dash: ss.dash, bossHp: ss.bossHp })) : null;
    if (_glStage && typeof fx !== 'undefined' && fx && typeof fx.burst === 'function') {
      const _origBurst = fx.burst;
      fx.burst = (...a) => { _origBurst(...a); _glStage.trigger('hit'); };
    }
    const ctx = _glStage ? null : setupCanvas(cv, W, H);
    function loop(now) {
      if (!document.body.contains(cv) || sess.finished) return;
      state.rafs.push(requestAnimationFrame(loop));
      const t = isReducedMotion() ? 0 : now * 0.001;
      if (ss.dash > 0) ss.dash = Math.max(0, ss.dash - 0.042);
      if (ss.shake > 0) ss.shake = Math.max(0, ss.shake - 0.75);

      ctx.save();
      if (ss.shake > 0) ctx.translate((Math.random() - 0.5) * ss.shake, (Math.random() - 0.5) * ss.shake);

      // Citadel deep crimson-slate sky
      const bg = ctx.createLinearGradient(0, 0, 0, 178);
      bg.addColorStop(0, '#070b14'); bg.addColorStop(0.55, '#1d1020'); bg.addColorStop(1, '#4c0519');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, 178);

      // Volumetric stained-glass shafts
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const sx = 140 + i * 175;
        const sg = ctx.createLinearGradient(sx, 0, sx - 60, 185);
        sg.addColorStop(0, 'rgba(253,224,71,0.16)');
        sg.addColorStop(0.6, 'rgba(244,63,94,0.08)');
        sg.addColorStop(1, 'rgba(244,63,94,0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.moveTo(sx - 24, 0); ctx.lineTo(sx + 24, 0); ctx.lineTo(sx + 68, 188); ctx.lineTo(sx - 88, 188); ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      // Receding 3D cathedral columns
      for (let side of [-1, 1]) {
        for (let z = 40; z <= 320; z += 70) {
          const p = proj(side * 255, 0, z, W / 2, 172, 260);
          const cw = 36 * p.scale, ch = 175 * p.scale;
          draw3DBox(ctx, p.sx - cw / 2, p.sy - ch, cw, ch, 12 * p.scale, '#334155', '#18181b', '#09090b', 'rgba(251,113,133,0.22)');
        }
      }

      // 3D perspective obsidian floor
      drawPerspectiveGrid(ctx, W, H, 178, t * 0.2, { topCol: '#1f0b18', botCol: '#090c14', lineCol: 'rgba(244,63,94,0.25)', glowCol: 'rgba(251,113,133,0.42)' });

      // Hanging silk strands
      ctx.strokeStyle = 'rgba(255,228,230,0.22)'; ctx.lineWidth = 1;
      for (let i = 0; i < 10; i++) {
        const px = 48 + i * 78;
        ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px + Math.sin(t + i) * 5, 165); ctx.stroke();
      }

      // Embers
      ss.embers.forEach(m => {
        m.y -= m.vy; if (m.y < 0) { m.y = 220; m.x = Math.random() * W; }
        ctx.fillStyle = m.r > 2.4 ? 'rgba(253,224,71,0.8)' : 'rgba(253,164,175,0.7)';
        ctx.beginPath(); ctx.arc(m.x + Math.sin(t * 2 + m.ph) * 6, m.y, m.r, 0, 6.28); ctx.fill();
      });

      // Boss Weaver with 3D tilted rune halos
      const bx = 610, by = 138 + Math.sin(t * 2.5) * 6;
      // Floor reflection
      ctx.fillStyle = 'rgba(244,63,94,0.18)'; ctx.beginPath(); ctx.ellipse(bx, 198, 42, 10, 0, 0, 6.28); ctx.fill();
      ctx.save(); ctx.translate(bx, by);
      ctx.strokeStyle = 'rgba(251,113,133,0.78)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 56, 18, Math.sin(t) * 0.25, 0, 6.28); ctx.stroke();
      ctx.strokeStyle = 'rgba(253,224,71,0.62)';
      ctx.beginPath(); ctx.ellipse(0, 0, 42, 34, -t * 0.8, 0, 4.7); ctx.stroke();
      draw3DSphere(ctx, 0, 6, 26, '#475569', '#0f172a', '#020617', 'rgba(251,113,133,0.5)');
      draw3DSphere(ctx, 0, -22, 16, '#ffffff', '#e2e8f0', '#94a3b8', 'rgba(255,255,255,0.6)');
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath(); ctx.arc(-5, -22, 3.2, 0, 6.28); ctx.arc(5, -22, 3.2, 0, 6.28); ctx.fill();
      ctx.restore();
      // Boss diegetic HP bar
      ctx.fillStyle = 'rgba(2,6,23,0.72)'; ctx.fillRect(552, 62, 116, 8);
      ctx.fillStyle = '#fb7185'; ctx.fillRect(554, 64, 1.12 * ss.bossHp, 4);

      // Hornet hero + dash trail + cloak + mirror reflection
      const hx = 170 + (ss.dash > 0 ? Math.sin(ss.dash * Math.PI) * 390 : 0);
      const hy = 196 + Math.sin(t * 4.5) * 2;
      ctx.fillStyle = 'rgba(225,29,72,0.22)'; ctx.beginPath(); ctx.ellipse(hx, 200, 32, 7, 0, 0, 6.28); ctx.fill();
      if (ss.dash > 0) {
        drawVolumetricBeam(ctx, 150, hy - 34, hx + 48, hy - 36, 7, '#fef08a', 'rgba(244,63,94,0.65)', ss.dash);
      }
      // Flowing cloak polygon
      const cloakG = ctx.createLinearGradient(hx - 28, hy - 48, hx + 22, hy);
      cloakG.addColorStop(0, '#fb7185'); cloakG.addColorStop(0.45, '#e11d48'); cloakG.addColorStop(1, '#881337');
      ctx.fillStyle = cloakG;
      ctx.beginPath(); ctx.moveTo(hx, hy - 50); ctx.lineTo(hx - 30 - Math.sin(t * 6) * 5, hy - 2); ctx.lineTo(hx - 6, hy - 8); ctx.lineTo(hx + 22, hy - 2); ctx.closePath(); ctx.fill();
      // Porcelain horned mask
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(hx - 12, hy - 48); ctx.quadraticCurveTo(hx - 18, hy - 84, hx - 6, hy - 86); ctx.lineTo(hx, hy - 60); ctx.lineTo(hx + 6, hy - 86); ctx.quadraticCurveTo(hx + 18, hy - 84, hx + 12, hy - 48); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(hx + 4, hy - 57, 2.8, 5, 0.15, 0, 6.28); ctx.fill();
      // Needle lance
      drawVolumetricBeam(ctx, hx - 12, hy - 32, hx + 62 + ss.dash * 24, hy - 36, 2.5, '#f8fafc', 'rgba(253,224,71,0.55)', 1);

      fx.updateAndDraw(ctx);
      applyBlenderLookdevPass(ctx, W, H, { keyX: 160, shaftCol: 'rgba(251,113,133,0.10)', t });
      ctx.restore();
    }
    if (!_glStage) state.rafs.push(requestAnimationFrame(loop));

    function drawQ() {
      if (sess.finished) return;
      const w = sess.currentWord();
      const blank = (w.ex || `Practice "${w.word}" every day.`).replace(new RegExp(w.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '________');
      const box = document.getElementById('ss-box');
      if (!box) return;
      box.innerHTML = `
        <div class="text-xs font-extrabold text-rose-500">📜 ẤN KÝ (${sess.masteredSet.size + 1}/${sess.total}) • ${w.word.length} chữ cái • ${esc(w.ipa || '')}</div>
        <div class="font-bold text-sm sm:text-base text-[var(--color-text-primary)]">"${esc(blank)}"</div>
        <div class="text-xs text-[var(--color-text-secondary)]">Nghĩa: <strong class="text-teal-600 text-sm">${esc(w.meaning)}</strong> • Đầu: <code class="px-2 py-0.5 rounded bg-rose-500/15 text-rose-500 font-bold">${esc(w.word[0])}</code></div>
        <div id="ss-fx" class="min-h-11 rounded-2xl bg-[var(--content)] border border-[var(--border)] flex items-center justify-center font-mono text-lg font-black text-[var(--color-text-primary)]"></div>
        <form id="ss-f" class="flex flex-wrap justify-center gap-2 max-w-lg mx-auto">
          <input id="ss-in" autocomplete="off" autofocus placeholder="Gõ từ tiếng Anh..." class="flex-1 min-w-44 min-h-[46px] px-4 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] focus:border-rose-500 outline-none font-mono text-base sm:text-sm text-[var(--color-text-primary)] text-center font-bold" />
          <button type="button" onclick="playLtWordAudioV18(${jsa(w.word)})" class="tamn-3d-btn px-3.5 text-xs font-bold">🔊 Âm</button>
          <button type="submit" class="tamn-3d-btn px-5 text-xs font-black text-white border-transparent" style="background:linear-gradient(180deg,#e11d48,#be123c);">⚔️ Phóng Kim</button>
        </form>`;
      const inp = document.getElementById('ss-in');
      inp.oninput = () => {
        if (typeof burstSparks === 'function') burstSparks(inp, 4);
        const palette = ['#fb7185', '#fbbf24', '#38bdf8', '#34d399'];
        document.getElementById('ss-fx').innerHTML = inp.value.split('').map((c, i) => `<span style="color:${palette[i % palette.length]}">${esc(c)}</span>`).join('');
      };
      const solve = (ok, storm) => {
        let pts = 0;
        if (ok) {
          ss.combo++; ss.dash = 1; ss.shake = 12;
          pts = storm ? 60 : 35 * ss.combo; ss.score += pts;
          ss.silk = storm ? 0 : Math.min(100, ss.silk + 35);
          ss.bossHp = Math.max(0, ss.bossHp - Math.ceil(100 / Math.max(1, sess.total)));
          fx.burst(610, 145, '#fde047', 22, 6);
          fx.ring(610, 196, '#fb7185', 86);
          fx.popText(610, 100, storm ? '⚡ BÃO TƠ!' : `+${pts} PTS`, '#fde047');
          if (typeof addUserGamePts === 'function') addUserGamePts(25);
          if (ss.combo >= 2 || storm) triggerStreakFx(Math.max(2, ss.combo), storm ? '⚡ BÃO TƠ LỤA!' : `Phá ấn "${w.word}"!`);
          else notify(`⚔️ Chính xác: "${w.word}"!`);
        } else {
          ss.combo = 0; ss.masks = Math.max(1, ss.masks - 1); ss.shake = 14;
          fx.ring(170, 196, '#ef4444', 58);
          notify(`✕ Ấn ký đúng: "${w.word}" (${w.meaning})`);
        }
        playLtWordAudioV18(w.word);
        if (sess.recordResult(w, ok, pts).finished) return;
        document.getElementById('ss-m').textContent = '🤍'.repeat(ss.masks) + '🖤'.repeat(5 - ss.masks);
        document.getElementById('ss-c').textContent = `🔥 x${ss.combo}`;
        document.getElementById('ss-p').textContent = `${ss.score} PTS`;
        const bl = document.getElementById('ss-boss-lbl'); if (bl) bl.textContent = `BOSS: ${ss.bossHp}%`;
        const sb = document.getElementById('ss-storm'); if (sb) { sb.disabled = ss.silk < 100; sb.textContent = ss.silk >= 100 ? '⚡ BÃO TƠ!' : `🕸️ Tơ ${ss.silk}%`; }
        drawQ();
      };
      document.getElementById('ss-storm').onclick = () => { if (ss.silk >= 100) solve(true, true); };
      document.getElementById('ss-f').onsubmit = (e) => { e.preventDefault(); solve(inp.value.trim().toLowerCase() === w.word.toLowerCase(), false); };
    }
    drawQ();
  }

  // =========================================================================
  // 2. CUNG THỦ HỒNG TÂM 3D — SUNSET RANGE
  // =========================================================================
  function renderArchery3D(v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'archery', gameName: 'Cung Thủ Hồng Tâm 3D', icon: '🎯', rewardCoins: 15 });
    const fx = createParticles();
    const ar = { score: 0, combo: 0, arrow: null, stuck: [] };
    v.innerHTML = `
      <div class="space-y-3 max-w-4xl mx-auto min-w-0">
        ${arcadeTopBarHtml('🎯', 'Cung Thủ Hồng Tâm 3D', `<span id="ar-cb" class="text-amber-500">🔥 x0</span><span id="ar-sc" class="text-sky-500">0 PTS</span>`)}
        <div class="tamn-3d-stage"><canvas id="ar-cv" class="tamn-3d-canvas"></canvas></div>
        <div id="ar-box" class="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-4 sm:p-5 space-y-3 text-center shadow-sm"></div>
      </div>`;
    const cv = document.getElementById('ar-cv'), W = 800, H = 250;
    const _glStage = (window.TamnWebGL3D && typeof window.TamnWebGL3D.mount === 'function') ? window.TamnWebGL3D.mount(cv, 'archery', () => ({})) : null;
    if (_glStage && typeof fx !== 'undefined' && fx && typeof fx.burst === 'function') {
      const _origBurst = fx.burst;
      fx.burst = (...a) => { _origBurst(...a); _glStage.trigger('shoot'); };
    }
    const ctx = _glStage ? null : setupCanvas(cv, W, H);
    function loop(now) {
      if (!document.body.contains(cv) || sess.finished) return;
      state.rafs.push(requestAnimationFrame(loop));
      const t = isReducedMotion() ? 0 : now * 0.001;
      const sky = ctx.createLinearGradient(0, 0, 0, 148);
      sky.addColorStop(0, '#0c2340'); sky.addColorStop(0.55, '#0369a1'); sky.addColorStop(1, '#f59e0b');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 148);
      // Glowing sun disc
      draw3DSphere(ctx, 400, 118, 42, '#fef9c3', '#fde047', '#f59e0b', null);
      // Parallax mountain ridges
      ctx.fillStyle = '#0f2942';
      ctx.beginPath(); ctx.moveTo(0, 148); ctx.lineTo(130, 88); ctx.lineTo(250, 132); ctx.lineTo(390, 96); ctx.lineTo(560, 134); ctx.lineTo(690, 82); ctx.lineTo(800, 148); ctx.closePath(); ctx.fill();
      drawPerspectiveGrid(ctx, W, H, 148, 0, { topCol: '#14532d', botCol: '#052e16', lineCol: 'rgba(134,239,172,0.22)', glowCol: 'rgba(251,191,36,0.4)' });

      // 3D Tripod Target at depth
      const tx = 400 + Math.sin(t * 1.1) * 14, ty = 128;
      ctx.fillStyle = 'rgba(2,6,23,0.42)'; ctx.beginPath(); ctx.ellipse(tx, 186, 46, 10, 0, 0, 6.28); ctx.fill();
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(tx - 24, 186); ctx.lineTo(tx, 118); ctx.lineTo(tx + 24, 186); ctx.stroke();
      const rings = [[44, '#f8fafc'], [34, '#0f172a'], [25, '#0284c7'], [16, '#ef4444'], [7, '#fde047']];
      rings.forEach(([r, col]) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(tx, ty, r, 0, 6.28); ctx.fill(); });
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tx, ty, 44, 0, 6.28); ctx.stroke();

      // Stuck arrows
      ar.stuck.slice(-5).forEach(sa => {
        ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(tx + sa.ox, ty + sa.oy); ctx.lineTo(tx + sa.ox + 16, ty + sa.oy - 10); ctx.stroke();
      });

      // Foreground 3D bow
      ctx.save(); ctx.translate(400, 232);
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, 28, 72, Math.PI * 1.25, Math.PI * 1.75); ctx.stroke();
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-50, -22); ctx.lineTo(0, -10); ctx.lineTo(50, -22); ctx.stroke();
      ctx.restore();

      // In-flight Z-depth arrow
      if (ar.arrow) {
        ar.arrow.t += 0.065;
        const k = Math.min(1, ar.arrow.t);
        const ax = 400 + (tx + ar.arrow.ox - 400) * k;
        const ay = 222 + (ty + ar.arrow.oy - 222) * k - Math.sin(k * Math.PI) * 58;
        drawVolumetricBeam(ctx, ax, ay + 12 * (1 - k), ax, ay, 3 * (1 - k * 0.55), '#fef9c3', 'rgba(245,158,11,0.55)', 1);
        if (k >= 1) {
          if (ar.arrow.ok) {
            ar.stuck.push({ ox: ar.arrow.ox, oy: ar.arrow.oy });
            fx.burst(tx, ty, '#fde047', 18, 5.5); fx.ring(tx, 186, '#38bdf8', 70); fx.popText(tx, ty - 52, '🎯 BULLSEYE!', '#fde047');
          } else {
            fx.burst(tx + ar.arrow.ox, ty + ar.arrow.oy, '#ef4444', 10, 4); fx.popText(tx, ty - 52, 'TRƯỢT!', '#fca5a5');
          }
          ar.arrow = null;
        }
      }
      drawDiegeticTag(ctx, 74, 24, 'RANGE 40M', '#f59e0b');
      fx.updateAndDraw(ctx);
      applyBlenderLookdevPass(ctx, W, H, { keyX: 300, shaftCol: 'rgba(253,224,71,0.10)', t });
    }
    if (!_glStage) state.rafs.push(requestAnimationFrame(loop));

    function drawQ() {
      if (sess.finished) return;
      const w = sess.currentWord();
      const opts = [w, ...getGameDistractors(w, 3)].sort(() => Math.random() - 0.5);
      const box = document.getElementById('ar-box'); if (!box) return;
      box.innerHTML = `
        <div class="text-xs font-extrabold text-sky-500">🎯 NGẮM TRÚNG HỒNG TÂM (${sess.masteredSet.size + 1}/${sess.total})</div>
        <div class="text-xl sm:text-2xl font-black text-[var(--color-text-primary)]">${esc(w.word)} <span class="text-sm font-mono text-[var(--color-text-secondary)]">${esc(w.ipa || '')}</span></div>
        <div class="grid sm:grid-cols-2 gap-2.5 text-left">
          ${opts.map((o, i) => `<button type="button" data-ok="${o.word === w.word ? '1' : '0'}" class="ar-o tamn-3d-btn px-3.5 py-2.5 text-xs font-extrabold">${i + 1}. ${esc(o.meaning)}</button>`).join('')}
        </div>`;
      box.querySelectorAll('.ar-o').forEach(b => b.onclick = () => {
        playLtWordAudioV18(w.word);
        const ok = b.dataset.ok === '1';
        ar.arrow = { t: 0, ok, ox: ok ? (Math.random() - 0.5) * 10 : (Math.random() > 0.5 ? 64 : -64), oy: ok ? (Math.random() - 0.5) * 10 : -14 };
        let pts = 0;
        if (ok) { ar.combo++; pts = 45 * ar.combo; ar.score += pts; if (typeof addUserGamePts === 'function') addUserGamePts(20); }
        else { ar.combo = 0; notify(`✕ "${w.word}" = ${w.meaning}`); }
        if (sess.recordResult(w, ok, pts).finished) return;
        document.getElementById('ar-cb').textContent = `🔥 x${ar.combo}`;
        document.getElementById('ar-sc').textContent = `${ar.score} PTS`;
        drawQ();
      });
    }
    drawQ();
  }

  // =========================================================================
  // 3. VÕ ĐÀI SHADOW FIGHT 3D — SUNSET DOJO
  // =========================================================================
  function renderShadowFight3D(v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'shadow', gameName: 'Võ Đài Shadow Fight 3D', icon: '🥷', rewardCoins: 15 });
    const fx = createParticles();
    const sf = { score: 0, combo: 0, atk: 0, bossHp: 100, shake: 0, petals: Array.from({ length: 24 }, () => ({ x: Math.random() * 800, y: Math.random() * 240, vx: -0.7 - Math.random() * 0.7, vy: 0.4 + Math.random() * 0.6, r: 2 + Math.random() * 3, ph: Math.random() * 6 })) };
    v.innerHTML = `
      <div class="space-y-3 max-w-4xl mx-auto min-w-0">
        ${arcadeTopBarHtml('🥷', 'Võ Đài Shadow Fight 3D', `<span id="sf-cb" class="text-amber-500">🔥 x0</span><span id="sf-sc" class="text-orange-500">0 PTS</span>`)}
        <div class="tamn-3d-stage"><canvas id="sf-cv" class="tamn-3d-canvas"></canvas></div>
        <div id="sf-box" class="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-4 sm:p-5 space-y-3 text-center shadow-sm"></div>
      </div>`;
    const cv = document.getElementById('sf-cv'), W = 800, H = 250;
    const _glStage = (window.TamnWebGL3D && typeof window.TamnWebGL3D.mount === 'function') ? window.TamnWebGL3D.mount(cv, 'shadow', () => ({ slash: sf.slash || sf.atk || 0 })) : null;
    if (_glStage && typeof fx !== 'undefined' && fx && typeof fx.burst === 'function') {
      const _origBurst = fx.burst;
      fx.burst = (...a) => { _origBurst(...a); _glStage.trigger('slash'); };
    }
    const ctx = _glStage ? null : setupCanvas(cv, W, H);
    function drawSamurai(x, y, dir, atk, rimCol) {
      ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
      // Mirror shadow on tatami
      ctx.fillStyle = 'rgba(2,6,23,0.4)'; ctx.beginPath(); ctx.ellipse(0, 2, 34, 8, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#090d16'; ctx.strokeStyle = rimCol; ctx.lineWidth = 1.6;
      // Legs + torso + armored shoulder
      ctx.fillRect(-14, -34, 10, 34); ctx.fillRect(4, -34, 10, 34);
      ctx.beginPath(); ctx.moveTo(-16, -34); ctx.lineTo(-20, -76); ctx.lineTo(20, -76); ctx.lineTo(14, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Helmet kabuto
      ctx.beginPath(); ctx.arc(0, -90, 14, 0, 6.28); ctx.fill(); ctx.stroke();
      ctx.fillStyle = rimCol; ctx.fillRect(4, -93, 6, 3);
      // Katana slash arc
      const ang = atk > 0 ? -0.9 + (1 - atk) * 1.9 : -0.45;
      ctx.rotate(ang);
      if (atk > 0.1) {
        drawVolumetricBeam(ctx, 18, -56, 128, -74, 6, '#ffffff', rimCol, atk);
      }
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(12, -52); ctx.lineTo(82, -62); ctx.stroke();
      ctx.restore();
    }
    function loop(now) {
      if (!document.body.contains(cv) || sess.finished) return;
      state.rafs.push(requestAnimationFrame(loop));
      const t = isReducedMotion() ? 0 : now * 0.001;
      if (sf.atk > 0) sf.atk = Math.max(0, sf.atk - 0.055);
      if (sf.shake > 0) sf.shake = Math.max(0, sf.shake - 0.8);
      ctx.save();
      if (sf.shake > 0) ctx.translate((Math.random() - 0.5) * sf.shake, (Math.random() - 0.5) * sf.shake);
      const sky = ctx.createLinearGradient(0, 0, 0, 165);
      sky.addColorStop(0, '#1e1b26'); sky.addColorStop(0.55, '#9a3412'); sky.addColorStop(1, '#f59e0b');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 165);
      draw3DSphere(ctx, 400, 130, 56, '#fef3c7', '#fbbf24', '#ea580c', null);
      // Shoji lattice lines
      ctx.strokeStyle = 'rgba(24,18,12,0.35)'; ctx.lineWidth = 3;
      for (let x = 80; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 165); ctx.stroke(); }
      drawPerspectiveGrid(ctx, W, H, 165, 0, { topCol: '#451a03', botCol: '#1c1008', lineCol: 'rgba(251,191,36,0.22)', glowCol: 'rgba(245,158,11,0.45)' });

      sf.petals.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < -10) p.x = W + 10;
        if (p.y > H) p.y = -8;
        ctx.fillStyle = 'rgba(254,205,211,0.75)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.5, t + p.ph, 0, 6.28); ctx.fill();
      });

      const lx = 265 + (sf.atk > 0 ? Math.sin(sf.atk * Math.PI) * 140 : 0);
      drawSamurai(lx, 204, 1, sf.atk, '#38bdf8');
      drawSamurai(535, 204, -1, 0, '#fb7185');
      drawDiegeticTag(ctx, 535, 58, `BOSS ${sf.bossHp}%`, '#fb7185');
      fx.updateAndDraw(ctx);
      applyBlenderLookdevPass(ctx, W, H, { keyX: 280, shaftCol: 'rgba(251,191,36,0.11)', t });
      ctx.restore();
    }
    if (!_glStage) state.rafs.push(requestAnimationFrame(loop));

    function drawQ() {
      if (sess.finished) return;
      const w = sess.currentWord();
      const opts = [w, ...getGameDistractors(w, 3)].sort(() => Math.random() - 0.5);
      const box = document.getElementById('sf-box'); if (!box) return;
      box.innerHTML = `
        <div class="text-xs font-extrabold text-amber-500">⚔️ TRẢM KIẾM (${sess.masteredSet.size + 1}/${sess.total})</div>
        <div class="text-xl sm:text-2xl font-black text-[var(--color-text-primary)]">${esc(w.word)}</div>
        <div class="grid sm:grid-cols-2 gap-2.5 text-left">
          ${opts.map((o, i) => `<button type="button" data-ok="${o.word === w.word ? '1' : '0'}" class="sf-o tamn-3d-btn px-3.5 py-2.5 text-xs font-extrabold">${i + 1}. ${esc(o.meaning)}</button>`).join('')}
        </div>`;
      box.querySelectorAll('.sf-o').forEach(b => b.onclick = () => {
        playLtWordAudioV18(w.word);
        const ok = b.dataset.ok === '1';
        let pts = 0;
        if (ok) {
          sf.combo++; sf.atk = 1; sf.shake = 12; pts = 50 * sf.combo; sf.score += pts;
          sf.bossHp = Math.max(0, sf.bossHp - Math.ceil(100 / Math.max(1, sess.total)));
          fx.burst(515, 145, '#fde047', 20, 6); fx.ring(535, 204, '#38bdf8', 78); fx.popText(515, 96, `⚡ -${Math.ceil(100 / Math.max(1, sess.total))}%`, '#fde047');
          if (typeof addUserGamePts === 'function') addUserGamePts(22);
        } else { sf.combo = 0; sf.shake = 10; notify(`✕ "${w.word}" = ${w.meaning}`); }
        if (sess.recordResult(w, ok, pts).finished) return;
        document.getElementById('sf-cb').textContent = `🔥 x${sf.combo}`;
        document.getElementById('sf-sc').textContent = `${sf.score} PTS`;
        drawQ();
      });
    }
    drawQ();
  }

  // =========================================================================
  // 4. PHI THUYỀN NGÂN HÀ 3D — WARP FIGHTER
  // =========================================================================
  function renderGalaxyShooter3D(v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'galaxy_shooter', gameName: 'Phi Thuyền Ngân Hà 3D', icon: '🚀', rewardCoins: 15 });
    const fx = createParticles();
    const gs = {
      score: 0, combo: 0, target: sess.currentWord(), meteors: [], beams: [], shipX: 400, bank: 0,
      stars: Array.from({ length: 75 }, () => ({ x: (Math.random() - 0.5) * 900, y: (Math.random() - 0.5) * 500, z: 20 + Math.random() * 600 }))
    };
    function spawnWave() {
      if (sess.finished) return;
      gs.target = sess.currentWord();
      const opts = [gs.target, ...getGameDistractors(gs.target, 3)].sort(() => Math.random() - 0.5);
      gs.meteors = opts.map((w, i) => ({ w, x: 118 + i * 188, y: 66 + (i % 2) * 32, r: 34, hit: false, rot: Math.random() * 6 }));
      const el = document.getElementById('gx-target-vi');
      if (el) el.textContent = `🎯 Khóa mục tiêu: "${gs.target.meaning}"`;
    }
    v.innerHTML = `
      <div class="space-y-3 max-w-4xl mx-auto min-w-0">
        ${arcadeTopBarHtml('🚀', 'Phi Thuyền Ngân Hà 3D', `<span id="gx-cb" class="text-amber-500">🔥 x0</span><span id="gx-sc" class="text-sky-500">0 PTS</span>`)}
        <div id="gx-target-vi" class="rounded-2xl px-4 py-2.5 bg-slate-950 text-sky-100 text-center font-extrabold text-xs sm:text-sm border border-sky-500/45 shadow"></div>
        <div class="tamn-3d-stage"><canvas id="gx-cv" class="tamn-3d-canvas cursor-crosshair"></canvas></div>
        <div id="gx-btns" class="grid grid-cols-2 sm:grid-cols-4 gap-2"></div>
      </div>`;
    const cv = document.getElementById('gx-cv'), W = 800, H = 285;
    const _glStage = (window.TamnWebGL3D && typeof window.TamnWebGL3D.mount === 'function') ? window.TamnWebGL3D.mount(cv, 'galaxy_shooter', () => ({ laser: gs.laser || 0 })) : null;
    if (_glStage && typeof fx !== 'undefined' && fx && typeof fx.burst === 'function') {
      const _origBurst = fx.burst;
      fx.burst = (...a) => { _origBurst(...a); _glStage.trigger('fire'); };
    }
    const ctx = _glStage ? null : setupCanvas(cv, W, H);
    function fireAt(m) {
      if (!m || m.hit || sess.finished) return;
      gs.bank = (m.x - gs.shipX) * 0.004;
      gs.shipX = m.x;
      gs.beams.push({ x1: m.x - 16, y1: 244, x2: m.x, y2: m.y, life: 1 });
      gs.beams.push({ x1: m.x + 16, y1: 244, x2: m.x, y2: m.y, life: 1 });
      playLtWordAudioV18(m.w.word);
      const ok = m.w.word === gs.target.word;
      let pts = 0;
      if (ok) {
        m.hit = true; gs.combo++; pts = 50 * gs.combo; gs.score += pts;
        fx.burst(m.x, m.y, '#38bdf8', 22, 6); fx.burst(m.x, m.y, '#fde047', 10, 4); fx.popText(m.x, m.y - 24, `+${pts}`, '#fde047');
        if (typeof addUserGamePts === 'function') addUserGamePts(25);
        if (gs.combo >= 2) triggerStreakFx(gs.combo, `Bắn hạ "${m.w.word}"!`);
      } else {
        gs.combo = 0; fx.burst(m.x, m.y, '#ef4444', 12, 4);
        notify(`💥 Sai mục tiêu! "${gs.target.meaning}" = "${gs.target.word}"`);
      }
      if (sess.recordResult(gs.target, ok, pts).finished) return;
      spawnWave(); renderBtns();
      document.getElementById('gx-cb').textContent = `🔥 x${gs.combo}`;
      document.getElementById('gx-sc').textContent = `${gs.score} PTS`;
    }
    function renderBtns() {
      const box = document.getElementById('gx-btns'); if (!box) return;
      box.innerHTML = gs.meteors.map((m, i) => `<button type="button" data-mi="${i}" class="gx-b tamn-3d-btn tamn-3d-btn--dark px-3 font-mono font-extrabold text-xs">🔫 ${esc(m.w.word)}</button>`).join('');
      box.querySelectorAll('.gx-b').forEach(b => b.onclick = () => fireAt(gs.meteors[Number(b.dataset.mi)]));
    }
    cv.onclick = (ev) => {
      const r = cv.getBoundingClientRect();
      const cx = (ev.clientX - r.left) * (W / r.width), cy = (ev.clientY - r.top) * (H / r.height);
      const hit = gs.meteors.find(m => Math.hypot(m.x - cx, m.y - cy) < m.r + 22);
      if (hit) fireAt(hit);
    };
    spawnWave(); renderBtns();
    function loop(now) {
      if (!document.body.contains(cv) || sess.finished) return;
      state.rafs.push(requestAnimationFrame(loop));
      const t = isReducedMotion() ? 0 : now * 0.001;
      gs.bank *= 0.88;
      // Deep cyan-teal nebula backdrop (zero purple)
      const bg = ctx.createRadialGradient(400, 120, 20, 400, 145, 520);
      bg.addColorStop(0, '#0c2d48'); bg.addColorStop(0.55, '#061529'); bg.addColorStop(1, '#020617');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // Planetary wireframe horizon
      ctx.strokeStyle = 'rgba(56,189,248,0.18)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(400, 510, 320, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      // True Z-axis warp stars
      gs.stars.forEach(s => {
        s.z -= isReducedMotion() ? 0 : 5.5;
        if (s.z < 12) { s.z = 600; s.x = (Math.random() - 0.5) * 900; s.y = (Math.random() - 0.5) * 460; }
        const p1 = proj(s.x, s.y, s.z, 400, 130, 220);
        const p2 = proj(s.x, s.y, s.z + 24, 400, 130, 220);
        ctx.strokeStyle = `rgba(186,230,253,${Math.min(1, p1.scale * 0.85)})`;
        ctx.lineWidth = Math.max(0.8, p1.scale * 2);
        ctx.beginPath(); ctx.moveTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.stroke();
      });
      // 3D crystalline asteroids + holographic reticles
      gs.meteors.forEach((m, i) => {
        const my = m.y + Math.sin(t * 2 + i * 1.4) * 9;
        draw3DSphere(ctx, m.x, my, m.r, '#7dd3fc', '#0284c7', '#0c2340', 'rgba(186,230,253,0.75)');
        ctx.save(); ctx.translate(m.x, my); ctx.rotate(t * 0.9 + m.rot);
        ctx.strokeStyle = 'rgba(253,224,71,0.45)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, m.r + 8, 0, 1.3); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, m.r + 8, Math.PI, Math.PI + 1.3); ctx.stroke();
        ctx.restore();
        drawDiegeticTag(ctx, m.x, my + m.r + 16, m.w.word, '#38bdf8');
      });
      // Twin plasma beams
      for (let i = gs.beams.length - 1; i >= 0; i--) {
        const b = gs.beams[i]; b.life -= 0.08;
        if (b.life <= 0) { gs.beams.splice(i, 1); continue; }
        drawVolumetricBeam(ctx, b.x1, b.y1, b.x2, b.y2, 4.5, '#f8fafc', 'rgba(56,189,248,0.72)', b.life);
      }
      // Banking 3D starfighter
      ctx.save(); ctx.translate(gs.shipX, 250); ctx.rotate(gs.bank);
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(-34, 18); ctx.lineTo(-10, 12); ctx.lineTo(10, 12); ctx.lineTo(34, 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(-10, 10); ctx.lineTo(10, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(-13, 16, 4.5, 0, 6.28); ctx.arc(13, 16, 4.5, 0, 6.28); ctx.fill();
      ctx.restore();
      fx.updateAndDraw(ctx);
      applyBlenderLookdevPass(ctx, W, H, { keyX: 180, shaftCol: 'rgba(56,189,248,0.10)', t });
    }
    if (!_glStage) state.rafs.push(requestAnimationFrame(loop));
  }

  // =========================================================================
  // 5. ĐUA XE F1 NITRO 3D — HIGHWAY GRAND PRIX
  // =========================================================================
  function renderF1Racer3D(v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'f1_racer', gameName: 'Đua Xe F1 Nitro 3D', icon: '🏎️', rewardCoins: 15 });
    const fx = createParticles();
    const rc = { score: 0, combo: 0, nitro: 0, z: 0, myLane: -0.22, aiZ: 0.45, kmh: 245 };
    v.innerHTML = `
      <div class="space-y-3 max-w-4xl mx-auto min-w-0">
        ${arcadeTopBarHtml('🏎️', 'Đua Xe F1 Nitro 3D', `<span id="f1-cb" class="text-amber-500">🔥 Nitro x0</span><span id="f1-sc" class="text-rose-500">0 PTS</span>`)}
        <div class="tamn-3d-stage"><canvas id="f1-cv" class="tamn-3d-canvas"></canvas></div>
        <div id="f1-box" class="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-4 sm:p-5 space-y-3 text-center shadow-sm"></div>
      </div>`;
    const cv = document.getElementById('f1-cv'), W = 800, H = 260;
    const _glStage = (window.TamnWebGL3D && typeof window.TamnWebGL3D.mount === 'function') ? window.TamnWebGL3D.mount(cv, 'f1_racer', () => ({ boost: rc.nitro || 0 })) : null;
    if (_glStage && typeof fx !== 'undefined' && fx && typeof fx.burst === 'function') {
      const _origBurst = fx.burst;
      fx.burst = (...a) => { _origBurst(...a); _glStage.trigger('boost'); };
    }
    const ctx = _glStage ? null : setupCanvas(cv, W, H);
    function drawRearF1(cx, cy, s, bodyCol, flame) {
      ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
      // Ground shadow
      ctx.fillStyle = 'rgba(2,6,23,0.6)'; ctx.beginPath(); ctx.ellipse(0, 14, 58, 12, 0, 0, 6.28); ctx.fill();
      // Rear slick tires
      ctx.fillStyle = '#09090b'; ctx.fillRect(-52, -16, 20, 30); ctx.fillRect(32, -16, 20, 30);
      // Rear diffuser + chassis
      ctx.fillStyle = '#1e293b'; ctx.fillRect(-34, -4, 68, 18);
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.moveTo(-40, 2); ctx.lineTo(-22, -24); ctx.lineTo(22, -24); ctx.lineTo(40, 2); ctx.closePath(); ctx.fill();
      // Cockpit helmet
      draw3DSphere(ctx, 0, -28, 10, '#fef08a', '#f59e0b', '#78350f', null);
      // Carbon rear wing
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-48, -36, 96, 8);
      ctx.fillStyle = bodyCol; ctx.fillRect(-48, -38, 6, 30); ctx.fillRect(42, -38, 6, 30);
      // Tail lights + Nitro afterburners
      ctx.fillStyle = '#ef4444'; ctx.fillRect(-26, -12, 10, 5); ctx.fillRect(16, -12, 10, 5);
      if (flame > 0) {
        drawVolumetricBeam(ctx, -12, 4, -12, 24 + flame * 26, 6, '#ffffff', 'rgba(56,189,248,0.85)', 0.95);
        drawVolumetricBeam(ctx, 12, 4, 12, 24 + flame * 26, 6, '#ffffff', 'rgba(253,224,71,0.85)', 0.95);
      }
      ctx.restore();
    }
    function loop() {
      if (!document.body.contains(cv) || sess.finished) return;
      state.rafs.push(requestAnimationFrame(loop));
      const spd = isReducedMotion() ? 0 : (rc.nitro > 0 ? 0.085 : 0.032);
      rc.z += spd;
      if (rc.nitro > 0) rc.nitro = Math.max(0, rc.nitro - 0.025);
      rc.kmh = Math.round(240 + rc.nitro * 135 + Math.sin(rc.z * 8) * 3);

      // Sunset sky & stadium skyline
      const sky = ctx.createLinearGradient(0, 0, 0, 118);
      sky.addColorStop(0, '#091529'); sky.addColorStop(0.6, '#1e3a5f'); sky.addColorStop(1, '#ea580c');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 118);
      draw3DSphere(ctx, 400, 112, 34, '#fef9c3', '#fde047', '#f97316', null);
      ctx.fillStyle = '#091322';
      for (let x = 0; x < W; x += 38) { const bh = 18 + ((x * 17) % 34); ctx.fillRect(x, 118 - bh, 32, bh); }

      // Receding asphalt highway
      const fg = ctx.createLinearGradient(0, 118, 0, H);
      fg.addColorStop(0, '#1e293b'); fg.addColorStop(1, '#090d16');
      ctx.fillStyle = fg; ctx.fillRect(0, 118, W, H - 118);
      const cx = 400, hy = 118, zMod = rc.z % 1;
      for (let i = 0; i < 16; i++) {
        const p1 = Math.pow((i + zMod) / 16, 2.2), p2 = Math.pow((i + 1 + zMod) / 16, 2.2);
        const y1 = hy + p1 * (H - hy), y2 = hy + p2 * (H - hy);
        const rw1 = 22 + p1 * 410, rw2 = 22 + p2 * 410;
        // Rumble curbs
        ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#f8fafc';
        ctx.beginPath(); ctx.moveTo(cx - rw1, y1); ctx.lineTo(cx - rw1 - 6 - p1 * 28, y1); ctx.lineTo(cx - rw2 - 6 - p2 * 28, y2); ctx.lineTo(cx - rw2, y2); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx + rw1, y1); ctx.lineTo(cx + rw1 + 6 + p1 * 28, y1); ctx.lineTo(cx + rw2 + 6 + p2 * 28, y2); ctx.lineTo(cx + rw2, y2); ctx.closePath(); ctx.fill();
        // Dashed lane divider
        if (i % 2 === 0) {
          ctx.fillStyle = 'rgba(248,250,252,0.8)';
          ctx.beginPath(); ctx.moveTo(cx - 1 - p1 * 3, y1); ctx.lineTo(cx + 1 + p1 * 3, y1); ctx.lineTo(cx + 1 + p2 * 3, y2); ctx.lineTo(cx - 1 - p2 * 3, y2); ctx.closePath(); ctx.fill();
        }
        // Overhead neon speed gate every 6th segment
        if ((i + Math.floor(rc.z)) % 7 === 0 && p1 > 0.08 && p1 < 0.72) {
          const gw = rw1 * 1.06, gh = 22 + p1 * 110;
          ctx.strokeStyle = rc.nitro > 0 ? '#38bdf8' : 'rgba(253,224,71,0.55)';
          ctx.lineWidth = 2 + p1 * 4;
          ctx.beginPath(); ctx.moveTo(cx - gw, y1); ctx.lineTo(cx - gw, y1 - gh); ctx.lineTo(cx + gw, y1 - gh); ctx.lineTo(cx + gw, y1); ctx.stroke();
        }
      }

      // Opponent car receding in distance based on progress
      const prog = sess.masteredSet.size / Math.max(1, sess.total);
      const aiScale = Math.max(0.28, 0.72 - prog * 0.42);
      const aiY = 140 + aiScale * 55;
      drawRearF1(465, aiY, aiScale, '#64748b', 0);

      // Player rear-view F1 supercar
      drawRearF1(355, 224, 1.08, '#dc2626', rc.nitro);

      // Speed lines during nitro
      if (rc.nitro > 0.1) {
        ctx.strokeStyle = `rgba(186,230,253,${rc.nitro * 0.55})`; ctx.lineWidth = 2;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(400 + Math.cos(a) * 140, 118 + Math.sin(a) * 60); ctx.lineTo(400 + Math.cos(a) * 420, 118 + Math.sin(a) * 200); ctx.stroke();
        }
      }
      drawDiegeticTag(ctx, 76, 26, `${rc.kmh} KM/H`, rc.nitro > 0 ? '#38bdf8' : '#f59e0b');
      fx.updateAndDraw(ctx);
      applyBlenderLookdevPass(ctx, W, H, { keyX: 290, shaftCol: rc.nitro > 0 ? 'rgba(56,189,248,0.12)' : 'rgba(251,191,36,0.10)', t: isReducedMotion() ? 0 : performance.now() * 0.001 });
    }
    if (!_glStage) state.rafs.push(requestAnimationFrame(loop));

    function nextQ() {
      if (sess.finished) return;
      const w = sess.currentWord();
      const opts = [w, ...getGameDistractors(w, 3)].sort(() => Math.random() - 0.5);
      const box = document.getElementById('f1-box'); if (!box) return;
      box.innerHTML = `
        <div class="text-xs font-extrabold text-rose-500">🏁 PHUN NITRO VƯỢT ĐỐI THỦ (${sess.masteredSet.size + 1}/${sess.total})</div>
        <div class="text-xl sm:text-2xl font-black text-[var(--color-text-primary)]">${esc(w.word)} <span class="text-sm font-mono text-[var(--color-text-secondary)]">${esc(w.ipa || '')}</span></div>
        <div class="grid sm:grid-cols-2 gap-2.5 text-left">
          ${opts.map((o, i) => `<button type="button" data-ok="${o.word === w.word ? '1' : '0'}" class="f1-o tamn-3d-btn px-3.5 py-2.5 text-xs font-extrabold">${i + 1}. ${esc(o.meaning)}</button>`).join('')}
        </div>`;
      box.querySelectorAll('.f1-o').forEach(b => b.onclick = () => {
        playLtWordAudioV18(w.word);
        const ok = b.dataset.ok === '1';
        let pts = 0;
        if (ok) {
          rc.combo++; rc.nitro = 1; pts = 45 * rc.combo; rc.score += pts;
          fx.burst(355, 226, '#38bdf8', 18, 5); fx.popText(355, 165, '⚡ NITRO!', '#38bdf8');
          if (typeof addUserGamePts === 'function') addUserGamePts(20);
        } else { rc.combo = 0; notify(`✕ Nhầm chân ga! "${w.word}" = ${w.meaning}`); }
        if (sess.recordResult(w, ok, pts).finished) return;
        document.getElementById('f1-cb').textContent = `🔥 Nitro x${rc.combo}`;
        document.getElementById('f1-sc').textContent = `${rc.score} PTS`;
        nextQ();
      });
    }
    nextQ();
  }

  // =========================================================================
  // 6. CÂU CÁ ĐẠI DƯƠNG 3D — CAUSTICS & CORAL REEF
  // =========================================================================
  function renderDeepFishing3D(v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'deep_fishing', gameName: 'Câu Cá Đại Dương 3D', icon: '🎣', rewardCoins: 12 });
    const fx = createParticles();
    const df = { score: 0, combo: 0, target: sess.currentWord(), fish: [], hook: { x: 400, y: 36, active: false }, bubbles: Array.from({ length: 24 }, () => ({ x: Math.random() * 800, y: Math.random() * 270, r: 2 + Math.random() * 5, vy: 0.4 + Math.random() * 0.9 })) };
    const palettes = [['#7dd3fc', '#0284c7', '#0c4a6e'], ['#fde047', '#f59e0b', '#78350f'], ['#fda4af', '#f43f5e', '#881337'], ['#6ee7b7', '#10b981', '#064e3b']];
    function spawn() {
      if (sess.finished) return;
      df.target = sess.currentWord();
      const opts = [df.target, ...getGameDistractors(df.target, 3)].sort(() => Math.random() - 0.5);
      df.fish = opts.map((w, i) => ({ w, x: 110 + i * 192, y: 112 + (i % 2) * 58, vx: (i % 2 ? -1 : 1) * (0.65 + (i % 3) * 0.2), pal: palettes[i % 4] }));
      const el = document.getElementById('df-tgt'); if (el) el.textContent = `🎣 Bắt chú cá mang nghĩa: "${df.target.meaning}"`;
    }
    v.innerHTML = `
      <div class="space-y-3 max-w-4xl mx-auto min-w-0">
        ${arcadeTopBarHtml('🎣', 'Câu Cá Đại Dương 3D', `<span id="df-cb" class="text-cyan-500">🔥 x0</span><span id="df-sc" class="text-teal-500">0 PTS</span>`)}
        <div id="df-tgt" class="rounded-2xl px-4 py-2.5 bg-slate-950 text-cyan-100 text-center font-extrabold text-xs sm:text-sm border border-cyan-500/45"></div>
        <div class="tamn-3d-stage"><canvas id="df-cv" class="tamn-3d-canvas cursor-pointer"></canvas></div>
        <div id="df-btns" class="grid grid-cols-2 sm:grid-cols-4 gap-2"></div>
      </div>`;
    const cv = document.getElementById('df-cv'), W = 800, H = 265;
    const _glStage = (window.TamnWebGL3D && typeof window.TamnWebGL3D.mount === 'function') ? window.TamnWebGL3D.mount(cv, 'deep_fishing', () => ({})) : null;
    if (_glStage && typeof fx !== 'undefined' && fx && typeof fx.burst === 'function') {
      const _origBurst = fx.burst;
      fx.burst = (...a) => { _origBurst(...a); _glStage.trigger('catch'); };
    }
    const ctx = _glStage ? null : setupCanvas(cv, W, H);
    function catchOne(f) {
      if (!f || sess.finished) return;
      df.hook.x = f.x; df.hook.y = f.y; df.hook.active = true;
      setTimeout(() => { df.hook.active = false; }, 320);
      playLtWordAudioV18(f.w.word);
      const ok = f.w.word === df.target.word;
      let pts = 0;
      if (ok) { df.combo++; pts = 40 * df.combo; df.score += pts; fx.burst(f.x, f.y, '#7dd3fc', 18, 5); fx.popText(f.x, f.y - 26, `+${pts}`, '#fde047'); if (typeof addUserGamePts === 'function') addUserGamePts(18); }
      else { df.combo = 0; notify(`✕ Câu nhầm! "${df.target.meaning}" = "${df.target.word}"`); }
      if (sess.recordResult(df.target, ok, pts).finished) return;
      spawn(); renderBtns();
      document.getElementById('df-cb').textContent = `🔥 x${df.combo}`;
      document.getElementById('df-sc').textContent = `${df.score} PTS`;
    }
    function renderBtns() {
      const box = document.getElementById('df-btns'); if (!box) return;
      box.innerHTML = df.fish.map((f, i) => `<button type="button" data-fi="${i}" class="df-b tamn-3d-btn tamn-3d-btn--dark px-3 font-mono font-extrabold text-xs">🐟 ${esc(f.w.word)}</button>`).join('');
      box.querySelectorAll('.df-b').forEach(b => b.onclick = () => catchOne(df.fish[Number(b.dataset.fi)]));
    }
    cv.onclick = (ev) => {
      const r = cv.getBoundingClientRect();
      const cx = (ev.clientX - r.left) * (W / r.width), cy = (ev.clientY - r.top) * (H / r.height);
      const hit = df.fish.find(f => Math.hypot(f.x - cx, f.y - cy) < 42);
      if (hit) catchOne(hit);
    };
    spawn(); renderBtns();
    function loop(now) {
      if (!document.body.contains(cv) || sess.finished) return;
      state.rafs.push(requestAnimationFrame(loop));
      const t = isReducedMotion() ? 0 : now * 0.001;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0284c7'); g.addColorStop(0.5, '#075985'); g.addColorStop(1, '#082f49');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // Volumetric caustic sunbeams
      for (let i = 0; i < 5; i++) {
        const bx = 90 + i * 160 + Math.sin(t + i) * 18;
        const rg = ctx.createLinearGradient(bx, 0, bx - 40, H);
        rg.addColorStop(0, 'rgba(186,230,253,0.28)'); rg.addColorStop(1, 'rgba(186,230,253,0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(bx - 16, 0); ctx.lineTo(bx + 18, 0); ctx.lineTo(bx + 68, H); ctx.lineTo(bx - 52, H); ctx.closePath(); ctx.fill();
      }
      drawPerspectiveGrid(ctx, W, H, 212, 0, { topCol: '#0e4f6b', botCol: '#042235', lineCol: 'rgba(125,211,252,0.18)', glowCol: 'rgba(56,189,248,0.22)' });
      // Air bubbles
      df.bubbles.forEach(b => { b.y -= b.vy; if (b.y < -10) { b.y = H + 10; b.x = Math.random() * W; } draw3DSphere(ctx, b.x, b.y, b.r, 'rgba(255,255,255,0.9)', 'rgba(125,211,252,0.3)', 'rgba(14,116,144,0.2)', 'rgba(255,255,255,0.4)'); });
      // Fishing line & hook
      ctx.strokeStyle = 'rgba(226,232,240,0.8)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(400, 0); ctx.lineTo(df.hook.active ? df.hook.x : 400, df.hook.active ? df.hook.y : 42 + Math.sin(t * 2) * 5); ctx.stroke();
      // 3D tropical fish
      df.fish.forEach((f, i) => {
        if (!isReducedMotion()) { f.x += f.vx; if (f.x < 75 || f.x > W - 75) f.vx *= -1; }
        const dir = f.vx >= 0 ? 1 : -1;
        const fy = f.y + Math.sin(t * 2.5 + i) * 6;
        ctx.save(); ctx.translate(f.x, fy); ctx.scale(dir, 1);
        ctx.fillStyle = f.pal[1];
        ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-38, -14 + Math.sin(t * 9 + i) * 3); ctx.lineTo(-38, 14 + Math.sin(t * 9 + i) * 3); ctx.closePath(); ctx.fill();
        const fg = ctx.createRadialGradient(-4, -6, 3, 0, 0, 26);
        fg.addColorStop(0, f.pal[0]); fg.addColorStop(0.55, f.pal[1]); fg.addColorStop(1, f.pal[2]);
        ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(0, 0, 26, 15, 0, 0, 6.28); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(14, -4, 3, 0, 6.28); ctx.fill();
        ctx.restore();
        drawDiegeticTag(ctx, f.x, fy - 26, f.w.word, f.pal[0]);
      });
      fx.updateAndDraw(ctx);
      applyBlenderLookdevPass(ctx, W, H, { keyX: 200, shaftCol: 'rgba(125,211,252,0.11)', t });
    }
    if (!_glStage) state.rafs.push(requestAnimationFrame(loop));
  }

  // =========================================================================
  // 7. THỦ THÀNH PHÁP SƯ 3D — ISOMETRIC FORTRESS
  // =========================================================================
  function renderWizardTd3D(v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'wizard_td', gameName: 'Thủ Thành Pháp Sư 3D', icon: '🏰', rewardCoins: 15 });
    const fx = createParticles();
    const td = { score: 0, combo: 0, bolts: [], golems: [{ x: 560, hp: 100 }, { x: 650, hp: 100 }, { x: 730, hp: 100 }] };
    v.innerHTML = `
      <div class="space-y-3 max-w-4xl mx-auto min-w-0">
        ${arcadeTopBarHtml('🏰', 'Thủ Thành Pháp Sư 3D', `<span id="td-cb" class="text-teal-500">🔥 x0</span><span id="td-sc" class="text-amber-500">0 PTS</span>`)}
        <div class="tamn-3d-stage"><canvas id="td-cv" class="tamn-3d-canvas"></canvas></div>
        <div id="td-box" class="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-4 sm:p-5 space-y-3 text-center shadow-sm"></div>
      </div>`;
    const cv = document.getElementById('td-cv'), W = 800, H = 245;
    const _glStage = (window.TamnWebGL3D && typeof window.TamnWebGL3D.mount === 'function') ? window.TamnWebGL3D.mount(cv, 'wizard_td', () => ({})) : null;
    if (_glStage && typeof fx !== 'undefined' && fx && typeof fx.burst === 'function') {
      const _origBurst = fx.burst;
      fx.burst = (...a) => { _origBurst(...a); _glStage.trigger('cast'); };
    }
    const ctx = _glStage ? null : setupCanvas(cv, W, H);
    function loop(now) {
      if (!document.body.contains(cv) || sess.finished) return;
      state.rafs.push(requestAnimationFrame(loop));
      const t = isReducedMotion() ? 0 : now * 0.001;
      const sky = ctx.createLinearGradient(0, 0, 0, 148);
      sky.addColorStop(0, '#071527'); sky.addColorStop(1, '#0f3c52');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 148);
      drawPerspectiveGrid(ctx, W, H, 148, t * 0.12, { topCol: '#0f2933', botCol: '#061520', lineCol: 'rgba(20,184,166,0.22)', glowCol: 'rgba(45,212,191,0.35)' });

      // Extruded 3D fortress tower + floating cyan crystal
      draw3DBox(ctx, 56, 86, 78, 128, 28, '#475569', '#334155', '#1e293b', 'rgba(125,211,252,0.3)');
      draw3DBox(ctx, 48, 72, 94, 18, 28, '#64748b', '#475569', '#1e293b', 'rgba(186,230,253,0.35)');
      const cy = 44 + Math.sin(t * 3) * 6;
      ctx.save(); ctx.translate(96, cy); ctx.rotate(Math.sin(t * 1.5) * 0.12);
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(16, 0); ctx.lineTo(0, 24); ctx.lineTo(-16, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(16, 0); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
      ctx.restore();

      // Marching 3D armored golems
      td.golems.forEach((g, i) => {
        if (!isReducedMotion()) { g.x -= 0.45 + i * 0.08; if (g.x < 190) g.x = 760; }
        draw3DBox(ctx, g.x, 152 + Math.sin(t * 5 + i) * 3, 38, 48, 16, '#fb7185', '#be123c', '#881337', 'rgba(255,255,255,0.28)');
        ctx.fillStyle = '#fde047'; ctx.fillRect(g.x + 8, 166, 6, 5); ctx.fillRect(g.x + 22, 166, 6, 5);
      });
      // Parabolic fireballs
      for (let i = td.bolts.length - 1; i >= 0; i--) {
        const b = td.bolts[i]; b.k += 0.06;
        const bx = 112 + (b.tx - 112) * b.k, by = 52 + (165 - 52) * b.k - Math.sin(b.k * Math.PI) * 68;
        draw3DSphere(ctx, bx, by, 10, '#ffffff', '#38bdf8', '#0284c7', '#fde047');
        if (b.k >= 1) { fx.burst(b.tx, 165, '#38bdf8', 20, 5.5); fx.ring(b.tx, 200, '#fde047', 68); td.bolts.splice(i, 1); }
      }
      fx.updateAndDraw(ctx);
      applyBlenderLookdevPass(ctx, W, H, { keyX: 110, shaftCol: 'rgba(45,212,191,0.11)', t });
    }
    if (!_glStage) state.rafs.push(requestAnimationFrame(loop));
    function drawQ() {
      if (sess.finished) return;
      const w = sess.currentWord();
      const opts = [w, ...getGameDistractors(w, 3)].sort(() => Math.random() - 0.5);
      const box = document.getElementById('td-box'); if (!box) return;
      box.innerHTML = `
        <div class="text-xs font-extrabold text-teal-500">✨ NIỆM CHÚ BẢO VỆ THÀNH TRÌ (${sess.masteredSet.size + 1}/${sess.total})</div>
        <div class="text-xl sm:text-2xl font-black text-[var(--color-text-primary)]">${esc(w.word)}</div>
        <div class="grid sm:grid-cols-2 gap-2.5 text-left">
          ${opts.map((o, i) => `<button type="button" data-ok="${o.word === w.word ? '1' : '0'}" class="td-o tamn-3d-btn px-3.5 py-2.5 text-xs font-extrabold">${i + 1}. ${esc(o.meaning)}</button>`).join('')}
        </div>`;
      box.querySelectorAll('.td-o').forEach(b => b.onclick = () => {
        playLtWordAudioV18(w.word);
        const ok = b.dataset.ok === '1';
        let pts = 0;
        if (ok) { td.combo++; pts = 45 * td.combo; td.score += pts; td.bolts.push({ tx: td.golems[0].x + 18, k: 0 }); fx.popText(td.golems[0].x, 125, `⚡ +${pts}`, '#fde047'); if (typeof addUserGamePts === 'function') addUserGamePts(20); }
        else { td.combo = 0; notify(`✕ "${w.word}" = ${w.meaning}`); }
        if (sess.recordResult(w, ok, pts).finished) return;
        document.getElementById('td-cb').textContent = `🔥 x${td.combo}`;
        document.getElementById('td-sc').textContent = `${td.score} PTS`;
        drawQ();
      });
    }
    drawQ();
  }

  // =========================================================================
  // 8. BẮN BONG BÓNG PHA LÊ 3D — CRYSTAL SPHERES
  // =========================================================================
  function renderBubblePop3D(v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'bubble_pop', gameName: 'Bắn Bong Bóng Pha Lê 3D', icon: '🫧', rewardCoins: 12 });
    const fx = createParticles();
    const bp = { score: 0, combo: 0, target: sess.currentWord(), bubbles: [] };
    const pals = [['#e0f2fe', '#38bdf8', '#0369a1'], ['#fef9c3', '#f59e0b', '#92400e'], ['#d1fae5', '#10b981', '#065f46'], ['#ffe4e6', '#fb7185', '#9f1239']];
    function spawn() {
      if (sess.finished) return;
      bp.target = sess.currentWord();
      const opts = [bp.target, ...getGameDistractors(bp.target, 3)].sort(() => Math.random() - 0.5);
      bp.bubbles = opts.map((w, i) => ({ w, x: 120 + i * 185, y: 125 + (i % 2) * 34, r: 44, vy: 0.35 + (i % 3) * 0.12, pal: pals[i % 4] }));
      const el = document.getElementById('bp-tgt'); if (el) el.textContent = `🫧 Chạm quả cầu pha lê mang nghĩa: "${bp.target.meaning}"`;
    }
    v.innerHTML = `
      <div class="space-y-3 max-w-4xl mx-auto min-w-0">
        ${arcadeTopBarHtml('🫧', 'Bắn Bong Bóng Pha Lê 3D', `<span id="bp-cb" class="text-cyan-500">🔥 x0</span><span id="bp-sc" class="text-sky-500">0 PTS</span>`)}
        <div id="bp-tgt" class="rounded-2xl px-4 py-2.5 bg-slate-950 text-sky-100 text-center font-extrabold text-xs sm:text-sm border border-cyan-500/45"></div>
        <div class="tamn-3d-stage"><canvas id="bp-cv" class="tamn-3d-canvas cursor-pointer"></canvas></div>
        <div id="bp-btns" class="grid grid-cols-2 sm:grid-cols-4 gap-2"></div>
      </div>`;
    const cv = document.getElementById('bp-cv'), W = 800, H = 260;
    const _glStage = (window.TamnWebGL3D && typeof window.TamnWebGL3D.mount === 'function') ? window.TamnWebGL3D.mount(cv, 'bubble_pop', () => ({})) : null;
    if (_glStage && typeof fx !== 'undefined' && fx && typeof fx.burst === 'function') {
      const _origBurst = fx.burst;
      fx.burst = (...a) => { _origBurst(...a); _glStage.trigger('pop'); };
    }
    const ctx = _glStage ? null : setupCanvas(cv, W, H);
    function popOne(b) {
      if (!b || sess.finished) return;
      playLtWordAudioV18(b.w.word);
      const ok = b.w.word === bp.target.word;
      let pts = 0;
      if (ok) { bp.combo++; pts = 35 * bp.combo; bp.score += pts; fx.burst(b.x, b.y, b.pal[1], 22, 6); fx.ring(b.x, b.y + 42, b.pal[0], 66); fx.popText(b.x, b.y - 30, `+${pts}`, '#fde047'); if (typeof addUserGamePts === 'function') addUserGamePts(16); }
      else { bp.combo = 0; notify(`✕ Chạm nhầm! "${bp.target.meaning}" = "${bp.target.word}"`); }
      if (sess.recordResult(bp.target, ok, pts).finished) return;
      spawn(); renderBtns();
      document.getElementById('bp-cb').textContent = `🔥 x${bp.combo}`;
      document.getElementById('bp-sc').textContent = `${bp.score} PTS`;
    }
    function renderBtns() {
      const box = document.getElementById('bp-btns'); if (!box) return;
      box.innerHTML = bp.bubbles.map((b, i) => `<button type="button" data-bi="${i}" class="bp-b tamn-3d-btn tamn-3d-btn--dark px-3 font-mono font-extrabold text-xs">🫧 ${esc(b.w.word)}</button>`).join('');
      box.querySelectorAll('.bp-b').forEach(btn => btn.onclick = () => popOne(bp.bubbles[Number(btn.dataset.bi)]));
    }
    cv.onclick = (ev) => {
      const r = cv.getBoundingClientRect();
      const cx = (ev.clientX - r.left) * (W / r.width), cy = (ev.clientY - r.top) * (H / r.height);
      const hit = bp.bubbles.find(b => Math.hypot(b.x - cx, b.y - cy) < b.r + 12);
      if (hit) popOne(hit);
    };
    spawn(); renderBtns();
    function loop(now) {
      if (!document.body.contains(cv) || sess.finished) return;
      state.rafs.push(requestAnimationFrame(loop));
      const t = isReducedMotion() ? 0 : now * 0.0018;
      const g = ctx.createRadialGradient(400, 90, 20, 400, 140, 480);
      g.addColorStop(0, '#0e3c61'); g.addColorStop(1, '#041224');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      drawPerspectiveGrid(ctx, W, H, 198, t * 0.15, { topCol: '#09243d', botCol: '#030d1a', lineCol: 'rgba(56,189,248,0.22)', glowCol: 'rgba(14,165,233,0.4)' });
      bp.bubbles.forEach((b, i) => {
        const bx = b.x + Math.sin(t + i * 1.3) * 12, by = b.y + Math.cos(t * 1.2 + i) * 10;
        ctx.fillStyle = 'rgba(2,6,23,0.4)'; ctx.beginPath(); ctx.ellipse(bx, 224, 34, 8, 0, 0, 6.28); ctx.fill();
        draw3DSphere(ctx, bx, by, b.r, b.pal[0], b.pal[1], b.pal[2], 'rgba(255,255,255,0.65)');
        ctx.fillStyle = '#020617'; ctx.font = '800 12px ui-monospace, monospace'; ctx.textAlign = 'center';
        ctx.fillText(b.w.word.length > 12 ? b.w.word.slice(0, 11) + '…' : b.w.word, bx, by + 4);
      });
      fx.updateAndDraw(ctx);
      applyBlenderLookdevPass(ctx, W, H, { keyX: 220, shaftCol: 'rgba(56,189,248,0.10)', t });
    }
    if (!_glStage) state.rafs.push(requestAnimationFrame(loop));
  }

  // =========================================================================
  // 9. PHÁ GẠCH NĂNG LƯỢNG 3D — TOUCH & MOUSE EXTRUDED ARENA
  // =========================================================================
  function renderBrickBreaker3D(v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'brick_breaker', gameName: 'Phá Gạch Năng Lượng 3D', icon: '🧱', rewardCoins: 15 });
    const fx = createParticles();
    const bb = { score: 0, padX: 335, ball: { x: 400, y: 185, vx: 3.8, vy: -3.8 }, trail: [], bricks: [] };
    const brickPals = [['#fda4af', '#e11d48', '#881337'], ['#fde047', '#f59e0b', '#78350f'], ['#6ee7b7', '#10b981', '#064e3b']];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) bb.bricks.push({ x: 34 + c * 104, y: 26 + r * 30, w: 88, h: 18, alive: true, pal: brickPals[r] });
    v.innerHTML = `
      <div class="space-y-3 max-w-4xl mx-auto min-w-0">
        ${arcadeTopBarHtml('🧱', 'Phá Gạch Năng Lượng 3D', `<span id="bb-sc" class="text-amber-500">0 PTS</span>`)}
        <div class="tamn-3d-stage"><canvas id="bb-cv" class="tamn-3d-canvas touch-none"></canvas></div>
        <div id="bb-quiz" class="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-4 sm:p-5 text-center space-y-3 shadow-sm"></div>
      </div>`;
    const cv = document.getElementById('bb-cv'), W = 800, H = 240;
    const _glStage = (window.TamnWebGL3D && typeof window.TamnWebGL3D.mount === 'function') ? window.TamnWebGL3D.mount(cv, 'brick_breaker', () => ({})) : null;
    if (_glStage && typeof fx !== 'undefined' && fx && typeof fx.burst === 'function') {
      const _origBurst = fx.burst;
      fx.burst = (...a) => { _origBurst(...a); _glStage.trigger('hit'); };
    }
    const ctx = _glStage ? null : setupCanvas(cv, W, H);
    const movePad = (clientX) => {
      const r = cv.getBoundingClientRect();
      bb.padX = Math.max(12, Math.min(W - 134, (clientX - r.left) * (W / r.width) - 61));
    };
    cv.onmousemove = (ev) => movePad(ev.clientX);
    cv.addEventListener('touchstart', (ev) => { if (ev.touches[0]) movePad(ev.touches[0].clientX); }, { passive: true });
    cv.addEventListener('touchmove', (ev) => { if (ev.touches[0]) { movePad(ev.touches[0].clientX); } }, { passive: true });

    function showQuiz() {
      if (sess.finished) return;
      const w = sess.currentWord();
      const opts = [w, ...getGameDistractors(w, 3)].sort(() => Math.random() - 0.5);
      const qBox = document.getElementById('bb-quiz'); if (!qBox) return;
      qBox.innerHTML = `
        <div class="text-amber-500 font-extrabold text-xs">🎁 PHÁ RƯƠNG (${sess.masteredSet.size + 1}/${sess.total}): "${esc(w.meaning)}"</div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${opts.map(o => `<button type="button" data-ok="${o.word === w.word ? '1' : '0'}" class="bb-o tamn-3d-btn tamn-3d-btn--dark px-3 font-mono text-xs font-black">${esc(o.word)}</button>`).join('')}
        </div>`;
      qBox.querySelectorAll('.bb-o').forEach(b => b.onclick = () => {
        playLtWordAudioV18(w.word);
        const ok = b.dataset.ok === '1';
        if (ok) {
          bb.score += 60; if (typeof addUserGamePts === 'function') addUserGamePts(20);
          let smashed = 0;
          bb.bricks.forEach(br => { if (br.alive && smashed < 2) { br.alive = false; smashed++; fx.burst(br.x + 44, br.y + 9, br.pal[1], 14, 5); } });
          if (bb.bricks.every(x => !x.alive)) bb.bricks.forEach(x => { x.alive = true; });
        } else notify(`✕ Đáp án đúng là "${w.word}"!`);
        if (sess.recordResult(w, ok, ok ? 60 : 0).finished) return;
        document.getElementById('bb-sc').textContent = `${bb.score} PTS`;
        showQuiz();
      });
    }
    showQuiz();
    function loop() {
      if (!document.body.contains(cv) || sess.finished) return;
      state.rafs.push(requestAnimationFrame(loop));
      if (!isReducedMotion()) {
        bb.ball.x += bb.ball.vx; bb.ball.y += bb.ball.vy;
        if (bb.ball.x < 10 || bb.ball.x > W - 10) bb.ball.vx *= -1;
        if (bb.ball.y < 12) bb.ball.vy *= -1;
        if (bb.ball.y > 196 && bb.ball.x >= bb.padX && bb.ball.x <= bb.padX + 122) bb.ball.vy = -Math.abs(bb.ball.vy);
        if (bb.ball.y > H - 6) { bb.ball.x = bb.padX + 61; bb.ball.y = 186; bb.ball.vy = -3.8; }
        bb.bricks.forEach(br => {
          if (!br.alive) return;
          if (bb.ball.x > br.x && bb.ball.x < br.x + br.w && bb.ball.y > br.y && bb.ball.y < br.y + br.h) {
            br.alive = false; bb.ball.vy *= -1; bb.score += 15; fx.burst(br.x + 44, br.y + 9, br.pal[1], 10, 4);
            const scEl = document.getElementById('bb-sc'); if (scEl) scEl.textContent = `${bb.score} PTS`;
            if (bb.bricks.every(x => !x.alive)) bb.bricks.forEach(x => { x.alive = true; });
          }
        });
        bb.trail.push({ x: bb.ball.x, y: bb.ball.y });
        if (bb.trail.length > 10) bb.trail.shift();
      }
      ctx.fillStyle = '#071222'; ctx.fillRect(0, 0, W, H);
      drawPerspectiveGrid(ctx, W, H, 186, 0, { topCol: '#0d223d', botCol: '#040a14', lineCol: 'rgba(245,158,11,0.22)', glowCol: 'rgba(251,191,36,0.3)' });
      bb.bricks.forEach(br => { if (br.alive) draw3DBox(ctx, br.x, br.y, br.w, br.h, 8, br.pal[0], br.pal[1], br.pal[2], 'rgba(255,255,255,0.25)'); });
      // Metallic 3D hover paddle
      draw3DBox(ctx, bb.padX, 206, 122, 13, 8, '#7dd3fc', '#0284c7', '#0c4a6e', 'rgba(255,255,255,0.45)');
      bb.trail.forEach((tr, i) => { ctx.fillStyle = `rgba(253,224,71,${(i + 1) / 20})`; ctx.beginPath(); ctx.arc(tr.x, tr.y, 4 + i * 0.4, 0, 6.28); ctx.fill(); });
      draw3DSphere(ctx, bb.ball.x, bb.ball.y, 8.5, '#fef9c3', '#fde047', '#f59e0b', '#ffffff');
      fx.updateAndDraw(ctx);
      applyBlenderLookdevPass(ctx, W, H, { keyX: 250, shaftCol: 'rgba(251,191,36,0.09)', t: isReducedMotion() ? 0 : performance.now() * 0.001 });
    }
    if (!_glStage) state.rafs.push(requestAnimationFrame(loop));
  }

  // =========================================================================
  // 10. KHỦNG LONG CYBER 3D — HORIZON RUNNER
  // =========================================================================
  function renderDinoRunner3D(v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'dino_runner', gameName: 'Khủng Long Cyber 3D', icon: '🦖', rewardCoins: 12 });
    const fx = createParticles();
    const dn = { y: 170, vy: 0, score: 0, shield: 1, z: 0, cactusX: 780 };
    v.innerHTML = `
      <div class="space-y-3 max-w-4xl mx-auto min-w-0">
        ${arcadeTopBarHtml('🦖', 'Khủng Long Cyber 3D', `<span>🛡️ <strong id="dn-sh" class="text-emerald-500">1</strong></span><span id="dn-sc" class="text-teal-500">0 PTS</span>`)}
        <div class="tamn-3d-stage"><canvas id="dn-cv" class="tamn-3d-canvas cursor-pointer"></canvas></div>
        <div class="flex justify-center"><button type="button" id="dn-jmp" class="tamn-3d-btn tamn-3d-btn--primary px-6 text-xs font-black">⬆️ NHẢY QUA TINH THỂ (Chạm màn hình)</button></div>
        <div id="dn-q" class="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-4 space-y-2.5 text-center shadow-sm"></div>
      </div>`;
    const cv = document.getElementById('dn-cv'), W = 800, H = 235;
    const _glStage = (window.TamnWebGL3D && typeof window.TamnWebGL3D.mount === 'function') ? window.TamnWebGL3D.mount(cv, 'dino_runner', () => ({ jump: dn.y < 168 ? (1 - Math.max(0, dn.y - 60) / 108) : 0 })) : null;
    if (_glStage && typeof fx !== 'undefined' && fx && typeof fx.burst === 'function') {
      const _origBurst = fx.burst;
      fx.burst = (...a) => { _origBurst(...a); _glStage.trigger('jump'); };
    }
    const ctx = _glStage ? null : setupCanvas(cv, W, H);
    const jump = () => { if (dn.y >= 168) { dn.vy = -11.2; fx.burst(115, 196, '#34d399', 10, 3.8); } };
    cv.onclick = jump;
    document.getElementById('dn-jmp').onclick = jump;
    function renderBoostQ() {
      if (sess.finished) return;
      const w = sess.currentWord();
      const opts = [w, ...getGameDistractors(w, 3)].sort(() => Math.random() - 0.5);
      const box = document.getElementById('dn-q'); if (!box) return;
      box.innerHTML = `
        <div class="text-xs font-extrabold text-emerald-500">⚡ NẠP KHIÊN 3D (${sess.masteredSet.size + 1}/${sess.total}): "${esc(w.word)}"</div>
        <div class="grid sm:grid-cols-2 gap-2 text-left">
          ${opts.map((o, i) => `<button type="button" data-ok="${o.word === w.word ? '1' : '0'}" class="dn-o tamn-3d-btn px-3.5 py-2.5 text-xs font-bold">${i + 1}. ${esc(o.meaning)}</button>`).join('')}
        </div>`;
      box.querySelectorAll('.dn-o').forEach(b => b.onclick = () => {
        playLtWordAudioV18(w.word);
        const ok = b.dataset.ok === '1';
        if (ok) { dn.shield++; dn.score += 50; jump(); fx.ring(116, 196, '#38bdf8', 68); if (typeof addUserGamePts === 'function') addUserGamePts(15); }
        else notify(`✕ "${w.word}" = ${w.meaning}`);
        if (sess.recordResult(w, ok, ok ? 50 : 0).finished) return;
        document.getElementById('dn-sh').textContent = dn.shield;
        renderBoostQ();
      });
    }
    renderBoostQ();
    function loop(now) {
      if (!document.body.contains(cv) || sess.finished) return;
      state.rafs.push(requestAnimationFrame(loop));
      const t = isReducedMotion() ? 0 : now * 0.001;
      if (!isReducedMotion()) {
        dn.z += 0.045;
        dn.y = Math.min(170, dn.y + dn.vy);
        if (dn.y < 170) dn.vy += 0.6; else dn.vy = 0;
        dn.cactusX -= 5.2;
        if (dn.cactusX < -35) { dn.cactusX = W + 20; dn.score += 10; const scEl = document.getElementById('dn-sc'); if (scEl) scEl.textContent = `${dn.score} PTS`; }
        if (Math.abs(dn.cactusX - 114) < 26 && dn.y > 142) { dn.cactusX = W + 20; if (dn.shield > 0) { dn.shield--; const shEl = document.getElementById('dn-sh'); if (shEl) shEl.textContent = dn.shield; fx.burst(116, 165, '#38bdf8', 14, 5); } }
      }
      const sky = ctx.createLinearGradient(0, 0, 0, 152);
      sky.addColorStop(0, '#041222'); sky.addColorStop(0.65, '#0b3446'); sky.addColorStop(1, '#10b981');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 152);
      draw3DSphere(ctx, 640, 130, 38, '#fef9c3', '#34d399', '#065f46', null);
      ctx.fillStyle = '#061a24';
      for (let x = 0; x < W; x += 44) { const bh = 18 + ((x * 13) % 42); ctx.fillRect(x, 152 - bh, 36, bh); }
      drawPerspectiveGrid(ctx, W, H, 152, dn.z, { topCol: '#072a2a', botCol: '#031214', lineCol: 'rgba(16,185,129,0.34)', glowCol: 'rgba(52,211,153,0.55)' });

      // 3D Mecha-Dino
      const legBob = dn.y >= 168 ? Math.sin(t * 16) * 4 : 0;
      ctx.fillStyle = 'rgba(2,6,23,0.48)'; ctx.beginPath(); ctx.ellipse(118, 200, 30, 8, 0, 0, 6.28); ctx.fill();
      draw3DBox(ctx, 98, dn.y - 12, 28, 28, 12, '#6ee7b7', '#10b981', '#065f46', 'rgba(255,255,255,0.35)');
      draw3DBox(ctx, 114, dn.y - 30, 24, 18, 10, '#a7f3d0', '#34d399', '#047857', 'rgba(255,255,255,0.45)');
      ctx.fillStyle = '#0f172a'; ctx.fillRect(102, dn.y + 16, 8, 10 + legBob); ctx.fillRect(114, dn.y + 16, 8, 10 - legBob);
      if (dn.shield > 0) {
        draw3DSphere(ctx, 120, dn.y - 4, 42, 'rgba(186,230,253,0.22)', 'rgba(56,189,248,0.1)', 'rgba(14,165,233,0.08)', 'rgba(56,189,248,0.8)');
      }
      // 3D crystal hazard
      draw3DBox(ctx, dn.cactusX, 152, 18, 42, 10, '#fda4af', '#e11d48', '#881337', 'rgba(255,255,255,0.35)');
      fx.updateAndDraw(ctx);
      applyBlenderLookdevPass(ctx, W, H, { keyX: 480, shaftCol: 'rgba(52,211,153,0.11)', t });
    }
    if (!_glStage) state.rafs.push(requestAnimationFrame(loop));
  }

  window.ARCADE_3D_RENDERERS_V24 = {
    silksong: renderSilksong3D,
    archery: renderArchery3D,
    shadow: renderShadowFight3D,
    galaxy_shooter: renderGalaxyShooter3D,
    f1_racer: renderF1Racer3D,
    deep_fishing: renderDeepFishing3D,
    wizard_td: renderWizardTd3D,
    bubble_pop: renderBubblePop3D,
    brick_breaker: renderBrickBreaker3D,
    dino_runner: renderDinoRunner3D
  };

  window.renderSilksongHD = renderSilksong3D;
  window.renderArcheryHD = renderArchery3D;
  window.renderShadowFightHD = renderShadowFight3D;
  window.renderGalaxyShooter = renderGalaxyShooter3D;
  window.renderF1Racer = renderF1Racer3D;
  window.renderDeepFishing = renderDeepFishing3D;
  window.renderWizardTd = renderWizardTd3D;
  window.renderBubblePop = renderBubblePop3D;
  window.renderBrickBreaker = renderBrickBreaker3D;
  window.renderDinoRunner = renderDinoRunner3D;

  const _origDispatch = window.dispatchArcadeRouteV13;
  if (typeof _origDispatch === 'function') {
    window.dispatchArcadeRouteV13 = function (nav, v) {
      const r3d = window.ARCADE_3D_RENDERERS_V24[nav];
      if (r3d) { r3d(v); return true; }
      return _origDispatch(nav, v);
    };
  }
})();
