/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v24.0 — HỆ THỐNG GIAO DIỆN 4 MÙA & KÌ LỄ LỚN (DU LỊCH)
 * Admin chọn 1 chạm -> đồng bộ toàn bộ hệ thống cho mọi người dùng qua Cloud + SSE.
 * ========================================================================== */
(function () {
  'use strict';

  var STORAGE_KEY = 'tamn_global_season_theme_v24';
  var _defaultCrestText = null;

  var SEASONAL_THEMES_V24 = [
    {
      id: 'default',
      group: 'default',
      name: 'Hàng Không Chuẩn',
      shortName: 'Mặc định',
      flightCode: 'VN-01',
      travelRoute: 'HAN ✈️ SGN • SKY PASS',
      tagline: 'Tầng bình lưu xanh trong & mây trắng chuẩn mặc định.',
      greeting: 'Chào mừng bạn lên chuyến bay học tập Tiếng Anh Mỗi Ngày!',
      icon: '✈️',
      icons: ['✈️', '☁️', '🧳', '🛂', '🧭', '🌍'],
      burstGlyphs: null,
      fxKind: 'none',
      fxLabel: 'Mây bay chuẩn',
      particles: [],
      cornerIcons: [],
      swatch: 'linear-gradient(135deg, #0A1A2F 0%, #0064E0 60%, #38BDF8 100%)',
      accentHex: '#0064E0'
    },
    {
      id: 'spring',
      group: 'season',
      name: 'Mùa Xuân Du Xuân',
      shortName: 'Xuân',
      flightCode: '🌸 SPR-26',
      travelRoute: 'SGN ✈️ NRT • DU XUÂN',
      tagline: 'Cánh hoa anh đào & đào phai rơi nhẹ cùng làn gió du xuân.',
      greeting: 'Du xuân ngàn hoa — Khởi đầu hành trình tiếng Anh rực rỡ!',
      icon: '🌸',
      icons: ['🌸', '🌷', '🦋', '✈️', '🧳', '🍵'],
      burstGlyphs: ['🌸', '🌺', '🌷', '🦋', '✈️', '✨', '🌿', '🎫'],
      fxKind: 'fall',
      fxLabel: 'Hoa đào & bướm rơi',
      particles: ['🌸', '🌺', '🌸', '🌷', '🦋', '🍃'],
      cornerIcons: ['🌸', '🦋'],
      swatch: 'linear-gradient(135deg, #4C0D26 0%, #BE123C 58%, #FDA4AF 100%)',
      accentHex: '#BE123C'
    },
    {
      id: 'summer',
      group: 'season',
      name: 'Mùa Hè Biển Xanh',
      shortName: 'Hè',
      flightCode: '🏖️ SUM-26',
      travelRoute: 'HAN ✈️ DAD • BIỂN XANH',
      tagline: 'Nắng vàng nhiệt đới, sóng biển ngọc & đảo xa vẫy gọi.',
      greeting: 'Bay ra biển lớn — Tự tin giao tiếp quốc tế suốt mùa hè!',
      icon: '🏖️',
      icons: ['🏖️', '☀️', '🌊', '🌴', '⛵', '✈️'],
      burstGlyphs: ['🏖️', '☀️', '🌊', '🐚', '🌴', '⛵', '✈️', '😎'],
      fxKind: 'fall',
      fxLabel: 'Sao biển & nắng hạ',
      particles: ['☀️', '🐚', '🌊', '🌴', '✨', '🕊️'],
      cornerIcons: ['🌴', '☀️'],
      swatch: 'linear-gradient(135deg, #082433 0%, #0E7490 58%, #22D3EE 100%)',
      accentHex: '#0E7490'
    },
    {
      id: 'autumn',
      group: 'season',
      name: 'Mùa Thu Lá Vàng',
      shortName: 'Thu',
      flightCode: '🍁 AUT-26',
      travelRoute: 'SGN ✈️ ICN • LÁ VÀNG',
      tagline: 'Lá phong hổ phách bay chầm chậm giữa khung trời thu ấm áp.',
      greeting: 'Mùa thu lá bay — Luyện nghe đọc chill như dạo phố Seoul!',
      icon: '🍁',
      icons: ['🍁', '🍂', '🎈', '☕', '📷', '✈️'],
      burstGlyphs: ['🍁', '🍂', '🎈', '☕', '✨', '🧭', '✈️', '🧣'],
      fxKind: 'fall',
      fxLabel: 'Lá phong rơi nhẹ',
      particles: ['🍁', '🍂', '🍁', '🍃', '🎈', '✨'],
      cornerIcons: ['🍁', '🎈'],
      swatch: 'linear-gradient(135deg, #2B1406 0%, #B45309 58%, #FBBF24 100%)',
      accentHex: '#B45309'
    },
    {
      id: 'winter',
      group: 'season',
      name: 'Mùa Đông Tuyết Trắng',
      shortName: 'Đông',
      flightCode: '❄️ WIN-26',
      travelRoute: 'HAN ✈️ ZRH • TUYẾT TRẮNG',
      tagline: 'Tuyết rơi dịu mắt, bầu trời băng xanh thanh lịch vùng Alps.',
      greeting: 'Mùa đông ấm áp — Giữ vững chuỗi Streak mỗi ngày trên đỉnh Alps!',
      icon: '❄️',
      icons: ['❄️', '⛄', '🏔️', '🎿', '☕', '✈️'],
      burstGlyphs: ['❄️', '⛄', '🏔️', '✨', '💙', '☕', '✈️', '🧊'],
      fxKind: 'fall',
      fxLabel: 'Bông tuyết rơi chậm',
      particles: ['❄️', '❅', '❄️', '✨', '❆', '☃️'],
      cornerIcons: ['❄️', '🏔️'],
      swatch: 'linear-gradient(135deg, #081C30 0%, #0369A1 58%, #BAE6FD 100%)',
      accentHex: '#0369A1'
    },
    {
      id: 'tet',
      group: 'holiday',
      name: 'Tết Nguyên Đán Du Xuân',
      shortName: 'Tết',
      flightCode: '🧧 TET-26',
      travelRoute: 'SGN ✈️ HAN • ĐOÀN VIÊN',
      tagline: 'Lì xì đỏ, hoa mai hoa đào & pháo hoa vàng khai xuân rực rỡ.',
      greeting: 'Chúc Mừng Năm Mới — An Khang Thịnh Vượng • Chinh phục Band 8.0!',
      icon: '🧧',
      icons: ['🧧', '🏮', '🎆', '🌼', '🌸', '✈️'],
      burstGlyphs: ['🧧', '🎆', '🌼', '🌸', '🏮', '💰', '✨', '🎉'],
      fxKind: 'fall',
      fxLabel: 'Hoa mai, lì xì & pháo',
      particles: ['🧧', '🌼', '🌸', '✨', '🏮', '🎆'],
      cornerIcons: ['🏮', '🧧'],
      swatch: 'linear-gradient(135deg, #3B0707 0%, #B91C1C 58%, #FACC15 100%)',
      accentHex: '#B91C1C'
    },
    {
      id: 'christmas',
      group: 'holiday',
      name: 'Giáng Sinh Bắc Cực (Noel)',
      shortName: 'Noel',
      flightCode: '🎄 NOEL-26',
      travelRoute: 'SGN ✈️ HEL • BẮC CỰC',
      tagline: 'Tuyết rơi đêm Noel, cây thông xanh, quà đỏ & chuyến bay ông già tuyết.',
      greeting: 'Giáng Sinh An Lành — Mở quà kiến thức & bay tới Làng Ông Già Tuyết!',
      icon: '🎄',
      icons: ['🎄', '🎅', '🎁', '🔔', '🦌', '❄️'],
      burstGlyphs: ['🎄', '🎁', '🎅', '🔔', '❄️', '⭐', '🦌', '✨'],
      fxKind: 'fall',
      fxLabel: 'Tuyết, chuông & quà Noel',
      particles: ['❄️', '🎄', '🎁', '🔔', '⭐', '❄️'],
      cornerIcons: ['🎄', '🎁'],
      swatch: 'linear-gradient(135deg, #06241B 0%, #15803D 58%, #DC2626 100%)',
      accentHex: '#15803D'
    },
    {
      id: 'midautumn',
      group: 'holiday',
      name: 'Trung Thu Trăng Rằm',
      shortName: 'Trung Thu',
      flightCode: '🏮 MOON-26',
      travelRoute: 'HAN ✈️ DAD • PHỐ ĐÈN',
      tagline: 'Đèn lồng hoa đăng bay lên trời đêm cùng vầng trăng vàng rực.',
      greeting: 'Đêm Hội Trăng Rằm — Thắp sáng ước mơ học tập dưới ánh đèn lồng!',
      icon: '🏮',
      icons: ['🏮', '🌕', '🐇', '🥮', '⭐', '✈️'],
      burstGlyphs: ['🏮', '🌕', '⭐', '🥮', '🐇', '✨', '🪔', '✈️'],
      fxKind: 'up',
      fxLabel: 'Đèn lồng bay lên cao',
      particles: ['🏮', '✨', '🌕', '⭐', '🪔', '✨'],
      cornerIcons: ['🏮', '🌕'],
      swatch: 'linear-gradient(135deg, #0B1A33 0%, #1E3A5F 52%, #F59E0B 100%)',
      accentHex: '#B45309'
    },
    {
      id: 'national',
      group: 'holiday',
      name: 'Lễ Lớn & Quốc Khánh',
      shortName: 'Quốc Khánh',
      flightCode: '🇻🇳 VN-0209',
      travelRoute: 'HAN ✈️ HUE • TỰ HÀO',
      tagline: 'Cờ đỏ sao vàng, pháo hoa lễ hội & hành trình xuyên Việt đầy tự hào.',
      greeting: 'Chào Mừng Đại Lễ — Tự tin đưa tiếng Anh Việt vươn tầm thế giới!',
      icon: '🇻🇳',
      icons: ['🇻🇳', '⭐', '🎆', '🎉', '🏛️', '✈️'],
      burstGlyphs: ['🇻🇳', '⭐', '🎆', '🎉', '✨', '🏆', '✈️', '🎊'],
      fxKind: 'up',
      fxLabel: 'Sao vàng & pháo hoa bay',
      particles: ['⭐', '✨', '🎆', '🎊', '🇻🇳', '⭐'],
      cornerIcons: ['🇻🇳', '⭐'],
      swatch: 'linear-gradient(135deg, #450A0A 0%, #B91C1C 62%, #FACC15 100%)',
      accentHex: '#B91C1C'
    }
  ];

  function escHtml(v) {
    if (v === null || v === undefined) return '';
    return String(v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function findTheme(id) {
    var key = String(id || '').trim().toLowerCase();
    for (var i = 0; i < SEASONAL_THEMES_V24.length; i += 1) {
      if (SEASONAL_THEMES_V24[i].id === key) return SEASONAL_THEMES_V24[i];
    }
    return SEASONAL_THEMES_V24[0];
  }

  function readStoredRecord() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var obj = JSON.parse(raw);
        if (obj && typeof obj === 'object' && obj.id) {
          return {
            id: findTheme(obj.id).id,
            updatedAt: Number(obj.updatedAt) || 0,
            updatedBy: String(obj.updatedBy || 'admin')
          };
        }
      }
    } catch (e) {}
    return { id: 'default', updatedAt: 0, updatedBy: 'system' };
  }

  function writeStoredRecord(rec) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
    } catch (e) {}
  }

  function getActiveTheme() {
    return findTheme(readStoredRecord().id);
  }

  function canAdminSwitch() {
    return typeof window.isAdmin === 'function' && window.isAdmin();
  }

  function toast(msg) {
    if (typeof window.notify === 'function') window.notify(msg);
  }

  function isMotionReduced() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    } catch (e) {}
    return Boolean(document.body && document.body.classList.contains('reduce-motion'));
  }

  function buildParticlesHtml(theme) {
    if (!theme || theme.id === 'default' || !theme.particles.length) return '';
    var parts = [];
    // Deterministic spread across viewport so particles never clump on one side
    var count = 16;
    for (var i = 0; i < count; i += 1) {
      var glyph = theme.particles[i % theme.particles.length];
      var left = (3 + ((i * 6.1 + (i % 3) * 2.4) % 92)).toFixed(1);
      var size = 14 + ((i * 5) % 10);
      var dur = (theme.fxKind === 'up' ? 9.5 : 10.5) + ((i * 1.7) % 6.5);
      var delay = -((i * 1.35) % dur);
      var drift = ((i % 2 === 0 ? 1 : -1) * (16 + ((i * 7) % 24)));
      var cls = 'tamn-spx' + (theme.fxKind === 'up' ? ' tamn-spx--up' : '');
      parts.push(
        '<span class="' + cls + '" style="--sx:' + left + '%;--ssz:' + size + 'px;--sdur:' + dur.toFixed(1) + 's;--sdel:' + delay.toFixed(1) + 's;--sdrift:' + drift + 'px;">' +
        glyph + '</span>'
      );
    }
    if (theme.cornerIcons && theme.cornerIcons[0]) {
      parts.push('<span class="tamn-season-corner tamn-season-corner--start">' + theme.cornerIcons[0] + '</span>');
    }
    if (theme.cornerIcons && theme.cornerIcons[1]) {
      parts.push('<span class="tamn-season-corner tamn-season-corner--end">' + theme.cornerIcons[1] + '</span>');
    }
    return parts.join('');
  }

  function mountFxLayer(theme) {
    if (!document.body) return;
    var layer = document.getElementById('tamn-season-fx-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'tamn-season-fx-layer';
      layer.setAttribute('aria-hidden', 'true');
      var sky = document.getElementById('tamn-sky-backdrop');
      if (sky && sky.parentNode) sky.parentNode.insertBefore(layer, sky.nextSibling);
      else document.body.insertBefore(layer, document.body.firstChild);
    }
    layer.innerHTML = buildParticlesHtml(theme);
  }

  function updateChromeBadges(theme) {
    var crestSpan = document.querySelector('.tamn-flight-crest > span');
    if (crestSpan) {
      if (_defaultCrestText === null) _defaultCrestText = crestSpan.textContent || 'VN-01';
      crestSpan.textContent = theme.id === 'default' ? _defaultCrestText : theme.flightCode;
    }

    var hubIco = document.querySelector('#tamn-hub-main .tamn-hub-main__ico');
    if (hubIco) {
      hubIco.textContent = theme.id === 'default' ? '✈️' : theme.icon;
    }

    var drawerHdr = document.querySelector('.tamn-drawer-sky-hdr');
    if (drawerHdr) {
      var tag = document.getElementById('tamn-drawer-season-tag');
      if (theme.id === 'default') {
        if (tag) tag.remove();
      } else {
        if (!tag) {
          tag = document.createElement('div');
          tag.id = 'tamn-drawer-season-tag';
          tag.className = 'relative z-10 px-3 py-1.5 text-[11px] font-bold flex items-center justify-between gap-2 border-b border-[var(--border)]';
          tag.style.cssText = 'background:var(--color-accent-muted);color:var(--color-text-accent);';
          drawerHdr.insertAdjacentElement('afterend', tag);
        }
        tag.innerHTML =
          '<span class="truncate">' + escHtml(theme.icon + ' ' + theme.name) + '</span>' +
          '<span class="font-mono text-[10px] shrink-0">' + escHtml(theme.travelRoute.split('•')[0].trim()) + '</span>';
      }
    }
  }

  function previewSeasonBurst(theme) {
    if (isMotionReduced() || !document.body || !theme || !theme.burstGlyphs || !Element.prototype.animate) return;
    var layer = document.getElementById('tamn-season-fx-layer');
    if (!layer) return;
    var cx = window.innerWidth * 0.5;
    var cy = Math.min(240, window.innerHeight * 0.35);
    for (var i = 0; i < 12; i += 1) {
      (function (idx) {
        var el = document.createElement('span');
        el.textContent = theme.burstGlyphs[idx % theme.burstGlyphs.length];
        el.style.cssText = 'position:fixed;left:' + cx + 'px;top:' + cy + 'px;font-size:22px;line-height:1;pointer-events:none;z-index:80;';
        document.body.appendChild(el);
        var ang = (idx / 12) * Math.PI * 2;
        var dist = 70 + Math.random() * 110;
        var dx = Math.cos(ang) * dist;
        var dy = Math.sin(ang) * dist - 20;
        var a = el.animate([
          { transform: 'translate(-50%,-50%) scale(0.3)', opacity: 0 },
          { transform: 'translate(calc(-50% + ' + (dx * 0.6) + 'px),calc(-50% + ' + (dy * 0.6) + 'px)) scale(1.2)', opacity: 1, offset: 0.3 },
          { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + (dy + 65) + 'px)) scale(0.8)', opacity: 0 }
        ], { duration: 920 + Math.random() * 320, easing: 'cubic-bezier(.16,1,.3,1)' });
        a.onfinish = function () { el.remove(); };
      })(i);
    }
  }

  function applyGlobalSeasonThemeV24(themeId) {
    var theme = findTheme(themeId);
    document.documentElement.setAttribute('data-season', theme.id);
    mountFxLayer(theme);
    updateChromeBadges(theme);
    return theme;
  }

  function getAppState() {
    if (typeof state !== 'undefined' && state) return state;
    return (typeof window.state === 'object' && window.state) ? window.state : null;
  }

  function setGlobalSeasonThemeV24(themeId) {
    if (!canAdminSwitch()) {
      toast('⛔ Chỉ tài khoản Admin mới có quyền đổi chủ đề toàn hệ thống!');
      return false;
    }
    var theme = findTheme(themeId);
    var rec = { id: theme.id, updatedAt: Date.now(), updatedBy: 'admin' };
    writeStoredRecord(rec);
    applyGlobalSeasonThemeV24(theme.id);
    previewSeasonBurst(theme);
    if (typeof window.pushGlobalSeasonToCloudV24 === 'function') {
      Promise.resolve(window.pushGlobalSeasonToCloudV24(rec)).catch(function () {});
    }
    toast(theme.icon + ' Đã chuyển toàn bộ hệ thống sang chủ đề "' + theme.name + '"! Mọi người dùng sẽ thấy ngay.');
    var st = getAppState();
    if (st && st.nav === 'admin' && typeof window.render === 'function') {
      window.render();
    }
    return true;
  }

  function onCloudSeasonSyncV24(remoteRec) {
    if (!remoteRec || typeof remoteRec !== 'object' || !remoteRec.id) return false;
    var remoteTheme = findTheme(remoteRec.id);
    var remoteTs = Number(remoteRec.updatedAt) || 0;
    var local = readStoredRecord();
    if (remoteTs < local.updatedAt && local.updatedAt > 0) return false;
    if (remoteTheme.id === local.id && remoteTs === local.updatedAt) return false;

    writeStoredRecord({ id: remoteTheme.id, updatedAt: remoteTs || Date.now(), updatedBy: String(remoteRec.updatedBy || 'admin') });
    applyGlobalSeasonThemeV24(remoteTheme.id);

    // Refresh compact Home seasonal strip in-place without disrupting typing or active quizzes
    var existingStrip = document.getElementById('tamn-season-home-strip');
    var st = getAppState();
    if (existingStrip) {
      var nextHtml = renderSeasonHomeStripV24();
      if (nextHtml) existingStrip.outerHTML = nextHtml;
      else existingStrip.remove();
    } else if (st && st.nav === 'home' && typeof window.render === 'function') {
      window.render();
    }
    return true;
  }

  function renderSeasonHomeStripV24() {
    var theme = getActiveTheme();
    if (theme.id === 'default') return '';
    return (
      '<section id="tamn-season-home-strip" class="tamn-season-strip" data-astryx-media="dark" aria-label="Chủ đề mùa và lễ hội đang diễn ra">' +
        '<div class="flex items-center gap-3 min-w-0">' +
          '<span class="tamn-season-strip__ico shrink-0" aria-hidden="true">' + escHtml(theme.icon) + '</span>' +
          '<div class="min-w-0">' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<strong class="text-sm font-black tracking-tight">' + escHtml(theme.name) + '</strong>' +
              '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/15 border border-white/25">' + escHtml(theme.travelRoute) + '</span>' +
            '</div>' +
            '<p class="text-xs opacity-90 truncate sm:whitespace-normal">' + escHtml(theme.greeting) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="flex items-center gap-1.5 text-lg shrink-0" aria-hidden="true">' +
          theme.icons.map(function (ic) { return '<span>' + ic + '</span>'; }).join('') +
        '</div>' +
      '</section>'
    );
  }

  function renderThemeCard(t, activeId) {
    var isActive = t.id === activeId;
    return (
      '<button type="button" onclick="setGlobalSeasonThemeV24(\'' + escHtml(t.id) + '\')" ' +
        'data-season-card="' + escHtml(t.id) + '" data-active="' + (isActive ? 'true' : 'false') + '" ' +
        'class="tamn-season-card text-left overflow-hidden flex flex-col cursor-pointer min-h-[44px] w-full">' +
        '<div class="h-20 p-3 flex flex-col justify-between text-white relative" style="background:' + escHtml(t.swatch) + ';">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<span class="text-2xl leading-none" aria-hidden="true">' + escHtml(t.icon) + '</span>' +
            '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/35 border border-white/25">' + escHtml(t.flightCode) + '</span>' +
          '</div>' +
          '<div class="flex items-center gap-1 text-sm" aria-hidden="true">' +
            t.icons.slice(0, 5).map(function (ic) { return '<span>' + ic + '</span>'; }).join('') +
          '</div>' +
        '</div>' +
        '<div class="p-3.5 space-y-2 flex-1 flex flex-col justify-between w-full">' +
          '<div class="space-y-1">' +
            '<div class="font-black text-sm text-[var(--color-text-primary)]">' + escHtml(t.name) + '</div>' +
            '<div class="text-[11px] font-mono font-bold text-[var(--color-text-accent)]">' + escHtml(t.travelRoute) + '</div>' +
            '<p class="text-[11px] text-[var(--color-text-secondary)] leading-snug">' + escHtml(t.tagline) + '</p>' +
          '</div>' +
          '<div class="flex items-center justify-between gap-2 pt-1 text-[11px] font-bold">' +
            '<span class="text-[var(--color-text-secondary)] truncate min-w-0">✨ ' + escHtml(t.fxLabel) + '</span>' +
            (isActive
              ? '<span class="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px]">✓ Đang bật</span>'
              : '<span class="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full bg-[var(--content)] text-[var(--color-text-primary)] border border-[var(--border)] text-[10px]">Áp dụng →</span>') +
          '</div>' +
        '</div>' +
      '</button>'
    );
  }

  function renderAdminSeasonStudioV24() {
    var cur = getActiveTheme();
    var rec = readStoredRecord();
    var seasons = SEASONAL_THEMES_V24.filter(function (t) { return t.group === 'season'; });
    var holidays = SEASONAL_THEMES_V24.filter(function (t) { return t.group === 'holiday'; });
    var updatedLabel = rec.updatedAt ? new Date(rec.updatedAt).toLocaleString('vi-VN') : 'Chưa đổi lần nào';
    var cloudOn = typeof window.isCloudEnabled === 'function' && window.isCloudEnabled();

    return (
      '<section id="admin-season-studio" class="space-y-5">' +
        '<div class="rounded-2xl p-5 text-white border border-white/15 shadow-med space-y-3" data-astryx-media="dark" style="background:' + escHtml(cur.swatch) + ';">' +
          '<div class="flex flex-wrap items-start justify-between gap-3">' +
            '<div class="space-y-1 min-w-0">' +
              '<div class="text-[11px] font-extrabold uppercase tracking-wider opacity-90">🎨 TRUNG TÂM CHỦ ĐỀ TOÀN HỆ THỐNG (CHỈ ADMIN)</div>' +
              '<h2 class="text-lg sm:text-xl font-black flex items-center gap-2">' +
                '<span>' + escHtml(cur.icon) + '</span>' +
                '<span>Đang áp dụng: ' + escHtml(cur.name) + '</span>' +
              '</h2>' +
              '<div class="text-xs opacity-90">' + escHtml(cur.travelRoute) + ' • ' + escHtml(cur.greeting) + '</div>' +
            '</div>' +
            '<div class="flex flex-wrap gap-2">' +
              '<button type="button" onclick="window.previewGlobalSeasonBurstV24()" class="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold cursor-pointer">✨ Xem hiệu ứng</button>' +
              '<button type="button" onclick="setGlobalSeasonThemeV24(\'default\')" class="min-h-[40px] px-3.5 py-2 rounded-xl bg-black/35 hover:bg-black/50 border border-white/25 text-white text-xs font-bold cursor-pointer">✈️ Mặc định</button>' +
            '</div>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2 text-[11px] font-bold pt-1">' +
            '<span class="px-2.5 py-1 rounded-full bg-black/25 border border-white/20">' + (cloudOn ? '🟢 Tự động đồng bộ tới mọi học viên' : '⚠️ Đang lưu cục bộ (chưa bật Cloud)') + '</span>' +
            '<span class="px-2.5 py-1 rounded-full bg-black/25 border border-white/20">🕒 Cập nhật: ' + escHtml(updatedLabel) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="space-y-2.5">' +
          '<h3 class="text-sm sm:text-base font-black text-[var(--color-text-primary)]">🌍 4 Mùa Du Lịch Trong Năm (1 chạm đổi toàn web)</h3>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">' +
            seasons.map(function (t) { return renderThemeCard(t, cur.id); }).join('') +
          '</div>' +
        '</div>' +

        '<div class="space-y-2.5">' +
          '<h3 class="text-sm sm:text-base font-black text-[var(--color-text-primary)]">🎉 4 Kì Lễ Lớn Trong Năm (Kết hợp Du Lịch)</h3>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">' +
            holidays.map(function (t) { return renderThemeCard(t, cur.id); }).join('') +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  window.SEASONAL_THEMES_V24 = SEASONAL_THEMES_V24;
  window.getGlobalSeasonRecordV24 = readStoredRecord;
  window.getGlobalSeasonThemeV24 = getActiveTheme;
  window.getSeasonBurstGlyphsV24 = function () {
    var t = getActiveTheme();
    return t && t.burstGlyphs ? t.burstGlyphs : null;
  };
  window.applyGlobalSeasonThemeV24 = applyGlobalSeasonThemeV24;
  window.setGlobalSeasonThemeV24 = setGlobalSeasonThemeV24;
  window.onCloudSeasonSyncV24 = onCloudSeasonSyncV24;
  window.renderSeasonHomeStripV24 = renderSeasonHomeStripV24;
  window.renderAdminSeasonStudioV24 = renderAdminSeasonStudioV24;
  window.previewGlobalSeasonBurstV24 = function () {
    var t = getActiveTheme();
    if (t.id === 'default') {
      toast('✈️ Giao diện mặc định dùng hiệu ứng mây bay & máy bay chuẩn.');
      return;
    }
    previewSeasonBurst(t);
  };

  window.addEventListener('storage', function (ev) {
    if (ev && ev.key === STORAGE_KEY) {
      applyGlobalSeasonThemeV24(readStoredRecord().id);
    }
  });

  function boot() {
    applyGlobalSeasonThemeV24(readStoredRecord().id);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
