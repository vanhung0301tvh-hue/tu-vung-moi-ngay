/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v25.6 — 5 GAME 3D STYLIZED CHỦ LỰC & ROGUELIKE
 * 1. boss_duel       — ⚔️ Đấu Boss Kiếm Khí 3D (Action / Parry Bullet-Time)
 * 2. hippo_survivors — 🦛 Hà Mã Sinh Tồn 3D (Top-down 3/4 Horde Survival)
 * 3. sky_citadel     — 🏰 Pháo Đài Mây 3D (Real Tower Defense on 6 3D pads)
 * 4. skyway_dash     — ✈️ Đường Đua Tầng Mây 3D (3-Lane Skybridge Runner)
 * 5. arcane_deck     — 🃏 Đấu Thẻ Bài 3D (Turn-based Tactical Deckbuilder)
 *
 * Uses window.TamnStylized3D (MeshToonMaterial + outlines + sky domes + clouds
 * + WebAudio SFX + Hit-stop + Shake + Bullet-Time + Roguelike Picker).
 * ========================================================================== */

(function () {
  const S3D = () => window.TamnStylized3D;
  const SFX = () => window.TamnGameSfx || {
    slash() {}, parry() {}, hit() {}, crit() {}, shoot() {}, tower() {},
    coin() {}, card() {}, levelup() {}, bossRoar() {}, victory() {}, defeat() {},
    hurt() {}, jump() {}, swoosh() {}
  };
  const esc = (s) => typeof window.escapeHtml === 'function'
    ? window.escapeHtml(s)
    : String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function getStartHp(sess) {
    const t = (sess && sess.survival && sess.survival.tier) || 'captain';
    return t === 'rookie' ? 6 : t === 'nightmare' ? 3 : 4;
  }

  function finishRun(sess, victory, wave, score, onLoseReason) {
    if (!sess || sess.finished) return;
    if (victory) {
      SFX().victory();
      if (sess.endless && typeof sess.finishEndless === 'function') {
        sess.finishEndless(wave, score);
      } else {
        sess.finishVictory();
      }
    } else {
      SFX().defeat();
      if (sess.endless && typeof sess.finishEndless === 'function') {
        sess.finishEndless(wave, score);
      } else {
        sess.triggerGameOver(onLoseReason || 'Đã hết HP trong trận đấu!');
      }
    }
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function bindKeys(targetEl, handler) {
    const fn = (e) => {
      if (!document.body.contains(targetEl)) {
        window.removeEventListener('keydown', fn);
        return;
      }
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
      handler(e);
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }

  // =========================================================================
  // GAME 1: ⚔️ ĐẤU BOSS KIẾM KHÍ 3D (Monument Sunset Sky Arena)
  // =========================================================================
  function renderBossDuel3D(v) {
    const s3 = S3D();
    const sess = window.GameBatchV18.start(v, {
      gameId: 'boss_duel',
      gameName: 'Đấu Boss Kiếm Khí 3D',
      icon: '⚔️',
      rewardCoins: 24,
      customCombatLoop: true
    });
    const maxHp = getStartHp(sess);
    const goal = s3.makeWaveGoal(sess);
    const st = {
      hp: maxHp,
      maxHp,
      shield: 1,
      score: 0,
      phase: 1,
      bossMaxHp: 120,
      bossHp: 120,
      px: -3.2,
      pz: 0.4,
      vx: 0,
      vz: 0,
      bx: 3.1,
      bz: 0,
      atkCd: 0,
      dashCd: 0,
      dashTimer: 0,
      slashAnim: 0,
      combo: 0,
      charge: 0,
      telegraph: 0,
      telegraphMax: 2.3,
      bossCd: 2.2,
      bossHitFlash: 0,
      paused: false,
      bulletActive: false,
      bulletTimer: 0,
      bulletWord: null,
      bulletOpts: [],
      dmgMult: 1.0,
      bulletBonusSec: 0,
      vampiric: false,
      waveSword: false,
      joyX: 0,
      joyY: 0,
      keys: {}
    };

    const UPGRADES = [
      { id: 'fire', icon: '🔥', tag: 'ATK', badgeBg: '#fee2e2', badgeFg: '#be123c', name: 'Kiếm Lửa', desc: '+45% sát thương mọi đòn chém & Parry.' },
      { id: 'vamp', icon: '💚', tag: 'HỒI', badgeBg: '#dcfce7', badgeFg: '#15803d', name: 'Hút Máu Ánh Sáng', desc: 'Hồi ngay +1 HP & hồi thêm khi Parry chuẩn.' },
      { id: 'time', icon: '⏳', tag: 'TIME', badgeBg: '#e0f2fe', badgeFg: '#0369a1', name: 'Ngưng Đọng Thời Gian', desc: '+2 giây làm chậm Bullet-Time khi Parry.' },
      { id: 'wave', icon: '⚡', tag: 'RANGE', badgeBg: '#fef3c7', badgeFg: '#b45309', name: 'Sóng Kiếm Xuyên Không', desc: 'Chém xa toàn sân và +20% tốc độ nạp Ấn Chú.' },
      { id: 'aegis', icon: '🛡️', tag: 'DEF', badgeBg: '#e0e7ff', badgeFg: '#3730a3', name: 'Giáp Thánh Bầu Trời', desc: 'Nhận ngay +2 Khiên chặn đòn Boss.' }
    ];

    v.innerHTML = `
      <div class="space-y-2.5 max-w-5xl mx-auto min-w-0">
        ${s3.hudBarHtml('⚔️', 'Đấu Boss Kiếm Khí 3D', `
          <span id="bd-hp" class="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700">❤️ ${st.hp}/${st.maxHp}</span>
          <span id="bd-sh" class="px-2.5 py-1 rounded-full bg-sky-100 text-sky-700">🛡️ ${st.shield}</span>
          <span id="bd-ph" class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">Phase ${st.phase}</span>
          <span id="bd-sc" class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">0 PTS</span>
        `, { endless: sess.endless })}
        <div id="bd-mount"></div>
        <div class="grid grid-cols-3 gap-2">
          <button type="button" id="bd-slash" class="tamn-action-pad bg-rose-500 hover:bg-rose-600 text-white">⚔️ CHÉM<span class="hidden sm:inline text-[10px] opacity-90"> [J / Space]</span></button>
          <button type="button" id="bd-parry" class="tamn-action-pad bg-amber-500 hover:bg-amber-600 text-slate-950">🛡️ PARRY TỪ VỰNG<span class="hidden sm:inline text-[10px] opacity-85"> [K]</span></button>
          <button type="button" id="bd-dash" class="tamn-action-pad bg-sky-500 hover:bg-sky-600 text-white">💨 NÉ ĐÒN<span class="hidden sm:inline text-[10px] opacity-90"> [L / Shift]</span></button>
        </div>
        <div class="text-center text-[11px] font-bold text-[var(--color-text-secondary)]">
          Di chuyển bằng <strong>Joystick trái</strong> hoặc <strong>WASD / Phím mũi tên</strong> • Chém nạp thanh Ấn Chú hoặc nhấn <strong>PARRY</strong> khi Boss hiện vòng vàng!
        </div>
      </div>`;

    const stage = s3.create3DStage(document.getElementById('bd-mount'), {
      gameId: 'boss_duel',
      bgGradient: 'linear-gradient(180deg,#f97316 0%,#fdba74 45%,#fef3c7 100%)',
      fov: 44
    });

    let hero = null, boss = null, clouds = null, teleRing = null, slashRing = null;
    if (stage.useWebGL) {
      stage.scene.background = new THREE.Color(0xfdba74);
      stage.scene.fog = new THREE.Fog(0xfed7aa, 26, 72);
      stage.scene.add(s3.makeSkyDome('#38bdf8', '#fb923c', '#fef3c7', 0xfef08a));
      s3.addStylizedLights(stage.scene, { sky: 0xfff7ed, ground: 0xfdba74, keyCol: 0xffffff, keyInt: 1.15, rimCol: 0xf97316, rimInt: 0.5 });
      clouds = s3.spawnFluffyClouds(stage.scene, 10, { yMin: 6.5, yMax: 13.5, cloudShadow: 0xfed7aa });

      // Floating Sun Temple cliff island
      const floorTex = s3.makeSunTempleFloorTex();
      const island = s3.makeFloatingCliffIsland(7.4, s3.toonMat(0xffffff, { map: floorTex }), 0xc2410c, 0x9a3412);
      stage.scene.add(island);

      // Ornate Sun Temple arch pillars + top lintel behind arena
      for (const sx of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.4, 0.95), s3.toonMat(0xffedd5));
        pillar.position.set(sx * 5.6, 2.7, -4.4);
        s3.addOutline(pillar, 1.04, 0x7c2d12);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.45, 1.45), s3.toonMat(0xe11d48));
        cap.position.set(sx * 5.6, 5.5, -4.4);
        s3.addOutline(cap, 1.04, 0x450a0a);
        const backP = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 4.4, 10), s3.toonMat(0xfed7aa));
        backP.position.set(sx * 3.1, 2.2, -5.6);
        s3.addOutline(backP, 1.05, 0x9a3412);
        stage.scene.add(pillar, cap, backP);
      }
      const archBeam = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.48, 0.72), s3.toonMat(0xfbbf24));
      archBeam.position.set(0, 4.55, -5.6);
      s3.addOutline(archBeam, 1.04, 0x78350f);
      stage.scene.add(archBeam);

      // Telegraph danger ring on floor
      teleRing = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 2.9, 32),
        new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0, side: THREE.DoubleSide })
      );
      teleRing.rotation.x = -Math.PI / 2;
      teleRing.position.y = 0.06;
      stage.scene.add(teleRing);

      slashRing = new THREE.Mesh(
        new THREE.RingGeometry(1.0, 1.4, 24),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0, side: THREE.DoubleSide })
      );
      slashRing.rotation.x = -Math.PI / 2;
      slashRing.position.y = 0.09;
      stage.scene.add(slashRing);

      hero = s3.makeHippoHero('knight');
      hero.position.set(st.px, 0, st.pz);
      stage.scene.add(hero);

      boss = s3.makeStylizedBoss('emperor');
      boss.position.set(st.bx, 0, st.bz);
      stage.scene.add(boss);

      stage.setCamera(0, 7.6, 14.5, 0, 1.4, -0.4);
    }

    // Touch controls overlay layer
    const uiLayer = document.createElement('div');
    uiLayer.className = 'tamn-hud-layer';
    stage.overlay.appendChild(uiLayer);

    const bossBar = document.createElement('div');
    bossBar.className = 'tamn-boss-bar';
    stage.overlay.appendChild(bossBar);

    const sealsLayer = document.createElement('div');
    sealsLayer.className = 'tamn-projected-layer';
    stage.overlay.appendChild(sealsLayer);

    const joy = s3.renderTouchJoystick(stage.overlay, (jx, jy) => {
      st.joyX = jx;
      st.joyY = jy;
    });

    function syncHud() {
      const e = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
      e('bd-hp', `❤️ ${st.hp}/${st.maxHp}`);
      e('bd-sh', `🛡️ ${st.shield}`);
      e('bd-ph', `Phase ${st.phase}`);
      e('bd-sc', `${st.score} PTS`);
      const pct = Math.max(0, Math.min(100, (st.bossHp / st.bossMaxHp) * 100));
      bossBar.innerHTML = `
        <div class="flex justify-between text-[11px] font-black text-white drop-shadow mb-0.5">
          <span>👑 Đại Tướng Thiên Lôi • Phase ${st.phase}</span>
          <span>${Math.max(0, Math.round(st.bossHp))}/${st.bossMaxHp} HP</span>
        </div>
        <div class="h-2.5 rounded-full bg-slate-900/60 overflow-hidden border border-white/40">
          <div class="h-full transition-all duration-150" style="width:${pct}%;background:linear-gradient(90deg,#fb7185,#fbbf24);"></div>
        </div>
        <div class="flex justify-between items-center mt-1 text-[10px] font-extrabold text-amber-100">
          <span>⚡ Ấn Chú Parry: ${Math.min(100, Math.round(st.charge))}%</span>
          <span>${st.telegraph > 0 ? '🟡 BOSS TỤ CHIÊU — BẤM PARRY!' : `Đã giải ${sess.masteredSet.size}/${goal.total} từ`}</span>
        </div>`;
    }

    function takeDamage(dmg) {
      if (st.dashTimer > 0) return;
      if (st.shield > 0) {
        st.shield--;
        SFX().parry();
        s3.showFloatBadge(stage.overlay, '🛡️ KHIÊN CHẮN ĐÒN!', '#0284c7');
        stage.shake(0.28, 0.16);
        syncHud();
        return;
      }
      st.hp = Math.max(0, st.hp - dmg);
      st.combo = 0;
      SFX().hurt();
      stage.shake(0.55, 0.25);
      s3.showFloatBadge(stage.overlay, `💔 -${dmg} HP!`, '#e11d48');
      syncHud();
      if (st.hp <= 0) {
        finishRun(sess, false, st.phase, st.score, 'Bị Đại Tướng Thiên Lôi hạ gục!');
      }
    }

    function damageBoss(dmg, isCrit) {
      const actual = Math.round(dmg * st.dmgMult);
      st.bossHp = Math.max(0, st.bossHp - actual);
      st.bossHitFlash = 0.18;
      st.score += actual * (isCrit ? 3 : 2);
      if (stage.useWebGL && stage.vfx) {
        stage.vfx.burst(st.bx, 1.8, st.bz, isCrit ? 0xfde047 : 0xfb7185, isCrit ? 22 : 10);
        if (isCrit) stage.vfx.ring(st.bx, 0.3, st.bz, 0xfde047, 4.2);
      }
      if (isCrit) {
        SFX().crit();
        stage.hitStop(75);
        stage.shake(0.65, 0.28);
        s3.showFloatBadge(stage.overlay, `⚡ PARRY CRIT -${actual}!`, '#d97706');
      } else {
        SFX().hit();
        stage.shake(0.18, 0.12);
        s3.showFloatBadge(stage.overlay, `-${actual}`, '#f43f5e');
      }
      syncHud();

      if (st.bossHp <= 0) {
        if (sess.endless || st.phase < 3) {
          advancePhase();
        } else {
          if (typeof addUserGamePts === 'function') addUserGamePts(120);
          finishRun(sess, true, st.phase, st.score);
        }
      }
    }

    function applyUpgrade(u) {
      if (u.id === 'fire') st.dmgMult += 0.45;
      else if (u.id === 'vamp') { st.vampiric = true; st.hp = Math.min(st.maxHp, st.hp + 1); }
      else if (u.id === 'time') st.bulletBonusSec += 2;
      else if (u.id === 'wave') st.waveSword = true;
      else if (u.id === 'aegis') st.shield += 2;
      st.paused = false;
      syncHud();
      s3.showFloatBadge(stage.overlay, `✨ ${u.name}!`, '#059669');
    }

    function advancePhase() {
      st.phase++;
      st.bossMaxHp = Math.round(120 + (st.phase - 1) * 55);
      st.bossHp = st.bossMaxHp;
      st.telegraph = 0;
      st.bossCd = 2.0;
      SFX().bossRoar();
      if (boss) {
        const nextCol = st.phase % 2 === 0 ? 0xf97316 : 0xe11d48;
        boss.userData.bodyMat.color.setHex(nextCol);
        boss.userData.core.scale.setScalar(1.0 + Math.min(0.28, (st.phase - 1) * 0.1));
      }
      st.paused = true;
      s3.showRoguelikePicker(
        stage.stageEl,
        `Hạ Phase ${st.phase - 1}! Chọn 1 Thẻ Roguelike`,
        `Boss bước vào Phase ${st.phase} mạnh hơn — chọn buff để phản công!`,
        UPGRADES,
        applyUpgrade
      );
      syncHud();
    }

    function openParryBulletTime() {
      if (st.paused || st.bulletActive || sess.finished) return;
      const w = sess.currentWord();
      st.bulletWord = w;
      st.bulletOpts = s3.getOptionsForWord(w, 3);
      st.bulletActive = true;
      st.bulletTimer = 4.5 + st.bulletBonusSec;
      stage.setBulletTime(true, 0.25);
      s3.playWordVoice(w.word);
      SFX().swoosh();
      renderBulletSeals();
    }

    function resolveParry(wordObj) {
      if (!st.bulletActive) return;
      const target = st.bulletWord;
      const ok = wordObj && target && wordObj.word === target.word;
      st.bulletActive = false;
      stage.setBulletTime(false);
      sealsLayer.innerHTML = '';
      st.charge = 0;
      st.telegraph = 0;
      st.bossCd = 2.6;
      const res = sess.recordResult(target, ok, ok ? 90 : 0);
      if (ok) {
        st.combo++;
        if (st.vampiric && st.hp < st.maxHp) st.hp++;
        if (typeof addUserGamePts === 'function') addUserGamePts(30);
        damageBoss(46 + st.combo * 8, true);
      } else {
        s3.showFloatBadge(stage.overlay, `✕ "${target.word}" = ${target.meaning}`, '#be123c');
        takeDamage(1);
      }
      if (res && res.finished) return;
      syncHud();
    }

    function renderBulletSeals() {
      if (!st.bulletActive || !st.bulletWord) { sealsLayer.innerHTML = ''; return; }
      sealsLayer.innerHTML = `
        <div class="tamn-bt-prompt">
          <div class="text-[10px] font-black uppercase tracking-wider text-amber-300">⏳ BULLET-TIME PARRY (${st.bulletTimer.toFixed(1)}s)</div>
          <div class="text-sm sm:text-base font-black text-white">Chọn nghĩa đúng của <span class="text-amber-300 font-mono">${esc(st.bulletWord.word)}</span></div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
            ${st.bulletOpts.map((o, i) => `
              <button type="button" data-si="${i}" class="bd-seal tamn-bt-btn cursor-pointer">
                <span class="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-[10px] mr-1">${i + 1}</span>
                <span>${esc(o.meaning)}</span>
              </button>
            `).join('')}
          </div>
        </div>`;
      sealsLayer.querySelectorAll('.bd-seal').forEach(b => {
        b.onclick = () => resolveParry(st.bulletOpts[Number(b.dataset.si)]);
      });
    }

    function doSlash() {
      if (st.paused || st.bulletActive || st.atkCd > 0 || sess.finished) return;
      st.atkCd = 0.28;
      st.slashAnim = 0.22;
      SFX().slash();
      if (stage.useWebGL && stage.vfx) {
        const ang = Math.atan2(st.bx - st.px, st.bz - st.pz);
        stage.vfx.slashArc((st.px + st.bx) * 0.45, 1.3, (st.pz + st.bz) * 0.45, st.waveSword ? 0x38bdf8 : 0xfde047, ang);
      }
      const dist = Math.hypot(st.bx - st.px, st.bz - st.pz);
      const reach = st.waveSword ? 8.5 : 4.2;
      if (dist <= reach) {
        st.charge = Math.min(100, st.charge + (st.waveSword ? 36 : 28));
        damageBoss(14, false);
        if (st.charge >= 100) openParryBulletTime();
      } else {
        s3.showFloatBadge(stage.overlay, '💨 Tiến gần Boss để chém!', '#0369a1');
      }
    }

    function doDash() {
      if (st.paused || st.dashCd > 0 || sess.finished) return;
      st.dashCd = 0.9;
      st.dashTimer = 0.28;
      SFX().swoosh();
      const dx = st.joyX || ((st.keys['ArrowRight'] || st.keys['KeyD'] ? 1 : 0) - (st.keys['ArrowLeft'] || st.keys['KeyA'] ? 1 : 0)) || -1;
      const dz = st.joyY || ((st.keys['ArrowDown'] || st.keys['KeyS'] ? 1 : 0) - (st.keys['ArrowUp'] || st.keys['KeyW'] ? 1 : 0));
      const d = Math.hypot(dx, dz) || 1;
      st.px = clamp(st.px + (dx / d) * 2.6, -5.8, 5.8);
      st.pz = clamp(st.pz + (dz / d) * 2.2, -4.6, 4.6);
      if (stage.useWebGL && stage.vfx) stage.vfx.ring(st.px, 0.2, st.pz, 0x38bdf8, 2.1);
    }

    document.getElementById('bd-slash').onclick = doSlash;
    document.getElementById('bd-parry').onclick = openParryBulletTime;
    document.getElementById('bd-dash').onclick = doDash;

    bindKeys(stage.stageEl, (e) => {
      st.keys[e.code] = true;
      if (st.bulletActive) {
        if (e.key === '1' || e.key === '2' || e.key === '3') resolveParry(st.bulletOpts[Number(e.key) - 1]);
        return;
      }
      if (e.code === 'Space' || e.code === 'KeyJ') { e.preventDefault(); doSlash(); }
      else if (e.code === 'KeyK') openParryBulletTime();
      else if (e.code === 'KeyL' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') doDash();
    });
    const onUp = (e) => { if (!document.body.contains(stage.stageEl)) { window.removeEventListener('keyup', onUp); return; } st.keys[e.code] = false; };
    window.addEventListener('keyup', onUp);

    syncHud();

    stage.start((dt, rawDt, t) => {
      if (sess.finished) return;
      if (clouds) clouds.update(dt);
      if (st.paused) return;

      if (st.atkCd > 0) st.atkCd = Math.max(0, st.atkCd - rawDt);
      if (st.dashCd > 0) st.dashCd = Math.max(0, st.dashCd - rawDt);
      if (st.dashTimer > 0) st.dashTimer = Math.max(0, st.dashTimer - rawDt);
      if (st.slashAnim > 0) st.slashAnim = Math.max(0, st.slashAnim - rawDt);
      if (st.bossHitFlash > 0) st.bossHitFlash = Math.max(0, st.bossHitFlash - rawDt);

      if (st.bulletActive) {
        st.bulletTimer -= rawDt;
        const tm = sealsLayer.querySelector('.text-amber-300');
        if (tm) tm.textContent = `⏳ BULLET-TIME PARRY (${Math.max(0, st.bulletTimer).toFixed(1)}s)`;
        if (st.bulletTimer <= 0) resolveParry(null);
      }

      // Hero movement
      const ix = clamp(st.joyX + (st.keys['ArrowRight'] || st.keys['KeyD'] ? 1 : 0) - (st.keys['ArrowLeft'] || st.keys['KeyA'] ? 1 : 0), -1, 1);
      const iz = clamp(st.joyY + (st.keys['ArrowDown'] || st.keys['KeyS'] ? 1 : 0) - (st.keys['ArrowUp'] || st.keys['KeyW'] ? 1 : 0), -1, 1);
      const spd = 6.2;
      st.px = clamp(st.px + ix * spd * dt, -5.8, 5.8);
      st.pz = clamp(st.pz + iz * spd * dt, -4.6, 4.6);

      // Boss AI + telegraph ring
      const speed = 1.65 + (st.phase - 1) * 0.45;
      const toX = st.px - st.bx;
      const toZ = st.pz - st.bz;
      const d = Math.hypot(toX, toZ) || 1;
      if (st.telegraph > 0) {
        st.telegraph -= dt;
        if (st.telegraph <= 0 && !st.bulletActive) {
          if (d < 3.1) takeDamage(1);
          st.bossCd = Math.max(1.4, 2.5 - st.phase * 0.25);
        }
      } else {
        if (d > 2.5) {
          st.bx = clamp(st.bx + (toX / d) * speed * dt, -5.6, 5.6);
          st.bz = clamp(st.bz + (toZ / d) * speed * dt, -4.5, 4.5);
        }
        st.bossCd -= dt;
        if (st.bossCd <= 0) {
          st.telegraph = Math.max(1.6, 2.4 - st.phase * 0.2);
          SFX().bossRoar();
          syncHud();
        }
      }

      if (stage.useWebGL && hero && boss) {
        hero.position.set(st.px, 0, st.pz);
        hero.rotation.y = Math.atan2(st.bx - st.px, st.bz - st.pz);
        const moving = Math.hypot(ix, iz) > 0.1;
        hero.userData.bodyGrp.position.y = moving ? Math.abs(Math.sin(t * 14)) * 0.24 : Math.sin(t * 4) * 0.05;
        hero.userData.weaponPivot.rotation.z = st.slashAnim > 0 ? Math.sin(st.slashAnim * 18) * 1.45 : 0;

        boss.position.set(st.bx, 0, st.bz);
        boss.rotation.y = Math.atan2(st.px - st.bx, st.pz - st.bz);
        boss.userData.core.position.y = Math.sin(t * 3.2) * 0.18 + (st.bossHitFlash > 0 ? 0.12 : 0);
        boss.userData.wingPivotL.rotation.z = Math.sin(t * 4) * 0.16;
        boss.userData.wingPivotR.rotation.z = -Math.sin(t * 4) * 0.16;
        if (boss.userData.weaponPivot) {
          boss.userData.weaponPivot.rotation.x = st.telegraph > 0 ? -1.15 + Math.sin(t * 12) * 0.25 : Math.sin(t * 2.5) * 0.12;
        }
        boss.userData.ring.material.opacity = st.telegraph > 0 ? 0.55 + Math.sin(t * 18) * 0.35 : 0;

        if (teleRing) {
          teleRing.position.set(st.bx, 0.06, st.bz);
          teleRing.material.opacity = st.telegraph > 0 ? 0.38 + Math.sin(t * 16) * 0.22 : 0;
        }
        if (slashRing) {
          slashRing.position.set(st.px, 0.09, st.pz);
          slashRing.material.opacity = st.slashAnim > 0 ? st.slashAnim * 3.5 : 0;
        }
      } else {
        stage.draw2DFallback((ctx, W, H) => {
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, '#38bdf8'); g.addColorStop(0.55, '#fb923c'); g.addColorStop(1, '#fef3c7');
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#ffedd5'; ctx.beginPath(); ctx.ellipse(W / 2, H * 0.62, W * 0.4, H * 0.26, 0, 0, 6.28); ctx.fill();
          ctx.strokeStyle = '#c2410c'; ctx.lineWidth = 4; ctx.stroke();
          const p = stage.projectToDom(st.px, 0, st.pz);
          const b = stage.projectToDom(st.bx, 0, st.bz);
          ctx.fillStyle = '#93c5fd'; ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, 6.28); ctx.fill();
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(b.x, b.y, 38, 0, 6.28); ctx.fill(); ctx.stroke();
        });
      }
    });
  }

  // =========================================================================
  // GAME 2: 🦛 HÀ MÃ SINH TỒN 3D (Bright Floating Sky Island — Horde Survival)
  // =========================================================================
  function renderHippoSurvivors3D(v) {
    const s3 = S3D();
    const sess = window.GameBatchV18.start(v, {
      gameId: 'hippo_survivors',
      gameName: 'Hà Mã Sinh Tồn 3D',
      icon: '🦛',
      rewardCoins: 24,
      customCombatLoop: true
    });
    const maxHp = getStartHp(sess);
    const goal = s3.makeWaveGoal(sess);
    const st = {
      hp: maxHp,
      maxHp,
      wave: 1,
      score: 0,
      exp: 0,
      expNeed: 2,
      px: 0,
      pz: 2.0,
      joyX: 0,
      joyY: 0,
      keys: {},
      paused: false,
      fireCd: 0,
      spawnCd: 0.7,
      hurtCd: 0,
      fireRate: 0.55,
      multiShot: 1,
      moveSpeed: 6.4,
      orbitBlades: 0,
      novaPower: 1,
      enemies: [],
      bullets: [],
      crystals: [],
      targetWord: sess.currentWord(),
      slowMo: false
    };

    const WEAPONS = [
      { id: 'multi', icon: '🚀', tag: 'VŨ KHÍ', badgeBg: '#e0f2fe', badgeFg: '#0369a1', name: 'Tên Lửa Đôi', desc: 'Bắn thêm +1 tia phép tự nhắm quái gần nhất.' },
      { id: 'orbit', icon: '⚡', tag: 'XOAY', badgeBg: '#fef3c7', badgeFg: '#b45309', name: 'Vòng Sét Quanh Thân', desc: 'Thêm 2 lưỡi sét xoay bảo vệ & cắt quái.' },
      { id: 'rapid', icon: '🔥', tag: 'TỐC', badgeBg: '#fee2e2', badgeFg: '#be123c', name: 'Nạp Đạn Siêu Tốc', desc: 'Tốc độ bắn +30% & sát thương cao hơn.' },
      { id: 'boots', icon: '💨', tag: 'DI CHUYỂN', badgeBg: '#dcfce7', badgeFg: '#15803d', name: 'Giày Mây Bay', desc: 'Tăng tốc chạy +22% & hồi ngay +1 HP.' },
      { id: 'nova', icon: '❄️', tag: 'AOE', badgeBg: '#e0e7ff', badgeFg: '#3730a3', name: 'Bão Băng Từ Vựng', desc: 'Tăng bán kính nổ khi ăn đúng tinh thể từ.' }
    ];

    v.innerHTML = `
      <div class="space-y-2.5 max-w-5xl mx-auto min-w-0">
        ${s3.hudBarHtml('🦛', 'Hà Mã Sinh Tồn 3D', `
          <span id="hs-hp" class="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700">❤️ ${st.hp}/${st.maxHp}</span>
          <span id="hs-wv" class="px-2.5 py-1 rounded-full bg-sky-100 text-sky-700">Wave ${st.wave}</span>
          <span id="hs-exp" class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">EXP 0/${st.expNeed}</span>
          <span id="hs-sc" class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">0 PTS</span>
        `, { endless: sess.endless })}
        <div id="hs-target" class="rounded-2xl px-4 py-2 bg-white border border-emerald-200 shadow-sm text-center text-xs sm:text-sm font-black text-slate-900"></div>
        <div id="hs-mount"></div>
        <div class="text-center text-[11px] font-bold text-[var(--color-text-secondary)]">
          Chạy né quái bằng <strong>Joystick trái</strong> hoặc <strong>WASD / Phím mũi tên</strong> • Tự động bắn! Ăn đúng <strong>Tinh Thể Từ Vựng</strong> trên đảo để nổ sóng & lên cấp!
        </div>
      </div>`;

    const stage = s3.create3DStage(document.getElementById('hs-mount'), {
      gameId: 'hippo_survivors',
      bgGradient: 'linear-gradient(180deg,#0ea5e9 0%,#7dd3fc 52%,#bbf7d0 100%)',
      fov: 45
    });

    let hero = null, clouds = null, bladeMeshes = [];
    const enemyGrp = stage.useWebGL ? new THREE.Group() : null;
    const bulletGrp = stage.useWebGL ? new THREE.Group() : null;
    const crystalGrp = stage.useWebGL ? new THREE.Group() : null;

    if (stage.useWebGL) {
      stage.scene.background = new THREE.Color(0x7dd3fc);
      stage.scene.fog = new THREE.Fog(0xbae6fd, 28, 74);
      stage.scene.add(s3.makeSkyDome('#0284c7', '#7dd3fc', '#dcfce7', 0xfef08a));
      s3.addStylizedLights(stage.scene, { sky: 0xf0f9ff, ground: 0x4ade80, keyCol: 0xfffbeb, keyInt: 1.15, rimCol: 0x38bdf8, rimInt: 0.45 });
      clouds = s3.spawnFluffyClouds(stage.scene, 10, { yMin: 6.5, yMax: 13.5, cloudShadow: 0xbae6fd });

      const meadowTex = s3.makeMeadowFloorTex();
      const island = s3.makeFloatingCliffIsland(8.8, s3.toonMat(0xffffff, { map: meadowTex }), 0xb45309, 0x15803d);
      stage.scene.add(island);

      // Stylized 2-tier round trees at island perimeter
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const tx = Math.cos(a) * 7.5;
        const tz = Math.sin(a) * 6.8;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.15, 8), s3.toonMat(0x92400e));
        trunk.position.set(tx, 0.57, tz);
        const leaf1 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 10), s3.toonMat(0x16a34a));
        leaf1.position.set(tx, 1.55, tz);
        s3.addOutline(leaf1, 1.06, 0x14532d);
        const leaf2 = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 10), s3.toonMat(0x4ade80));
        leaf2.position.set(tx + 0.18, 2.22, tz - 0.12);
        s3.addOutline(leaf2, 1.06, 0x166534);
        stage.scene.add(trunk, leaf1, leaf2);
      }

      hero = s3.makeHippoHero('ranger');
      hero.position.set(st.px, 0, st.pz);
      stage.scene.add(hero);
      stage.scene.add(enemyGrp, bulletGrp, crystalGrp);
      stage.setCamera(0, 11.5, 13.8, 0, 0.2, 0.4);
    }

    const labelLayer = document.createElement('div');
    labelLayer.className = 'tamn-projected-layer';
    stage.overlay.appendChild(labelLayer);

    s3.renderTouchJoystick(stage.overlay, (jx, jy) => {
      st.joyX = jx;
      st.joyY = jy;
    });

    function syncHud() {
      const e = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
      e('hs-hp', `❤️ ${st.hp}/${st.maxHp}`);
      e('hs-wv', `Wave ${st.wave}`);
      e('hs-exp', `EXP ${st.exp}/${st.expNeed}`);
      e('hs-sc', `${st.score} PTS`);
      const tg = document.getElementById('hs-target');
      if (tg && st.targetWord) {
        tg.innerHTML = `💎 Tìm tinh thể có nghĩa: <span class="text-emerald-700">"${esc(st.targetWord.meaning)}"</span> <span class="text-[11px] text-slate-500 ml-1">(${sess.masteredSet.size}/${goal.total} từ)</span>`;
      }
    }

    function clearCrystals() {
      st.crystals.forEach(c => { if (c.mesh && crystalGrp) crystalGrp.remove(c.mesh); });
      st.crystals = [];
    }

    function spawnWordCrystals() {
      clearCrystals();
      st.targetWord = sess.currentWord();
      s3.playWordVoice(st.targetWord.word);
      const opts = s3.getOptionsForWord(st.targetWord, 3);
      const spots = [[-4.4, -2.5], [0, -4.4], [4.4, -2.5]];
      opts.forEach((w, idx) => {
        const sp = spots[idx];
        const col = idx === 0 ? 0x0ea5e9 : idx === 1 ? 0xf59e0b : 0xec4899;
        let mesh = null;
        if (stage.useWebGL && crystalGrp) {
          mesh = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.68),
            s3.toonMat(col, { emissive: col, emissiveIntensity: 0.35 })
          );
          s3.addOutline(mesh, 1.09, 0x0f172a);
          mesh.position.set(sp[0], 1.1, sp[1]);
          crystalGrp.add(mesh);
        }
        st.crystals.push({
          w,
          ok: w.word === st.targetWord.word,
          x: sp[0],
          z: sp[1],
          col: idx === 0 ? '#0284c7' : idx === 1 ? '#d97706' : '#db2777',
          mesh
        });
      });
      syncHud();
    }

    function spawnEnemy(isBoss) {
      const ang = Math.random() * Math.PI * 2;
      const rx = Math.cos(ang) * 7.2;
      const rz = Math.sin(ang) * 6.4;
      let mesh = null;
      if (stage.useWebGL && enemyGrp) {
        if (isBoss) {
          mesh = s3.makeStylizedBoss('slime');
          mesh.scale.setScalar(0.9);
        } else {
          mesh = s3.makeCuteEnemy('slime');
        }
        mesh.position.set(rx, 0, rz);
        enemyGrp.add(mesh);
      }
      st.enemies.push({
        x: rx,
        z: rz,
        hp: isBoss ? 140 + st.wave * 30 : 20 + st.wave * 6,
        spd: isBoss ? 1.5 : 1.75 + Math.min(1.4, st.wave * 0.2),
        isBoss: Boolean(isBoss),
        r: isBoss ? 1.4 : 0.65,
        mesh
      });
    }

    function fireAuto() {
      if (!st.enemies.length) return;
      let nearest = st.enemies[0];
      let best = Infinity;
      st.enemies.forEach(en => {
        const d = Math.hypot(en.x - st.px, en.z - st.pz);
        if (d < best) { best = d; nearest = en; }
      });
      const baseAng = Math.atan2(nearest.x - st.px, nearest.z - st.pz);
      for (let i = 0; i < st.multiShot; i++) {
        const off = (i - (st.multiShot - 1) / 2) * 0.24;
        const a = baseAng + off;
        let mesh = null;
        if (stage.useWebGL && bulletGrp) {
          mesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
          mesh.position.set(st.px, 0.9, st.pz);
          bulletGrp.add(mesh);
        }
        st.bullets.push({ x: st.px, z: st.pz, vx: Math.sin(a) * 14, vz: Math.cos(a) * 14, life: 1.2, mesh });
      }
      SFX().shoot();
    }

    function applyWeapon(u) {
      if (u.id === 'multi') st.multiShot = Math.min(5, st.multiShot + 1);
      else if (u.id === 'orbit') {
        st.orbitBlades += 2;
        if (stage.useWebGL && hero) {
          bladeMeshes.forEach(m => stage.scene.remove(m));
          bladeMeshes = [];
          for (let i = 0; i < st.orbitBlades; i++) {
            const bm = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), s3.toonMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.7 }));
            stage.scene.add(bm);
            bladeMeshes.push(bm);
          }
        }
      } else if (u.id === 'rapid') st.fireRate = Math.max(0.18, st.fireRate * 0.7);
      else if (u.id === 'boots') { st.moveSpeed += 1.4; st.hp = Math.min(st.maxHp, st.hp + 1); }
      else if (u.id === 'nova') st.novaPower += 0.5;
      st.paused = false;
      syncHud();
      s3.showFloatBadge(stage.overlay, `✨ ${u.name}!`, '#059669');
    }

    function collectCrystal(c) {
      const res = sess.recordResult(st.targetWord, c.ok, c.ok ? 65 : 0);
      if (c.ok) {
        SFX().crit();
        stage.hitStop(50);
        stage.shake(0.45, 0.22);
        st.score += 80;
        st.exp++;
        if (typeof addUserGamePts === 'function') addUserGamePts(22);
        if (stage.useWebGL && stage.vfx) stage.vfx.ring(c.x, 0.3, c.z, 0x38bdf8, 4.5 * st.novaPower);
        s3.showFloatBadge(stage.overlay, `💥 SÓNG TỪ VỰNG! "${c.w.word}"`, '#0284c7');
        // Knock back & damage nearby enemies
        for (let i = st.enemies.length - 1; i >= 0; i--) {
          const en = st.enemies[i];
          if (Math.hypot(en.x - st.px, en.z - st.pz) < 5.5 * st.novaPower) {
            en.hp -= 55 * st.novaPower;
            if (en.hp <= 0) {
              if (en.mesh && enemyGrp) enemyGrp.remove(en.mesh);
              st.enemies.splice(i, 1);
              st.score += en.isBoss ? 250 : 25;
            }
          }
        }
        if (res && res.finished) return;
        const n = sess.masteredSet.size;
        if (n >= goal.wave2End && st.wave < 3) { st.wave = 3; spawnEnemy(true); SFX().bossRoar(); }
        else if (n >= goal.wave1End && st.wave < 2) st.wave = 2;

        if (st.exp >= st.expNeed) {
          st.exp = 0;
          st.expNeed = Math.min(4, st.expNeed + 1);
          st.paused = true;
          s3.showRoguelikePicker(stage.stageEl, `Lên Cấp Wave ${st.wave}!`, 'Chọn 1 Vũ Khí Roguelike cho Bé Hà Mã:', WEAPONS, applyWeapon);
        }
        spawnWordCrystals();
      } else {
        SFX().hurt();
        st.hp = Math.max(0, st.hp - 1);
        stage.shake(0.5, 0.25);
        s3.showFloatBadge(stage.overlay, `✕ Nhầm! Đáp án là "${st.targetWord.word}"`, '#be123c');
        syncHud();
        if (st.hp <= 0) { finishRun(sess, false, st.wave, st.score, 'Bị đàn Slime hạ gục!'); return; }
        spawnWordCrystals();
      }
      syncHud();
    }

    bindKeys(stage.stageEl, (e) => { st.keys[e.code] = true; });
    const onUp = (e) => { if (!document.body.contains(stage.stageEl)) { window.removeEventListener('keyup', onUp); return; } st.keys[e.code] = false; };
    window.addEventListener('keyup', onUp);

    spawnWordCrystals();
    for (let i = 0; i < 3; i++) spawnEnemy(false);

    stage.start((dt, rawDt, t) => {
      if (sess.finished) return;
      if (clouds) clouds.update(dt);
      if (st.paused) return;

      // Slight Bullet-Time when approaching a vocab crystal
      const nearCrystal = st.crystals.some(c => Math.hypot(c.x - st.px, c.z - st.pz) < 2.2);
      if (nearCrystal !== st.slowMo) {
        st.slowMo = nearCrystal;
        stage.setBulletTime(nearCrystal, 0.45);
      }

      const ix = clamp(st.joyX + (st.keys['ArrowRight'] || st.keys['KeyD'] ? 1 : 0) - (st.keys['ArrowLeft'] || st.keys['KeyA'] ? 1 : 0), -1, 1);
      const iz = clamp(st.joyY + (st.keys['ArrowDown'] || st.keys['KeyS'] ? 1 : 0) - (st.keys['ArrowUp'] || st.keys['KeyW'] ? 1 : 0), -1, 1);
      st.px = clamp(st.px + ix * st.moveSpeed * rawDt, -6.9, 6.9);
      st.pz = clamp(st.pz + iz * st.moveSpeed * rawDt, -6.2, 6.2);

      if (hero) {
        hero.position.set(st.px, 0, st.pz);
        if (Math.hypot(ix, iz) > 0.1) hero.rotation.y = Math.atan2(ix, iz);
        hero.userData.bodyGrp.position.y = Math.hypot(ix, iz) > 0.1 ? Math.abs(Math.sin(t * 14)) * 0.22 : Math.sin(t * 4) * 0.04;
      }

      // Orbit blades damage
      bladeMeshes.forEach((bm, idx) => {
        const a = t * 4 + (idx / bladeMeshes.length) * Math.PI * 2;
        const bx = st.px + Math.cos(a) * 2.1;
        const bz = st.pz + Math.sin(a) * 2.1;
        bm.position.set(bx, 1.0, bz);
        bm.rotation.y += dt * 6;
        for (let i = st.enemies.length - 1; i >= 0; i--) {
          const en = st.enemies[i];
          if (Math.hypot(en.x - bx, en.z - bz) < en.r + 0.5) {
            en.hp -= 35 * dt;
            if (en.hp <= 0) {
              if (en.mesh && enemyGrp) enemyGrp.remove(en.mesh);
              st.enemies.splice(i, 1);
              st.score += 20;
            }
          }
        }
      });

      // Spawner & auto-fire
      st.spawnCd -= dt;
      if (st.spawnCd <= 0 && st.enemies.length < 14) {
        spawnEnemy(false);
        st.spawnCd = Math.max(0.65, 1.9 - st.wave * 0.25);
      }
      st.fireCd -= dt;
      if (st.fireCd <= 0) { fireAuto(); st.fireCd = st.fireRate; }
      if (st.hurtCd > 0) st.hurtCd = Math.max(0, st.hurtCd - rawDt);

      // Update bullets
      for (let i = st.bullets.length - 1; i >= 0; i--) {
        const b = st.bullets[i];
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.life -= dt;
        if (b.mesh) b.mesh.position.set(b.x, 0.9, b.z);
        let hit = false;
        for (let j = st.enemies.length - 1; j >= 0; j--) {
          const en = st.enemies[j];
          if (Math.hypot(en.x - b.x, en.z - b.z) < en.r + 0.35) {
            en.hp -= 16;
            hit = true;
            if (stage.vfx) stage.vfx.burst(b.x, 0.9, b.z, 0xfde047, 5);
            if (en.hp <= 0) {
              if (en.mesh && enemyGrp) enemyGrp.remove(en.mesh);
              st.enemies.splice(j, 1);
              st.score += en.isBoss ? 250 : 20;
              SFX().hit();
              syncHud();
            }
            break;
          }
        }
        if (hit || b.life <= 0) {
          if (b.mesh && bulletGrp) bulletGrp.remove(b.mesh);
          st.bullets.splice(i, 1);
        }
      }

      // Update enemies
      for (let i = st.enemies.length - 1; i >= 0; i--) {
        const en = st.enemies[i];
        const dx = st.px - en.x;
        const dz = st.pz - en.z;
        const d = Math.hypot(dx, dz) || 1;
        en.x += (dx / d) * en.spd * dt;
        en.z += (dz / d) * en.spd * dt;
        if (en.mesh) en.mesh.position.set(en.x, en.isBoss ? 0 : 0.5 + Math.abs(Math.sin(t * 7 + i)) * 0.16, en.z);
        if (d < en.r + 0.55 && st.hurtCd <= 0) {
          st.hurtCd = 0.85;
          st.hp = Math.max(0, st.hp - 1);
          SFX().hurt();
          stage.shake(0.45, 0.22);
          s3.showFloatBadge(stage.overlay, '💔 -1 HP!', '#e11d48');
          syncHud();
          if (st.hp <= 0) { finishRun(sess, false, st.wave, st.score, 'Hết máu trước đàn quái!'); return; }
        }
      }

      // Update & project crystals (persistent DOM buttons — never thrash innerHTML per frame)
      for (let i = 0; i < st.crystals.length; i++) {
        const c = st.crystals[i];
        if (c.mesh) {
          c.mesh.rotation.y = t * 2.2 + i;
          c.mesh.position.y = 1.1 + Math.sin(t * 3 + i) * 0.22;
        }
        if (Math.hypot(c.x - st.px, c.z - st.pz) < 1.15) {
          collectCrystal(c);
          return;
        }
        const p = stage.projectToDom(c.x, 2.2, c.z);
        let btn = labelLayer.querySelector(`button[data-ci="${i}"]`);
        if (!btn) {
          btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.ci = String(i);
          btn.className = 'hs-cry tamn-world-tag';
          btn.onclick = () => {
            const cur = st.crystals[Number(btn.dataset.ci)];
            if (cur) { st.px = cur.x; st.pz = cur.z; collectCrystal(cur); }
          };
          labelLayer.appendChild(btn);
        }
        if (p.visible) {
          btn.style.display = 'inline-block';
          btn.style.left = `${p.x.toFixed(1)}px`;
          btn.style.top = `${p.y.toFixed(1)}px`;
          btn.style.borderColor = c.col;
          btn.style.color = c.col;
          if (btn.textContent !== c.w.word) btn.textContent = c.w.word;
        } else {
          btn.style.display = 'none';
        }
      }

      if (!stage.useWebGL) {
        stage.draw2DFallback((ctx, W, H) => {
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, '#0ea5e9'); g.addColorStop(1, '#bbf7d0');
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.ellipse(W / 2, H * 0.56, W * 0.42, H * 0.34, 0, 0, 6.28); ctx.fill();
          ctx.strokeStyle = '#166534'; ctx.lineWidth = 4; ctx.stroke();
          const hp = stage.projectToDom(st.px, 0, st.pz);
          ctx.fillStyle = '#93c5fd'; ctx.beginPath(); ctx.arc(hp.x, hp.y, 18, 0, 6.28); ctx.fill(); ctx.stroke();
          st.enemies.forEach(en => {
            const ep = stage.projectToDom(en.x, 0, en.z);
            ctx.fillStyle = en.isBoss ? '#be123c' : '#f97316';
            ctx.beginPath(); ctx.arc(ep.x, ep.y, en.isBoss ? 24 : 12, 0, 6.28); ctx.fill();
          });
          st.crystals.forEach(c => {
            const cp = stage.projectToDom(c.x, 0, c.z);
            ctx.fillStyle = c.col;
            ctx.beginPath(); ctx.arc(cp.x, cp.y, 14, 0, 6.28); ctx.fill();
          });
        });
      }
    });
  }

  // =========================================================================
  // GAME 3: 🏰 PHÁO ĐÀI MÂY 3D (Pastel Terraced Tower Defense on 6 3D Pads)
  // =========================================================================
  function renderSkyCitadel3D(v) {
    const s3 = S3D();
    const sess = window.GameBatchV18.start(v, {
      gameId: 'sky_citadel',
      gameName: 'Pháo Đài Mây 3D',
      icon: '🏰',
      rewardCoins: 24,
      customCombatLoop: true
    });
    const goal = s3.makeWaveGoal(sess);
    const PATH = [
      { x: -6.8, z: -2.6 }, { x: -2.6, z: -2.6 }, { x: -2.6, z: 2.0 },
      { x: 2.6, z: 2.0 }, { x: 2.6, z: -1.8 }, { x: 6.4, z: -1.8 }
    ];
    const PADS = [
      { x: -4.8, z: -0.2 }, { x: -0.4, z: -3.2 }, { x: 0.2, z: 0.6 },
      { x: -0.4, z: 3.4 }, { x: 4.5, z: 0.8 }, { x: 4.6, z: -3.4 }
    ];
    const st = {
      castleHp: getStartHp(sess) * 2,
      castleMaxHp: getStartHp(sess) * 2,
      gold: 100,
      score: 0,
      wave: 1,
      mana: 0,
      spawnCd: 0.8,
      paused: false,
      bulletActive: false,
      bulletWord: null,
      bulletOpts: [],
      selectedPad: -1,
      rangeBonus: 0,
      slowBonus: 0,
      goldBonus: 0,
      towers: PADS.map(() => null),
      enemies: [],
      shots: [],
      killed: 0
    };

    const TOWER_TYPES = {
      frost: { id: 'frost', icon: '❄️', name: 'Băng', col: 0x38bdf8, cost: 40, dmg: 12, rate: 0.9, range: 4.4, slow: 0.48 },
      fire: { id: 'fire', icon: '🔥', name: 'Lửa', col: 0xf97316, cost: 50, dmg: 26, rate: 1.15, range: 4.0, aoe: 1.8 },
      bolt: { id: 'bolt', icon: '⚡', name: 'Sét', col: 0xfacc15, cost: 60, dmg: 20, rate: 0.55, range: 5.0 }
    };

    const UPGRADES = [
      { id: 'range', icon: '🎯', tag: 'TẦM', badgeBg: '#e0f2fe', badgeFg: '#0369a1', name: 'Thấu Kính Bầu Trời', desc: '+30% tầm bắn cho mọi tháp.' },
      { id: 'frost', icon: '❄️', tag: 'SLOW', badgeBg: '#cffafe', badgeFg: '#0e7490', name: 'Đóng Băng Sâu', desc: 'Quái bị tháp băng chậm thêm 20%.' },
      { id: 'gold', icon: '🪙', tag: 'GOLD', badgeBg: '#fef3c7', badgeFg: '#b45309', name: 'Mỏ Vàng Đám Mây', desc: '+25 Vàng mỗi lần Rèn Mana & nhận ngay +50 Vàng.' },
      { id: 'heal', icon: '💚', tag: 'THÀNH', badgeBg: '#dcfce7', badgeFg: '#15803d', name: 'Gia Cố Pháo Đài', desc: 'Hồi +3 HP cho Pha Lê Pháo Đài.' }
    ];

    v.innerHTML = `
      <div class="space-y-2.5 max-w-5xl mx-auto min-w-0">
        ${s3.hudBarHtml('🏰', 'Pháo Đài Mây 3D', `
          <span id="sc-hp" class="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700">🏰 ${st.castleHp}</span>
          <span id="sc-g" class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">🪙 ${st.gold}</span>
          <span id="sc-wv" class="px-2.5 py-1 rounded-full bg-sky-100 text-sky-700">Wave ${st.wave}</span>
          <span id="sc-pts" class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">0 PTS</span>
        `, { endless: sess.endless })}
        <div id="sc-mount"></div>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" id="sc-forge" class="tamn-action-pad bg-sky-500 hover:bg-sky-600 text-white">✨ RÈN MANA (+50 🪙)</button>
          <button type="button" id="sc-meteor" class="tamn-action-pad bg-amber-500 hover:bg-amber-600 text-slate-950" disabled>☄️ MƯA SAO BĂNG (<span id="sc-mana">0</span>%)</button>
        </div>
        <div id="sc-buildbar" class="hidden rounded-2xl p-2.5 bg-white border border-sky-200 shadow-sm flex flex-wrap items-center justify-center gap-2 text-xs"></div>
      </div>`;

    const stage = s3.create3DStage(document.getElementById('sc-mount'), {
      gameId: 'sky_citadel',
      bgGradient: 'linear-gradient(180deg,#67e8f9 0%,#a7f3d0 55%,#fef3c7 100%)',
      fov: 44
    });

    let clouds = null, crystalMesh = null;
    const towerGrp = stage.useWebGL ? new THREE.Group() : null;
    const enemyGrp = stage.useWebGL ? new THREE.Group() : null;
    const shotGrp = stage.useWebGL ? new THREE.Group() : null;

    if (stage.useWebGL) {
      stage.scene.background = new THREE.Color(0xbae6fd);
      stage.scene.fog = new THREE.Fog(0xd1fae5, 28, 72);
      stage.scene.add(s3.makeSkyDome('#0ea5e9', '#99f6e4', '#fef3c7', 0xfef08a));
      s3.addStylizedLights(stage.scene, { sky: 0xf0fdfa, ground: 0x99f6e4, keyCol: 0xfffbeb, keyInt: 1.15, rimCol: 0x2dd4bf, rimInt: 0.45 });
      clouds = s3.spawnFluffyClouds(stage.scene, 10, { yMin: 6.5, yMax: 13.5, cloudShadow: 0xbae6fd });

      // 2-tier terraced pastel floating citadel island
      const baseTop = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.72, 10.6), s3.toonMat(0x34d399));
      baseTop.position.y = -0.36;
      s3.addOutline(baseTop, 1.012, 0x065f46);
      const baseCliff = new THREE.Mesh(new THREE.BoxGeometry(15.6, 2.2, 9.2), s3.toonMat(0xd97706));
      baseCliff.position.y = -1.8;
      s3.addOutline(baseCliff, 1.015, 0x78350f);
      const baseSub = new THREE.Mesh(new THREE.BoxGeometry(11.4, 2.0, 6.4), s3.toonMat(0x92400e));
      baseSub.position.y = -3.8;
      stage.scene.add(baseTop, baseCliff, baseSub);

      // Decorative pastel trees around citadel edges
      [[-6.8, 3.3], [-4.8, 3.8], [2.4, -3.9], [6.6, 3.1], [-7.0, -4.1], [2.2, 3.8]].forEach(([tx, tz]) => {
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.85, 8), s3.toonMat(0x92400e));
        tr.position.set(tx, 0.42, tz);
        const lf = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 10), s3.toonMat(0x16a34a));
        lf.position.set(tx, 1.18, tz);
        s3.addOutline(lf, 1.06, 0x14532d);
        stage.scene.add(tr, lf);
      });

      // Spawn portal arch at road start
      const pArchL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.9, 0.38), s3.toonMat(0xf43f5e));
      pArchL.position.set(-7.2, 0.95, -3.5);
      const pArchR = pArchL.clone(); pArchR.position.z = -1.7;
      const pTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 2.3), s3.toonMat(0xfbbf24));
      pTop.position.set(-7.2, 1.98, -2.6);
      stage.scene.add(pArchL, pArchR, pTop);

      // Bordered S-curve sandy stone road
      for (let i = 0; i < PATH.length - 1; i++) {
        const a = PATH[i], b = PATH[i + 1];
        const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2;
        const w = Math.abs(b.x - a.x) + 1.4;
        const d = Math.abs(b.z - a.z) + 1.4;
        const curb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.14, d + 0.24), s3.toonMat(0x0f766e));
        curb.position.set(cx, 0.05, cz);
        const seg = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), s3.toonMat(0xfde68a));
        seg.position.set(cx, 0.09, cz);
        stage.scene.add(curb, seg);
      }

      // 6 Tower pads
      PADS.forEach(pd => {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.98, 0.26, 16), s3.toonMat(0xf0fdfa));
        pad.position.set(pd.x, 0.14, pd.z);
        s3.addOutline(pad, 1.05, 0x0d9488);
        stage.scene.add(pad);
      });

      // 4-Turret Citadel Castle Keep with coral roofs
      const castle = new THREE.Group();
      castle.position.set(6.5, 0, -1.8);
      const keep = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.9, 2.2), s3.toonMat(0xfffbeb));
      keep.position.y = 0.95;
      s3.addOutline(keep, 1.04, 0x78350f);
      castle.add(keep);
      for (const tx of [-1.05, 1.05]) {
        for (const tz of [-1.05, 1.05]) {
          const tur = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 2.35, 10), s3.toonMat(0xfef3c7));
          tur.position.set(tx, 1.18, tz);
          s3.addOutline(tur, 1.05, 0x78350f);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.85, 8), s3.toonMat(0xe11d48));
          roof.position.set(tx, 2.75, tz);
          s3.addOutline(roof, 1.06, 0x450a0a);
          castle.add(tur, roof);
        }
      }
      stage.scene.add(castle);
      crystalMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.68), s3.toonMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.65 }));
      crystalMesh.position.set(6.5, 2.95, -1.8);
      s3.addOutline(crystalMesh, 1.07, 0x0c4a6e);
      stage.scene.add(crystalMesh);

      stage.scene.add(towerGrp, enemyGrp, shotGrp);
      stage.setCamera(0, 12.2, 13.6, 0, 0.2, 0.0);
    }

    const padLayer = document.createElement('div');
    padLayer.className = 'tamn-projected-layer';
    stage.overlay.appendChild(padLayer);
    const btLayer = document.createElement('div');
    btLayer.className = 'tamn-projected-layer';
    stage.overlay.appendChild(btLayer);

    function syncHud() {
      const e = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
      e('sc-hp', `🏰 ${st.castleHp}`);
      e('sc-g', `🪙 ${st.gold}`);
      e('sc-wv', `Wave ${st.wave}`);
      e('sc-pts', `${st.score} PTS`);
      e('sc-mana', `${Math.min(100, Math.round(st.mana))}`);
      const mBtn = document.getElementById('sc-meteor');
      if (mBtn) mBtn.disabled = st.mana < 100;
    }

    function openPadMenu(idx) {
      st.selectedPad = idx;
      const bar = document.getElementById('sc-buildbar');
      if (!bar) return;
      const cur = st.towers[idx];
      bar.classList.remove('hidden');
      if (!cur) {
        bar.innerHTML = `<span class="font-black text-slate-700">Ô trụ #${idx + 1}:</span>` +
          Object.values(TOWER_TYPES).map(t => `<button type="button" data-tid="${t.id}" class="sc-mk min-h-[38px] px-3 rounded-xl font-black cursor-pointer border border-slate-200 bg-sky-50 hover:bg-sky-100 text-slate-900">${t.icon} Tháp ${t.name} (${t.cost}🪙)</button>`).join('') +
          `<button type="button" class="sc-close px-2.5 py-1.5 text-slate-500 font-bold cursor-pointer">Đóng</button>`;
        bar.querySelectorAll('.sc-mk').forEach(b => {
          b.onclick = () => buildTower(idx, b.dataset.tid);
        });
      } else {
        const upCost = 35 * cur.lv;
        bar.innerHTML = `<span class="font-black text-slate-700">${cur.icon} Tháp ${cur.name} Lv.${cur.lv}</span>` +
          (cur.lv < 3 ? `<button type="button" id="sc-up" class="min-h-[38px] px-3 rounded-xl font-black cursor-pointer bg-amber-400 text-slate-950">⬆ Nâng Lv.${cur.lv + 1} (${upCost}🪙)</button>` : `<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-black">TỐI ĐA</span>`) +
          `<button type="button" class="sc-close px-2.5 py-1.5 text-slate-500 font-bold cursor-pointer">Đóng</button>`;
        const up = document.getElementById('sc-up');
        if (up) up.onclick = () => upgradeTower(idx, upCost);
      }
      const cl = bar.querySelector('.sc-close');
      if (cl) cl.onclick = () => { bar.classList.add('hidden'); st.selectedPad = -1; };
    }

    function buildTower(idx, tid) {
      const def = TOWER_TYPES[tid];
      if (!def || st.gold < def.cost) {
        s3.showFloatBadge(stage.overlay, '🪙 Chưa đủ vàng — bấm Rèn Mana!', '#d97706');
        return;
      }
      st.gold -= def.cost;
      let mesh = null;
      if (stage.useWebGL && towerGrp) {
        mesh = new THREE.Group();
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.42, 10), s3.toonMat(0x64748b));
        ped.position.y = 0.24;
        s3.addOutline(ped, 1.06, 0x0f172a);
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.36, 0.52, 1.25, 10),
          s3.toonMat(tid === 'fire' ? 0xfed7aa : tid === 'frost' ? 0xe0f2fe : 0xfef3c7)
        );
        body.position.y = 1.02;
        s3.addOutline(body, 1.06, 0x0f172a);
        let top;
        if (tid === 'frost') {
          top = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.05, 6), s3.toonMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.4 }));
          top.position.y = 2.02;
        } else if (tid === 'fire') {
          top = new THREE.Group();
          top.position.y = 1.85;
          const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), s3.toonMat(0xf97316));
          const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.85, 8), s3.toonMat(0x1e293b));
          barrel.rotation.z = Math.PI / 2;
          barrel.position.set(0.36, 0.1, 0);
          top.add(dome, barrel);
        } else {
          top = new THREE.Group();
          top.position.y = 1.95;
          const coil = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 20), s3.toonMat(0xfacc15));
          coil.rotation.x = Math.PI / 2;
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), s3.toonMat(0xfef08a, { emissive: 0xeab308, emissiveIntensity: 0.65 }));
          top.add(coil, orb);
        }
        s3.addOutline(top.isMesh ? top : top.children[0], 1.07, 0x0f172a);
        mesh.add(ped, body, top);
        mesh.position.set(PADS[idx].x, 0, PADS[idx].z);
        mesh.userData.top = top;
        towerGrp.add(mesh);
      }
      st.towers[idx] = { ...def, lv: 1, cd: 0, mesh };
      SFX().tower();
      if (stage.vfx) stage.vfx.ring(PADS[idx].x, 0.25, PADS[idx].z, def.col, 2.2);
      st.score += 30;
      syncHud();
      openPadMenu(idx);
    }

    function upgradeTower(idx, cost) {
      const tw = st.towers[idx];
      if (!tw || st.gold < cost) { s3.showFloatBadge(stage.overlay, '🪙 Thiếu vàng nâng cấp!', '#d97706'); return; }
      st.gold -= cost;
      tw.lv++;
      tw.dmg = Math.round(tw.dmg * 1.5);
      tw.range += 0.6;
      if (tw.mesh) tw.mesh.scale.setScalar(1 + (tw.lv - 1) * 0.14);
      SFX().levelup();
      syncHud();
      openPadMenu(idx);
    }

    function spawnWaveEnemy(isBoss) {
      let mesh = null;
      if (stage.useWebGL && enemyGrp) {
        mesh = isBoss ? s3.makeStylizedBoss('dragon') : s3.makeCuteEnemy('goblin');
        if (isBoss) mesh.scale.setScalar(0.75);
        mesh.position.set(PATH[0].x, 0, PATH[0].z);
        enemyGrp.add(mesh);
      }
      st.enemies.push({
        seg: 0, x: PATH[0].x, z: PATH[0].z,
        hp: isBoss ? 190 + st.wave * 50 : 32 + st.wave * 14,
        maxHp: isBoss ? 190 + st.wave * 50 : 32 + st.wave * 14,
        spd: isBoss ? 1.15 : 1.5 + st.wave * 0.18,
        slowT: 0, isBoss: Boolean(isBoss), mesh
      });
    }

    function openManaForge() {
      if (st.paused || st.bulletActive || sess.finished) return;
      const w = sess.currentWord();
      st.bulletWord = w;
      st.bulletOpts = s3.getOptionsForWord(w, 3);
      st.bulletActive = true;
      stage.setBulletTime(true, 0.22);
      s3.playWordVoice(w.word);
      btLayer.innerHTML = `
        <div class="tamn-bt-prompt">
          <div class="text-[10px] font-black uppercase text-amber-300">✨ RÈN MANA (Bullet-Time)</div>
          <div class="text-sm font-black text-white">Từ <span class="text-amber-300 font-mono">${esc(w.word)}</span> nghĩa là gì?</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
            ${st.bulletOpts.map((o, i) => `<button type="button" data-mi="${i}" class="sc-mopt tamn-bt-btn cursor-pointer">${esc(o.meaning)}</button>`).join('')}
          </div>
        </div>`;
      btLayer.querySelectorAll('.sc-mopt').forEach(b => {
        b.onclick = () => {
          const picked = st.bulletOpts[Number(b.dataset.mi)];
          const ok = picked && picked.word === w.word;
          st.bulletActive = false;
          stage.setBulletTime(false);
          btLayer.innerHTML = '';
          const res = sess.recordResult(w, ok, ok ? 60 : 0);
          if (ok) {
            const reward = 50 + st.goldBonus;
            st.gold += reward;
            st.mana = Math.min(100, st.mana + 50);
            st.score += 65;
            SFX().coin();
            s3.showFloatBadge(stage.overlay, `✨ +${reward} 🪙 & +50% Mana!`, '#059669');
            if (typeof addUserGamePts === 'function') addUserGamePts(22);
          } else {
            s3.showFloatBadge(stage.overlay, `✕ "${w.word}" = ${w.meaning}`, '#be123c');
          }
          if (res && res.finished) return;
          const n = sess.masteredSet.size;
          if (n >= goal.wave2End && st.wave < 3) {
            st.wave = 3;
            spawnWaveEnemy(true);
            SFX().bossRoar();
            st.paused = true;
            s3.showRoguelikePicker(stage.stageEl, 'Wave Cuối! Boss Rồng Đá Xuất Hiện', 'Chọn buff gia cố Pháo Đài Mây:', UPGRADES, (u) => {
              if (u.id === 'range') st.rangeBonus += 1.2;
              else if (u.id === 'frost') st.slowBonus += 0.2;
              else if (u.id === 'gold') { st.goldBonus += 25; st.gold += 50; }
              else if (u.id === 'heal') st.castleHp = Math.min(st.castleMaxHp, st.castleHp + 3);
              st.paused = false; syncHud();
            });
          } else if (n >= goal.wave1End && st.wave < 2) {
            st.wave = 2;
            st.paused = true;
            s3.showRoguelikePicker(stage.stageEl, 'Vượt Wave 1!', 'Chọn 1 Thẻ Nâng Cấp Tháp:', UPGRADES, (u) => {
              if (u.id === 'range') st.rangeBonus += 1.2;
              else if (u.id === 'frost') st.slowBonus += 0.2;
              else if (u.id === 'gold') { st.goldBonus += 25; st.gold += 50; }
              else if (u.id === 'heal') st.castleHp = Math.min(st.castleMaxHp, st.castleHp + 3);
              st.paused = false; syncHud();
            });
          }
          syncHud();
        };
      });
    }

    document.getElementById('sc-forge').onclick = openManaForge;
    document.getElementById('sc-meteor').onclick = () => {
      if (st.mana < 100) return;
      st.mana = 0;
      SFX().crit();
      stage.shake(0.7, 0.35);
      for (let i = st.enemies.length - 1; i >= 0; i--) {
        const en = st.enemies[i];
        en.hp -= 85;
        if (stage.vfx) stage.vfx.burst(en.x, 0.8, en.z, 0xfbbf24, 12);
        if (en.hp <= 0) {
          if (en.mesh && enemyGrp) enemyGrp.remove(en.mesh);
          st.enemies.splice(i, 1);
          st.gold += 15; st.score += 45;
        }
      }
      s3.showFloatBadge(stage.overlay, '☄️ MƯA SAO BĂNG QUÉT SẠCH!', '#d97706');
      syncHud();
    };

    // Starter tower so battle immediately feels alive
    buildTower(2, 'frost');
    st.gold = 100;
    syncHud();
    const bb = document.getElementById('sc-buildbar');
    if (bb) bb.classList.add('hidden');
    spawnWaveEnemy(false);

    stage.start((dt, rawDt, t) => {
      if (sess.finished) return;
      if (clouds) clouds.update(dt);
      if (crystalMesh) crystalMesh.rotation.y = t * 1.8;
      if (st.paused) return;

      st.spawnCd -= dt;
      if (st.spawnCd <= 0 && st.enemies.length < 10) {
        spawnWaveEnemy(false);
        st.spawnCd = Math.max(1.3, 2.7 - st.wave * 0.3);
      }

      // Move enemies along S path
      for (let i = st.enemies.length - 1; i >= 0; i--) {
        const en = st.enemies[i];
        if (en.slowT > 0) en.slowT = Math.max(0, en.slowT - dt);
        const nxt = PATH[en.seg + 1];
        if (!nxt) {
          st.castleHp = Math.max(0, st.castleHp - (en.isBoss ? 3 : 1));
          if (en.mesh && enemyGrp) enemyGrp.remove(en.mesh);
          st.enemies.splice(i, 1);
          SFX().hurt();
          stage.shake(0.45, 0.22);
          syncHud();
          if (st.castleHp <= 0) { finishRun(sess, false, st.wave, st.score, 'Pha Lê Pháo Đài bị phá hủy!'); return; }
          continue;
        }
        const dx = nxt.x - en.x, dz = nxt.z - en.z;
        const d = Math.hypot(dx, dz) || 1;
        const sp = en.spd * (en.slowT > 0 ? Math.max(0.28, 0.52 - st.slowBonus) : 1);
        en.x += (dx / d) * sp * dt;
        en.z += (dz / d) * sp * dt;
        if (d < 0.25) en.seg++;
        if (en.mesh) en.mesh.position.set(en.x, en.isBoss ? 0 : 0.45 + Math.abs(Math.sin(t * 7 + i)) * 0.1, en.z);
      }

      // Tower shooting
      st.towers.forEach((tw, idx) => {
        if (!tw) return;
        if (tw.mesh && tw.mesh.userData.top) tw.mesh.userData.top.rotation.y = t * 2.5;
        tw.cd -= dt;
        if (tw.cd > 0) return;
        const pd = PADS[idx];
        const target = st.enemies.find(en => Math.hypot(en.x - pd.x, en.z - pd.z) <= tw.range + st.rangeBonus);
        if (!target) return;
        tw.cd = tw.rate;
        let sm = null;
        if (stage.useWebGL && shotGrp) {
          sm = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: tw.col }));
          sm.position.set(pd.x, 1.9, pd.z);
          shotGrp.add(sm);
        }
        st.shots.push({ x: pd.x, y: 1.9, z: pd.z, target, tw, mesh: sm });
      });

      // Shots update
      for (let i = st.shots.length - 1; i >= 0; i--) {
        const sh = st.shots[i];
        if (!st.enemies.includes(sh.target)) {
          if (sh.mesh && shotGrp) shotGrp.remove(sh.mesh);
          st.shots.splice(i, 1);
          continue;
        }
        const dx = sh.target.x - sh.x, dz = sh.target.z - sh.z;
        const d = Math.hypot(dx, dz) || 1;
        sh.x += (dx / d) * 16 * dt;
        sh.z += (dz / d) * 16 * dt;
        sh.y = Math.max(0.6, sh.y - 4 * dt);
        if (sh.mesh) sh.mesh.position.set(sh.x, sh.y, sh.z);
        if (d < 0.45) {
          const hitList = sh.tw.aoe
            ? st.enemies.filter(e => Math.hypot(e.x - sh.target.x, e.z - sh.target.z) <= sh.tw.aoe)
            : [sh.target];
          hitList.forEach(en => {
            en.hp -= sh.tw.dmg;
            if (sh.tw.slow) en.slowT = 2.0;
          });
          if (stage.vfx) stage.vfx.burst(sh.target.x, 0.7, sh.target.z, sh.tw.col, 6);
          for (let j = st.enemies.length - 1; j >= 0; j--) {
            if (st.enemies[j].hp <= 0) {
              const dead = st.enemies[j];
              if (dead.mesh && enemyGrp) enemyGrp.remove(dead.mesh);
              st.enemies.splice(j, 1);
              st.gold += dead.isBoss ? 80 : 12;
              st.score += dead.isBoss ? 250 : 25;
              st.killed++;
              syncHud();
            }
          }
          if (sh.mesh && shotGrp) shotGrp.remove(sh.mesh);
          st.shots.splice(i, 1);
        }
      }

      // Project interactive 3D pad buttons (persistent nodes for reliable taps)
      PADS.forEach((pd, idx) => {
        const p = stage.projectToDom(pd.x, 0.3, pd.z);
        let btn = padLayer.querySelector(`button[data-pi="${idx}"]`);
        if (!btn) {
          btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.pi = String(idx);
          btn.className = 'sc-pad tamn-pad-btn';
          btn.onclick = () => openPadMenu(Number(btn.dataset.pi));
          padLayer.appendChild(btn);
        }
        if (p.visible) {
          const tw = st.towers[idx];
          const txt = tw ? `${tw.icon}L${tw.lv}` : '+';
          btn.style.display = 'inline-flex';
          btn.style.alignItems = 'center';
          btn.style.justifyContent = 'center';
          btn.style.left = `${p.x.toFixed(1)}px`;
          btn.style.top = `${p.y.toFixed(1)}px`;
          if (btn.textContent !== txt) btn.textContent = txt;
        } else {
          btn.style.display = 'none';
        }
      });

      if (!stage.useWebGL) {
        stage.draw2DFallback((ctx, W, H) => {
          ctx.fillStyle = '#a7f3d0'; ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 28; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath();
          PATH.forEach((pt, i) => {
            const p = stage.projectToDom(pt.x, 0, pt.z);
            if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
          st.enemies.forEach(en => {
            const p = stage.projectToDom(en.x, 0, en.z);
            ctx.fillStyle = en.isBoss ? '#be123c' : '#f43f5e';
            ctx.beginPath(); ctx.arc(p.x, p.y, en.isBoss ? 22 : 11, 0, 6.28); ctx.fill();
          });
        });
      }
    });
  }

  // =========================================================================
  // GAME 4: ✈️ ĐƯỜNG ĐUA TẦNG MÂY 3D (Sunny 3-Lane Skybridge Runner)
  // =========================================================================
  function renderSkywayDash3D(v) {
    const s3 = S3D();
    const sess = window.GameBatchV18.start(v, {
      gameId: 'skyway_dash',
      gameName: 'Đường Đua Tầng Mây 3D',
      icon: '✈️',
      rewardCoins: 24,
      customCombatLoop: true
    });
    const maxHp = getStartHp(sess);
    const goal = s3.makeWaveGoal(sess);
    const LANES = [-2.8, 0, 2.8];
    const st = {
      hp: maxHp,
      maxHp,
      shield: 1,
      score: 0,
      wave: 1,
      lane: 1,
      px: 0,
      py: 0,
      vy: 0,
      speed: 14,
      nitro: 0,
      bossHp: 100,
      bossMaxHp: 100,
      paused: false,
      gateZ: -38,
      gateWord: null,
      gateOpts: [],
      gatePassed: false,
      slowActive: false,
      obstacleZ: -20,
      obstacleLane: 0,
      doubleRocket: false,
      magnet: false,
      touchStartX: 0,
      touchStartY: 0
    };

    const UPGRADES = [
      { id: 'rocket', icon: '🚀', tag: 'DMG', badgeBg: '#fee2e2', badgeFg: '#be123c', name: 'Tên Lửa Đôi', desc: '+50% sát thương bắn vào Boss Rồng Mây.' },
      { id: 'shield', icon: '🛡️', tag: 'DEF', badgeBg: '#e0f2fe', badgeFg: '#0369a1', name: 'Khiên Mây Bảo Hộ', desc: 'Nhận ngay +2 Khiên đỡ rào chắn.' },
      { id: 'heal', icon: '💚', tag: 'HP', badgeBg: '#dcfce7', badgeFg: '#15803d', name: 'Sửa Chữa Phi Cơ', desc: 'Hồi ngay +2 HP & tăng Nitro.' },
      { id: 'speed', icon: '⚡', tag: 'SCORE', badgeBg: '#fef3c7', badgeFg: '#b45309', name: 'Động Cơ Siêu Thanh', desc: 'Điểm mỗi cổng từ vựng x1.5!' }
    ];

    v.innerHTML = `
      <div class="space-y-2.5 max-w-5xl mx-auto min-w-0">
        ${s3.hudBarHtml('✈️', 'Đường Đua Tầng Mây 3D', `
          <span id="sw-hp" class="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700">❤️ ${st.hp}/${st.maxHp}</span>
          <span id="sw-sh" class="px-2.5 py-1 rounded-full bg-sky-100 text-sky-700">🛡️ ${st.shield}</span>
          <span id="sw-bs" class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">🐉 Boss ${st.bossHp}%</span>
          <span id="sw-sc" class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">0 PTS</span>
        `, { endless: sess.endless })}
        <div id="sw-target" class="rounded-2xl px-4 py-2 bg-white border border-sky-200 shadow-sm text-center text-xs sm:text-sm font-black text-slate-900"></div>
        <div id="sw-mount"></div>
        <div class="grid grid-cols-3 gap-2">
          <button type="button" id="sw-left" class="tamn-action-pad bg-sky-500 hover:bg-sky-600 text-white">⬅ TRÁI</button>
          <button type="button" id="sw-jump" class="tamn-action-pad bg-amber-500 hover:bg-amber-600 text-slate-950">⬆ NHẢY</button>
          <button type="button" id="sw-right" class="tamn-action-pad bg-sky-500 hover:bg-sky-600 text-white">PHẢI ➡</button>
        </div>
      </div>`;

    const stage = s3.create3DStage(document.getElementById('sw-mount'), {
      gameId: 'skyway_dash',
      bgGradient: 'linear-gradient(180deg,#0284c7 0%,#38bdf8 52%,#fef3c7 100%)',
      fov: 52
    });

    let hero = null, boss = null, clouds = null, floorTex = null, obstacleMesh = null;
    const gateMeshes = [];
    const sideIslands = [];

    if (stage.useWebGL) {
      stage.scene.background = new THREE.Color(0x38bdf8);
      stage.scene.fog = new THREE.Fog(0xbae6fd, 24, 68);
      stage.scene.add(s3.makeSkyDome('#0369a1', '#38bdf8', '#fef9c3', 0xfef08a));
      s3.addStylizedLights(stage.scene, { sky: 0xf0f9ff, ground: 0xfef3c7, keyCol: 0xfffbeb, keyInt: 1.2, rimCol: 0x38bdf8, rimInt: 0.45 });
      clouds = s3.spawnFluffyClouds(stage.scene, 12, { yMin: 7.5, yMax: 14.5, zMin: -46, zMax: -10, cloudShadow: 0xbae6fd });

      floorTex = s3.makeStylizedFloorTex('#f8fafc', '#e0f2fe', '#0ea5e9', 3);
      floorTex.repeat.set(3, 12);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.8, 70), s3.toonMat(0xffffff, { map: floorTex }));
      bridge.position.set(0, -0.4, -22);
      s3.addOutline(bridge, 1.01, 0x0284c7);
      stage.scene.add(bridge);

      // Lane curb rails
      for (const lx of [-4.6, 4.6]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.55, 70), s3.toonMat(0xfbbf24));
        rail.position.set(lx, 0.28, -22);
        stage.scene.add(rail);
      }

      // 4 mini floating sky-islands passing on both sides for high-speed 3D depth
      for (let i = 0; i < 4; i++) {
        const isl = new THREE.Group();
        const top = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.5, 0.5, 10), s3.toonMat(0x4ade80));
        const bot = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.2, 8), s3.toonMat(0xc2410c));
        bot.rotation.x = Math.PI; bot.position.y = -1.3;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), s3.toonMat(0x16a34a));
        leaf.position.set(0, 0.9, 0);
        isl.add(top, bot, leaf);
        isl.position.set(i % 2 === 0 ? -8.5 : 8.5, -0.6 + (i % 2) * 0.9, -10 - i * 14);
        stage.scene.add(isl);
        sideIslands.push(isl);
      }

      hero = s3.makeHippoPlane();
      hero.position.set(0, 0.2, 2.2);
      hero.scale.setScalar(0.86);
      stage.scene.add(hero);

      boss = s3.makeStylizedBoss('dragon');
      boss.position.set(0, 3.0, -24);
      boss.scale.setScalar(0.9);
      stage.scene.add(boss);

      // Striped red/white 3D warning barrier with flashing yellow beacon
      obstacleMesh = new THREE.Group();
      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.45, 8), s3.toonMat(0x334155));
      postL.position.set(-0.9, 0.0, 0);
      const postR = postL.clone(); postR.position.x = 0.9;
      for (let b = 0; b < 5; b++) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.56, 0.22), s3.toonMat(b % 2 === 0 ? 0xe11d48 : 0xffffff));
        seg.position.set(-0.8 + b * 0.4, 0.25, 0);
        s3.addOutline(seg, 1.05, 0x450a0a);
        obstacleMesh.add(seg);
      }
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
      beacon.position.set(0, 0.78, 0);
      obstacleMesh.add(postL, postR, beacon);
      obstacleMesh.position.set(LANES[0], 0.7, st.obstacleZ);
      stage.scene.add(obstacleMesh);

      for (let i = 0; i < 3; i++) {
        const grp = new THREE.Group();
        const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.1, 0.3), s3.toonMat(i === 0 ? 0x0ea5e9 : i === 1 ? 0x10b981 : 0xf59e0b));
        frameL.position.set(-1.1, 1.55, 0);
        const frameR = frameL.clone(); frameR.position.x = 1.1;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.32, 0.35), frameL.material);
        bar.position.set(0, 3.05, 0);
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.8), new THREE.MeshBasicMaterial({ color: i === 0 ? 0x38bdf8 : i === 1 ? 0x34d399 : 0xfbbf24, transparent: true, opacity: 0.26, side: THREE.DoubleSide }));
        pane.position.set(0, 1.45, 0);
        grp.add(frameL, frameR, bar, pane);
        grp.position.set(LANES[i], 0, st.gateZ);
        stage.scene.add(grp);
        gateMeshes.push(grp);
      }

      stage.setCamera(0, 5.4, 10.6, 0, 1.6, -12);
    }

    const labelLayer = document.createElement('div');
    labelLayer.className = 'tamn-projected-layer';
    stage.overlay.appendChild(labelLayer);

    function syncHud() {
      const e = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
      e('sw-hp', `❤️ ${st.hp}/${st.maxHp}`);
      e('sw-sh', `🛡️ ${st.shield}`);
      e('sw-bs', `🐉 Boss ${Math.max(0, Math.round(st.bossHp))}%`);
      e('sw-sc', `${st.score} PTS`);
      const tg = document.getElementById('sw-target');
      if (tg && st.gateWord) {
        tg.innerHTML = `🚪 Lao vào cổng nghĩa: <span class="text-sky-700">"${esc(st.gateWord.meaning)}"</span> <span class="text-[11px] text-slate-500 ml-1">(${sess.masteredSet.size}/${goal.total} từ)</span>`;
      }
    }

    function spawnGates() {
      st.gateWord = sess.currentWord();
      st.gateOpts = s3.getOptionsForWord(st.gateWord, 3);
      st.gateZ = -38;
      st.gatePassed = false;
      st.obstacleLane = Math.floor(Math.random() * 3);
      st.obstacleZ = -20;
      s3.playWordVoice(st.gateWord.word);
      syncHud();
    }

    function moveLane(dir) {
      if (st.paused || sess.finished) return;
      st.lane = clamp(st.lane + dir, 0, 2);
      SFX().swoosh();
    }

    function doJump() {
      if (st.paused || st.py > 0.05 || sess.finished) return;
      st.vy = 10.8;
      SFX().jump();
    }

    document.getElementById('sw-left').onclick = () => moveLane(-1);
    document.getElementById('sw-right').onclick = () => moveLane(1);
    document.getElementById('sw-jump').onclick = doJump;

    stage.stageEl.addEventListener('touchstart', (e) => {
      st.touchStartX = e.touches[0].clientX;
      st.touchStartY = e.touches[0].clientY;
    }, { passive: true });
    stage.stageEl.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - st.touchStartX;
      const dy = e.changedTouches[0].clientY - st.touchStartY;
      if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) moveLane(dx > 0 ? 1 : -1);
      else if (dy < -28) doJump();
    }, { passive: true });

    bindKeys(stage.stageEl, (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveLane(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') moveLane(1);
      else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') { e.preventDefault(); doJump(); }
    });

    spawnGates();

    stage.start((dt, rawDt, t) => {
      if (sess.finished) return;
      if (clouds) clouds.update(dt * 1.4);
      if (st.paused) return;

      const curSpeed = st.speed + (st.nitro > 0 ? 10 : 0);
      if (st.nitro > 0) st.nitro = Math.max(0, st.nitro - rawDt);
      if (floorTex) floorTex.offset.y -= dt * curSpeed * 0.14;

      // Bullet-Time slow-mo when approaching vocab gate
      const approaching = st.gateZ > -17 && st.gateZ < 1.5 && !st.gatePassed;
      if (approaching !== st.slowActive) {
        st.slowActive = approaching;
        stage.setBulletTime(approaching, 0.34);
      }

      // Smooth lane steering & jump
      st.px += (LANES[st.lane] - st.px) * Math.min(1, rawDt * 12);
      st.py = Math.max(0, st.py + st.vy * rawDt);
      if (st.py > 0) st.vy -= 26 * rawDt; else st.vy = 0;

      // Obstacle scroll & collision
      st.obstacleZ += curSpeed * dt;
      if (obstacleMesh) obstacleMesh.position.set(LANES[st.obstacleLane], 0.7, st.obstacleZ);
      if (st.obstacleZ > 1.3 && st.obstacleZ < 3.0 && Math.abs(st.px - LANES[st.obstacleLane]) < 1.0 && st.py < 1.1) {
        st.obstacleZ = 10;
        if (st.shield > 0) {
          st.shield--;
          SFX().parry();
          s3.showFloatBadge(stage.overlay, '🛡️ KHIÊN ĐỠ RÀO!', '#0284c7');
        } else {
          st.hp = Math.max(0, st.hp - 1);
          SFX().hurt();
          stage.shake(0.5, 0.22);
          s3.showFloatBadge(stage.overlay, '💔 VA RÀO -1 HP!', '#e11d48');
          if (st.hp <= 0) { finishRun(sess, false, st.wave, st.score, 'Phi cơ rơi giữa tầng mây!'); return; }
        }
        syncHud();
      }

      // Gates scroll & pass resolution
      st.gateZ += curSpeed * dt;
      if (st.gateZ >= 1.8 && !st.gatePassed) {
        st.gatePassed = true;
        stage.setBulletTime(false);
        st.slowActive = false;
        const chosen = st.gateOpts[st.lane];
        const ok = chosen && chosen.word === st.gateWord.word;
        const res = sess.recordResult(st.gateWord, ok, ok ? 75 : 0);
        if (ok) {
          st.nitro = 1.4;
          const pts = Math.round((st.magnet ? 120 : 80));
          st.score += pts;
          const dmg = st.doubleRocket ? 34 : 22;
          st.bossHp = Math.max(0, st.bossHp - dmg);
          SFX().crit();
          stage.hitStop(55);
          stage.shake(0.42, 0.22);
          if (stage.vfx) stage.vfx.burst(0, 3.0, -24, 0xfde047, 18);
          s3.showFloatBadge(stage.overlay, `🚀 NITRO! "${chosen.word}" (-${dmg}% Boss)`, '#0284c7');
          if (typeof addUserGamePts === 'function') addUserGamePts(24);
          if (st.bossHp <= 0) {
            st.wave++;
            st.bossHp = st.bossMaxHp;
            if (!sess.endless && st.wave > 2) {
              finishRun(sess, true, st.wave - 1, st.score);
              return;
            }
            st.paused = true;
            s3.showRoguelikePicker(stage.stageEl, `Hạ Boss Chặng ${st.wave - 1}!`, 'Chọn nâng cấp Phi Cơ:', UPGRADES, (u) => {
              if (u.id === 'rocket') st.doubleRocket = true;
              else if (u.id === 'shield') st.shield += 2;
              else if (u.id === 'heal') { st.hp = Math.min(st.maxHp, st.hp + 2); st.nitro = 1.8; }
              else if (u.id === 'speed') st.magnet = true;
              st.paused = false; syncHud();
            });
          }
        } else {
          SFX().hurt();
          st.hp = Math.max(0, st.hp - 1);
          stage.shake(0.45, 0.2);
          s3.showFloatBadge(stage.overlay, `✕ Sai cổng! Đúng là "${st.gateWord.word}"`, '#be123c');
          if (st.hp <= 0) { finishRun(sess, false, st.wave, st.score, 'Hết HP trên đường đua mây!'); return; }
        }
        if (res && res.finished) return;
        syncHud();
        spawnGates();
      }

      if (hero) {
        hero.position.set(st.px, st.py + 0.15, 2.2);
        hero.rotation.z = -(LANES[st.lane] - st.px) * 0.24;
        if (hero.userData && hero.userData.propeller) hero.userData.propeller.rotation.z += rawDt * 24;
      }
      sideIslands.forEach(isl => {
        isl.position.z += curSpeed * dt * 0.75;
        if (isl.position.z > 10) isl.position.z = -46;
      });
      if (boss) {
        boss.position.set(Math.sin(t * 1.4) * 3.0, 3.0 + Math.sin(t * 3) * 0.4, -24);
        boss.userData.wingPivotL.rotation.z = Math.sin(t * 6) * 0.25;
        boss.userData.wingPivotR.rotation.z = -Math.sin(t * 6) * 0.25;
      }

      gateMeshes.forEach((gm, idx) => {
        gm.position.set(LANES[idx], 0, st.gateZ);
        let btn = labelLayer.querySelector(`button[data-gl="${idx}"]`);
        if (!btn) {
          btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.gl = String(idx);
          btn.className = 'sw-gt tamn-world-tag';
          btn.onclick = () => { st.lane = Number(btn.dataset.gl); SFX().swoosh(); };
          labelLayer.appendChild(btn);
        }
        if (st.gateOpts[idx] && st.gateZ > -36 && st.gateZ < 3) {
          const farFactor = st.gateZ < -16 ? 1 : 0;
          const yOff = idx === 1 ? 3.35 + farFactor * 1.45 : 3.25;
          const p = stage.projectToDom(LANES[idx], yOff, st.gateZ);
          if (p.visible) {
            btn.style.display = 'inline-block';
            btn.style.left = `${p.x.toFixed(1)}px`;
            btn.style.top = `${p.y.toFixed(1)}px`;
            btn.style.borderColor = idx === st.lane ? '#f59e0b' : '#0284c7';
            btn.style.zIndex = idx === st.lane ? '6' : '4';
            if (btn.textContent !== st.gateOpts[idx].word) btn.textContent = st.gateOpts[idx].word;
          } else btn.style.display = 'none';
        } else {
          btn.style.display = 'none';
        }
      });

      if (!stage.useWebGL) {
        stage.draw2DFallback((ctx, W, H) => {
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, '#0284c7'); g.addColorStop(1, '#fef3c7');
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#e0f2fe'; ctx.beginPath();
          ctx.moveTo(W * 0.42, H * 0.28); ctx.lineTo(W * 0.58, H * 0.28); ctx.lineTo(W * 0.92, H); ctx.lineTo(W * 0.08, H); ctx.closePath(); ctx.fill();
          const hp = stage.projectToDom(st.px, st.py, 2.2);
          ctx.fillStyle = '#0ea5e9'; ctx.beginPath(); ctx.arc(hp.x, hp.y, 20, 0, 6.28); ctx.fill();
        });
      }
    });
  }

  // =========================================================================
  // GAME 5: 🃏 ĐẤU THẺ BÀI 3D (Royal Cloud Deckbuilder — Turn-Based Tactical)
  // =========================================================================
  function renderArcaneDeck3D(v) {
    const s3 = S3D();
    const sess = window.GameBatchV18.start(v, {
      gameId: 'arcane_deck',
      gameName: 'Đấu Thẻ Bài 3D',
      icon: '🃏',
      rewardCoins: 24,
      customCombatLoop: true
    });
    const maxHp = getStartHp(sess) * 15;
    const goal = s3.makeWaveGoal(sess);
    const CARDS = [
      { id: 'strike', icon: '⚔️', name: 'Chém Sáng', cost: 1, val: 16, col: '#f43f5e', desc: 'Gây 16 sát thương' },
      { id: 'shield', icon: '🛡️', name: 'Khiên Trời', cost: 1, val: 14, col: '#0284c7', desc: 'Tạo +14 Giáp' },
      { id: 'fire', icon: '🔥', name: 'Cầu Lửa', cost: 2, val: 30, col: '#f97316', desc: 'Gây 30 sát thương' },
      { id: 'stun', icon: '⚡', name: 'Sét Choáng', cost: 2, val: 18, col: '#eab308', desc: '18 DMG + Choáng 1 lượt' },
      { id: 'heal', icon: '💚', name: 'Gió Hồi', cost: 1, val: 12, col: '#10b981', desc: 'Hồi +12 HP' }
    ];
    const RELICS = [
      { id: 'crit', icon: '💎', tag: 'RELIC', badgeBg: '#e0f2fe', badgeFg: '#0369a1', name: 'Lăng Kính CRIT', desc: 'Trả lời đúng nhân 2.0x thay vì 1.5x!' },
      { id: 'mana', icon: '🔮', tag: 'MANA', badgeBg: '#fef3c7', badgeFg: '#b45309', name: 'Ngọc Mana Cổ', desc: '+1 Mana tối đa mỗi lượt!' },
      { id: 'plate', icon: '🛡️', tag: 'GIÁP', badgeBg: '#dcfce7', badgeFg: '#15803d', name: 'Áo Giáp Gió', desc: 'Tự động nhận +8 Giáp đầu mỗi lượt.' }
    ];

    const st = {
      hp: maxHp, maxHp, block: 0, mana: 3, maxMana: 3, turn: 1, wave: 1, score: 0,
      enemyHp: 65, enemyMaxHp: 65, stun: 0,
      intent: { type: 'atk', val: 12, label: '⚔️ Đánh 12 DMG' },
      hand: [],
      critMult: 1.5,
      autoBlock: 0,
      heroDash: 0,
      bossHit: 0,
      paused: false,
      activeCardIdx: -1
    };

    function rollIntent() {
      const r = Math.random();
      if (r < 0.65) {
        const dmg = 10 + st.wave * 5 + (st.turn % 2) * 3;
        st.intent = { type: 'atk', val: dmg, label: `⚔️ Tấn công ${dmg} DMG` };
      } else {
        const blk = 10 + st.wave * 4;
        st.intent = { type: 'big', val: blk + 8, label: `🔥 Tụ Đại Chiêu ${blk + 8}` };
      }
    }

    function drawHand() {
      const atkLight = { ...CARDS[0] }; // Chém Sáng
      const atkHeavy = Math.random() < 0.5 ? { ...CARDS[2] } : { ...CARDS[3] }; // Cầu Lửa / Sét Choáng
      const defHeal = Math.random() < 0.6 ? { ...CARDS[1] } : { ...CARDS[4] }; // Khiên Trời / Gió Hồi
      const wildPool = CARDS.filter(c => c.id !== atkHeavy.id && c.id !== defHeal.id);
      const wild = { ...wildPool[Math.floor(Math.random() * wildPool.length)] };
      st.hand = [atkLight, atkHeavy, defHeal, wild].sort(() => Math.random() - 0.5);
    }

    v.innerHTML = `
      <div class="space-y-2.5 max-w-5xl mx-auto min-w-0">
        ${s3.hudBarHtml('🃏', 'Đấu Thẻ Bài 3D', `
          <span id="ad-hp" class="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700">❤️ ${st.hp}/${st.maxHp}</span>
          <span id="ad-bl" class="px-2.5 py-1 rounded-full bg-sky-100 text-sky-700">🛡️ ${st.block}</span>
          <span id="ad-mn" class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">⚡ ${st.mana}/${st.maxMana}</span>
          <span id="ad-sc" class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">0 PTS</span>
        `, { endless: sess.endless })}
        <div id="ad-mount"></div>
        <div id="ad-hand" class="grid grid-cols-2 sm:grid-cols-5 gap-2"></div>
      </div>`;

    const stage = s3.create3DStage(document.getElementById('ad-mount'), {
      gameId: 'arcane_deck',
      bgGradient: 'linear-gradient(180deg,#38bdf8 0%,#e0f2fe 55%,#fef3c7 100%)',
      fov: 42
    });

    let hero = null, boss = null, clouds = null;
    if (stage.useWebGL) {
      stage.scene.background = new THREE.Color(0xbae6fd);
      stage.scene.fog = new THREE.Fog(0xe0f2fe, 28, 70);
      stage.scene.add(s3.makeSkyDome('#0284c7', '#bae6fd', '#fef9c3', 0xfef08a));
      s3.addStylizedLights(stage.scene, { sky: 0xffffff, ground: 0xfde68a, keyCol: 0xfffbeb, keyInt: 1.2, rimCol: 0x38bdf8, rimInt: 0.48 });
      clouds = s3.spawnFluffyClouds(stage.scene, 10, { yMin: 6.5, yMax: 13.5, cloudShadow: 0xbae6fd });

      const tableTex = s3.makeSunTempleFloorTex();
      const island = s3.makeFloatingCliffIsland(7.4, s3.toonMat(0xf8fafc, { map: tableTex }), 0xb45309, 0x92400e);
      stage.scene.add(island);

      // Royal velvet duel rug + gold border
      const rugBorder = new THREE.Mesh(new THREE.PlaneGeometry(8.9, 4.6), s3.toonMat(0xfbbf24));
      rugBorder.rotation.x = -Math.PI / 2; rugBorder.position.y = 0.03;
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(8.3, 4.0), s3.toonMat(0x0369a1));
      rug.rotation.x = -Math.PI / 2; rug.position.y = 0.05;
      stage.scene.add(rugBorder, rug);

      // 4 Marble pillars with warm lanterns & crimson banners behind duelists
      [[-5.2, -3.5], [-2.2, -4.6], [2.2, -4.6], [5.2, -3.5]].forEach(([px, pz], i) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.4, 10), s3.toonMat(0xfef3c7));
        col.position.set(px, 2.2, pz);
        s3.addOutline(col, 1.05, 0x92400e);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
        cap.position.set(px, 4.55, pz);
        stage.scene.add(col, cap);
        if (i === 1 || i === 2) {
          const ban = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.9, 0.08), s3.toonMat(0xe11d48));
          ban.position.set(px, 3.0, pz + 0.38);
          s3.addOutline(ban, 1.05, 0x450a0a);
          stage.scene.add(ban);
        }
      });

      // Glowing magic circles under Hero & Boss
      const hRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 28), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
      hRing.rotation.x = -Math.PI / 2; hRing.position.set(-3.2, 0.07, 0);
      const bRing = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.72, 28), new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
      bRing.rotation.x = -Math.PI / 2; bRing.position.set(3.2, 0.07, 0);
      stage.scene.add(hRing, bRing);

      hero = s3.makeHippoHero('wizard');
      hero.position.set(-3.2, 0, 0);
      hero.rotation.y = Math.PI / 2;
      stage.scene.add(hero);

      boss = s3.makeStylizedBoss('emperor');
      boss.position.set(3.2, 0, 0);
      boss.rotation.y = -Math.PI / 2;
      boss.scale.setScalar(0.95);
      stage.scene.add(boss);

      stage.setCamera(0, 5.2, 12.6, 0, 1.6, 0);
    }

    const intentLayer = document.createElement('div');
    intentLayer.className = 'tamn-projected-layer';
    stage.overlay.appendChild(intentLayer);
    const btLayer = document.createElement('div');
    btLayer.className = 'tamn-projected-layer';
    stage.overlay.appendChild(btLayer);

    function syncHud() {
      const e = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
      e('ad-hp', `❤️ ${st.hp}/${st.maxHp}`);
      e('ad-bl', `🛡️ ${st.block}`);
      e('ad-mn', `⚡ ${st.mana}/${st.maxMana}`);
      e('ad-sc', `${st.score} PTS`);
      renderHand();
    }

    function renderHand() {
      const box = document.getElementById('ad-hand');
      if (!box) return;
      box.innerHTML = st.hand.map((c, i) => `
        <button type="button" data-ci="${i}" ${c.cost > st.mana || st.activeCardIdx >= 0 || st.paused ? 'disabled' : ''} class="ad-card tamn-deck-card cursor-pointer disabled:opacity-45" style="border-top-color:${c.col};">
          <div class="flex items-center justify-between text-xs font-black">
            <span class="text-xl">${c.icon}</span>
            <span class="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px]">⚡${c.cost}</span>
          </div>
          <div class="font-black text-xs sm:text-sm text-slate-900 mt-1">${c.name}</div>
          <div class="text-[11px] text-slate-600 leading-tight">${c.desc}</div>
        </button>
      `).join('') + `
        <button type="button" id="ad-endturn" ${st.activeCardIdx >= 0 || st.paused ? 'disabled' : ''} class="tamn-deck-card bg-slate-900 text-white cursor-pointer flex flex-col items-center justify-center font-black text-xs disabled:opacity-45">
          <span class="text-xl">⏭️</span>
          <span>KẾT LƯỢT</span>
        </button>`;
      box.querySelectorAll('.ad-card').forEach(b => b.onclick = () => selectCard(Number(b.dataset.ci)));
      const end = document.getElementById('ad-endturn');
      if (end) end.onclick = endTurn;
    }

    function selectCard(idx) {
      const c = st.hand[idx];
      if (!c || c.cost > st.mana || st.paused) return;
      st.activeCardIdx = idx;
      SFX().card();
      const w = sess.currentWord();
      const opts = s3.getOptionsForWord(w, 3);
      stage.setBulletTime(true, 0.25);
      s3.playWordVoice(w.word);
      btLayer.innerHTML = `
        <div class="tamn-bt-prompt">
          <div class="text-[10px] font-black uppercase text-amber-300">${c.icon} CƯỜNG HÓA ${c.name.toUpperCase()} (x${st.critMult})</div>
          <div class="text-sm font-black text-white">Chọn nghĩa của <span class="text-amber-300 font-mono">${esc(w.word)}</span></div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
            ${opts.map((o, i) => `<button type="button" data-oi="${i}" class="ad-opt tamn-bt-btn cursor-pointer">${esc(o.meaning)}</button>`).join('')}
          </div>
        </div>`;
      btLayer.querySelectorAll('.ad-opt').forEach(b => {
        b.onclick = () => {
          const picked = opts[Number(b.dataset.oi)];
          const ok = picked && picked.word === w.word;
          stage.setBulletTime(false);
          btLayer.innerHTML = '';
          st.activeCardIdx = -1;
          st.mana -= c.cost;
          st.hand.splice(idx, 1);
          const mult = ok ? st.critMult : 0.45;
          const power = Math.round(c.val * mult);
          const res = sess.recordResult(w, ok, ok ? 70 : 0);
          if (c.id === 'strike' || c.id === 'fire' || c.id === 'stun') {
            st.enemyHp = Math.max(0, st.enemyHp - power);
            st.heroDash = 0.35;
            st.bossHit = 0.25;
            if (c.id === 'stun' && ok) st.stun = 1;
            if (stage.vfx) stage.vfx.burst(3.2, 1.8, 0, ok ? 0xfde047 : 0xfb7185, ok ? 20 : 8);
            if (ok) { SFX().crit(); stage.hitStop(60); stage.shake(0.5, 0.25); }
            else SFX().hit();
            st.score += power * 4;
            s3.showFloatBadge(stage.overlay, `${ok ? '⚡ CRIT ' : ''}-${power} HP Boss`, ok ? '#d97706' : '#f43f5e');
          } else if (c.id === 'shield') {
            st.block += power;
            SFX().parry();
            s3.showFloatBadge(stage.overlay, `🛡️ +${power} Giáp!`, '#0284c7');
          } else if (c.id === 'heal') {
            st.hp = Math.min(st.maxHp, st.hp + power);
            SFX().coin();
            s3.showFloatBadge(stage.overlay, `💚 +${power} HP!`, '#059669');
          }
          if (res && res.finished) return;
          if (st.enemyHp <= 0) {
            st.score += 220;
            if (typeof addUserGamePts === 'function') addUserGamePts(40);
            if (!sess.endless && st.wave >= 2) {
              finishRun(sess, true, st.wave, st.score);
              return;
            }
            st.wave++;
            st.enemyMaxHp = Math.round(70 + st.wave * 35);
            st.enemyHp = st.enemyMaxHp;
            st.paused = true;
            s3.showRoguelikePicker(stage.stageEl, `Hạ Boss Wave ${st.wave - 1}!`, 'Chọn 1 Cổ Vật Roguelike:', RELICS, (u) => {
              if (u.id === 'crit') st.critMult = 2.0;
              else if (u.id === 'mana') st.maxMana++;
              else if (u.id === 'plate') st.autoBlock += 8;
              st.paused = false;
              st.mana = st.maxMana;
              drawHand();
              rollIntent();
              syncHud();
            });
            return;
          }
          syncHud();
        };
      });
      syncHud();
    }

    function endTurn() {
      if (st.activeCardIdx >= 0 || st.paused || sess.finished) return;
      if (st.stun > 0) {
        st.stun--;
        s3.showFloatBadge(stage.overlay, '⚡ Boss bị CHOÁNG, mất lượt!', '#0284c7');
      } else {
        const dmg = st.intent.val;
        const afterBlk = Math.max(0, dmg - st.block);
        st.block = Math.max(0, st.block - dmg);
        if (afterBlk > 0) {
          st.hp = Math.max(0, st.hp - afterBlk);
          SFX().hurt();
          stage.shake(0.5, 0.25);
          s3.showFloatBadge(stage.overlay, `💔 Boss đánh -${afterBlk} HP!`, '#e11d48');
          if (st.hp <= 0) { finishRun(sess, false, st.wave, st.score, 'Bị Boss Hoàng Đế hạ gục!'); return; }
        } else {
          SFX().parry();
          s3.showFloatBadge(stage.overlay, '🛡️ Đỡ trọn đòn Boss!', '#0284c7');
        }
      }
      st.turn++;
      st.mana = st.maxMana;
      st.block = st.autoBlock;
      drawHand();
      rollIntent();
      syncHud();
    }

    drawHand();
    rollIntent();
    syncHud();

    stage.start((dt, rawDt, t) => {
      if (sess.finished) return;
      if (clouds) clouds.update(dt);
      if (st.heroDash > 0) st.heroDash = Math.max(0, st.heroDash - rawDt);
      if (st.bossHit > 0) st.bossHit = Math.max(0, st.bossHit - rawDt);

      if (hero && boss) {
        hero.position.set(-3.2 + Math.sin(st.heroDash * 9) * 2.2, 0, 0);
        hero.userData.bodyGrp.position.y = Math.sin(t * 3.5) * 0.08;
        boss.position.set(3.2, 0, 0);
        boss.userData.core.position.y = Math.sin(t * 2.8) * 0.16 + (st.bossHit > 0 ? 0.2 : 0);
      }

      const bp = stage.projectToDom(3.2, 4.1, 0);
      if (bp.visible) {
        const pct = Math.max(0, Math.min(100, (st.enemyHp / st.enemyMaxHp) * 100));
        let badge = intentLayer.querySelector('.tamn-intent-badge');
        if (!badge) {
          badge = document.createElement('div');
          badge.className = 'tamn-intent-badge';
          badge.innerHTML = `<div class="ad-ilbl text-[11px] font-black text-rose-700"></div><div class="w-28 h-2 rounded-full bg-slate-200 overflow-hidden mt-1"><div class="ad-ibarr h-full bg-rose-500"></div></div><div class="ad-ihp text-[10px] font-black text-slate-600 mt-0.5"></div>`;
          intentLayer.appendChild(badge);
        }
        badge.style.left = `${bp.x.toFixed(1)}px`;
        badge.style.top = `${bp.y.toFixed(1)}px`;
        const lbl = st.stun > 0 ? '💫 CHOÁNG' : st.intent.label;
        const hpTxt = `Wave ${st.wave} • ${Math.round(st.enemyHp)}/${st.enemyMaxHp} HP`;
        const il = badge.querySelector('.ad-ilbl'); if (il && il.textContent !== lbl) il.textContent = lbl;
        const ib = badge.querySelector('.ad-ibarr'); if (ib) ib.style.width = `${pct}%`;
        const ih = badge.querySelector('.ad-ihp'); if (ih && ih.textContent !== hpTxt) ih.textContent = hpTxt;
      }

      if (!stage.useWebGL) {
        stage.draw2DFallback((ctx, W, H) => {
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, '#38bdf8'); g.addColorStop(1, '#fef3c7');
          ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#0284c7'; ctx.fillRect(W * 0.15, H * 0.5, W * 0.7, H * 0.28);
          ctx.fillStyle = '#c4b5fd'; ctx.beginPath(); ctx.arc(W * 0.3, H * 0.48, 30, 0, 6.28); ctx.fill();
          ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(W * 0.7, H * 0.46, 38, 0, 6.28); ctx.fill();
        });
      }
    });
  }

  // Register flagship 5 + backward-compatible aliases for legacy arcade routes
  window.ARCADE_3D_RENDERERS_V24 = {
    boss_duel: renderBossDuel3D,
    hippo_survivors: renderHippoSurvivors3D,
    sky_citadel: renderSkyCitadel3D,
    skyway_dash: renderSkywayDash3D,
    arcane_deck: renderArcaneDeck3D,
    silksong: renderBossDuel3D,
    shadow: renderBossDuel3D,
    wizard_td: renderSkyCitadel3D,
    f1_racer: renderSkywayDash3D,
    dino_runner: renderSkywayDash3D,
    galaxy_shooter: renderSkywayDash3D,
    archery: renderBossDuel3D,
    deep_fishing: renderHippoSurvivors3D,
    bubble_pop: renderHippoSurvivors3D,
    brick_breaker: renderHippoSurvivors3D
  };

  window.renderBossDuel3D = renderBossDuel3D;
  window.renderHippoSurvivors3D = renderHippoSurvivors3D;
  window.renderSkyCitadel3D = renderSkyCitadel3D;
  window.renderSkywayDash3D = renderSkywayDash3D;
  window.renderArcaneDeck3D = renderArcaneDeck3D;
  window.renderSilksongHD = renderBossDuel3D;
  window.renderArcheryHD = renderBossDuel3D;
  window.renderShadowFightHD = renderBossDuel3D;
  window.renderGalaxyShooter = renderSkywayDash3D;
  window.renderF1Racer = renderSkywayDash3D;
  window.renderDeepFishing = renderHippoSurvivors3D;
  window.renderWizardTd = renderSkyCitadel3D;
  window.renderBubblePop = renderHippoSurvivors3D;
  window.renderBrickBreaker = renderHippoSurvivors3D;
  window.renderDinoRunner = renderSkywayDash3D;

  const _origDispatch = window.dispatchArcadeRouteV13;
  if (typeof _origDispatch === 'function') {
    window.dispatchArcadeRouteV13 = function (nav, v) {
      const r3d = window.ARCADE_3D_RENDERERS_V24[nav];
      if (r3d) { r3d(v); return true; }
      return _origDispatch(nav, v);
    };
  }
})();
