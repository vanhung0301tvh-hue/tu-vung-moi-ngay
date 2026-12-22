/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v23.0 — ASTRYX AVIATION & CLOUDSCAPE VISUAL KIT
 * Exports:
 *   - window.isImeKeyEvent(e)
 *   - window.getTamnThemeMode() / setTamnThemeMode(mode) / cycleTamnThemeMode()
 *   - window.TamnAviation {
 *       cloudSvg, planeSvg, cloudBackdropHtml, skyHeaderHtml,
 *       flightHeroPassHtml, jetProgressHtml, flightStepperHtml,
 *       radarVisualizerMarkup, emptyStateFlightHtml,
 *       setFocusMode, toggleSideNavCollapse, cycleThemeMode, mountSkyBackdrop
 *     }
 * ========================================================================== */
(function () {
  'use strict';

  var SETTINGS_KEY = 'tamn_settings_v1';
  var RAIL_KEY = 'tamn_rail_collapsed_v1';
  var _uid = 0;

  function uid(prefix) {
    _uid += 1;
    return String(prefix || 'tamn') + '-' + _uid;
  }

  /* Private XSS escaper: preserves 0, never overwrites app.js global escapeHtml */
  function escHtml(v) {
    if (v === null || v === undefined) return '';
    return String(v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeClass(cls) {
    return cls ? ' ' + escHtml(String(cls).trim()) : '';
  }

  function safeHandlerExpr(fnName) {
    if (!fnName) return '';
    var s = String(fnName).trim();
    return /^[A-Za-z_$][A-Za-z0-9_$.]*$/.test(s) ? s : '';
  }

  /* === 1. Canonical Astryx IME Guard (Vietnamese / CJK safe) === */
  window.isImeKeyEvent = function isImeKeyEvent(e) {
    return Boolean(e && (e.isComposing === true || e.keyCode === 229));
  };

  /* === 2. Theme Mode Management (Light / Dark / System) === */
  function normalizeThemeMode(mode) {
    return mode === 'light' || mode === 'dark' || mode === 'system' ? mode : 'light';
  }

  function readStoredSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return {};
  }

  function getResolvedTheme(mode) {
    if (mode === 'dark') return 'dark';
    if (mode === 'light') return 'light';
    try {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    } catch (e) {
      return 'light';
    }
  }

  function updateThemeMeta(mode) {
    var resolved = getResolvedTheme(mode);
    var color = resolved === 'dark' ? '#09111E' : '#0064E0';
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    if (!metas.length) return;
    for (var i = 0; i < metas.length; i += 1) {
      var m = metas[i];
      if (!m.hasAttribute('media')) {
        m.setAttribute('content', color);
      } else if (mode !== 'system') {
        m.setAttribute('content', color);
      } else {
        var media = m.getAttribute('media') || '';
        m.setAttribute('content', media.indexOf('dark') !== -1 ? '#09111E' : '#0064E0');
      }
    }
  }

  function themeIconSvg(mode) {
    if (mode === 'dark') {
      return '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">' +
        '<path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2a6.6 6.6 0 1 0 8.4 8.4Z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</svg>';
    }
    if (mode === 'system') {
      return '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">' +
        '<rect x="2.5" y="3.5" width="15" height="10" rx="2" stroke="currentColor" stroke-width="1.6"/>' +
        '<path d="M7 16.5h6M10 13.5v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
        '</svg>';
    }
    return '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">' +
      '<circle cx="10" cy="10" r="3.6" stroke="currentColor" stroke-width="1.7"/>' +
      '<path d="M10 2.2v2M10 15.8v2M2.2 10h2M15.8 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M15.5 4.5l-1.4 1.4M5.9 14.1l-1.4 1.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
      '</svg>';
  }

  function syncThemeControls(mode) {
    var labels = { light: 'Sáng', dark: 'Tối', system: 'Hệ thống' };
    var nextLabel = { light: 'Chuyển sang chế độ Tối', dark: 'Chuyển sang chế độ Hệ thống', system: 'Chuyển sang chế độ Sáng' };
    var btn = document.getElementById('top-theme-btn');
    if (btn) {
      btn.setAttribute('data-theme-mode', mode);
      btn.setAttribute('aria-label', 'Giao diện: ' + labels[mode] + ' — ' + nextLabel[mode]);
      btn.setAttribute('title', 'Giao diện: ' + labels[mode] + ' (bấm để đổi Sáng / Tối / Hệ thống)');
      var icoSlot = btn.querySelector('[data-theme-icon]');
      var lblSlot = btn.querySelector('[data-theme-label]');
      if (icoSlot) icoSlot.innerHTML = themeIconSvg(mode);
      if (lblSlot) lblSlot.textContent = labels[mode];
    }

    var opts = document.querySelectorAll('[data-tamn-theme-opt]');
    for (var i = 0; i < opts.length; i += 1) {
      var el = opts[i];
      var active = el.getAttribute('data-tamn-theme-opt') === mode;
      el.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (active) el.setAttribute('data-selected', 'selected');
      else el.removeAttribute('data-selected');
    }
  }

  window.getTamnThemeMode = function getTamnThemeMode() {
    var stored = readStoredSettings();
    return normalizeThemeMode(stored.themeMode);
  };

  window.setTamnThemeMode = function setTamnThemeMode(mode) {
    var normalized = normalizeThemeMode(mode);
    var root = document.documentElement;
    root.setAttribute('data-astryx-theme', 'aviation');
    if (normalized === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', normalized);

    /* Preserve typingSound & animations defaults so app.js:190/2105 never flip them off */
    var stored = readStoredSettings();
    var merged = Object.assign(
      { typingSound: true, animations: true },
      stored,
      { themeMode: normalized }
    );
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    } catch (e) {}

    try {
      if (typeof state !== 'undefined' && state && state.settings) {
        state.settings.themeMode = normalized;
      }
      if (window.state && window.state.settings) {
        window.state.settings.themeMode = normalized;
      }
    } catch (e) {}

    updateThemeMeta(normalized);
    syncThemeControls(normalized);
    return normalized;
  };

  window.cycleTamnThemeMode = function cycleTamnThemeMode() {
    var cur = window.getTamnThemeMode();
    var next = cur === 'light' ? 'dark' : cur === 'dark' ? 'system' : 'light';
    return window.setTamnThemeMode(next);
  };

  /* === 3. Vector Airplanes & Clouds Builders (Unique <defs> IDs) === */
  function cloudSvg(variant, className) {
    var v = variant || 'cumulus';
    var cls = safeClass(className);
    var gradId = uid('tamn-cld-g');

    if (v === 'cirrus') {
      return (
        '<svg class="tamn-svg-cloud tamn-svg-cloud--cirrus' + cls + '" viewBox="0 0 240 36" fill="none" aria-hidden="true">' +
        '<defs><linearGradient id="' + gradId + '" x1="0" y1="0" x2="240" y2="0" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="var(--tamn-cloud-fill)" stop-opacity="0"/>' +
        '<stop offset="35%" stop-color="var(--tamn-cloud-fill)" stop-opacity="0.9"/>' +
        '<stop offset="70%" stop-color="var(--tamn-cloud-rim)" stop-opacity="0.75"/>' +
        '<stop offset="100%" stop-color="var(--tamn-cloud-fill)" stop-opacity="0"/>' +
        '</linearGradient></defs>' +
        '<path d="M10 22 C54 8, 128 10, 198 18 C214 20, 226 16, 234 12 C214 24, 152 28, 72 26 C44 25, 22 26, 10 22 Z" fill="url(#' + gradId + ')"/>' +
        '<path d="M44 13 C92 4, 154 6, 206 11" stroke="var(--tamn-cloud-rim)" stroke-width="1.2" stroke-linecap="round" opacity="0.65"/>' +
        '</svg>'
      );
    }

    if (v === 'cumulus-wide') {
      return (
        '<svg class="tamn-svg-cloud tamn-svg-cloud--wide' + cls + '" viewBox="0 0 280 110" fill="none" aria-hidden="true">' +
        '<defs><linearGradient id="' + gradId + '" x1="140" y1="14" x2="140" y2="98" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="var(--tamn-cloud-fill)"/>' +
        '<stop offset="100%" stop-color="var(--tamn-cloud-shadow)"/>' +
        '</linearGradient></defs>' +
        '<path d="M42 92 H236 C255 92 268 80 268 65 C268 51 256 40 240 40 C235 23 217 14 196 18 C184 8 164 6 148 16 C135 8 114 10 102 22 C86 18 68 27 62 43 C42 43 26 56 26 71 C26 83 33 92 42 92 Z" fill="url(#' + gradId + ')" stroke="var(--tamn-cloud-rim)" stroke-width="1.2"/>' +
        '<path d="M46 92 H232 C245 92 256 85 260 76 C224 85 96 86 38 80 C40 87 42 92 46 92 Z" fill="var(--tamn-cloud-shadow)" opacity="0.48"/>' +
        '</svg>'
      );
    }

    if (v === 'cluster') {
      return (
        '<svg class="tamn-svg-cloud tamn-svg-cloud--cluster' + cls + '" viewBox="0 0 220 100" fill="none" aria-hidden="true">' +
        '<defs><linearGradient id="' + gradId + '" x1="110" y1="14" x2="110" y2="92" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="var(--tamn-cloud-fill)"/>' +
        '<stop offset="100%" stop-color="var(--tamn-cloud-shadow)"/>' +
        '</linearGradient></defs>' +
        '<path d="M22 68 H108 C119 68 126 61 126 52 C126 44 119 37 109 37 C105 26 94 20 82 22 C73 16 60 18 54 27 C42 26 32 34 30 45 C18 46 12 52 12 59 C12 64 16 68 22 68 Z" fill="var(--tamn-cloud-fill)" opacity="0.72"/>' +
        '<path d="M74 90 H196 C209 90 216 82 216 72 C216 62 208 54 196 54 C192 41 178 33 163 36 C153 26 135 26 125 38 C112 36 99 44 95 56 C80 57 68 65 68 76 C68 84 70 90 74 90 Z" fill="url(#' + gradId + ')" stroke="var(--tamn-cloud-rim)" stroke-width="1.2"/>' +
        '</svg>'
      );
    }

    /* Default: sculpted cumulus */
    return (
      '<svg class="tamn-svg-cloud tamn-svg-cloud--cumulus' + cls + '" viewBox="0 0 220 96" fill="none" aria-hidden="true">' +
      '<defs><linearGradient id="' + gradId + '" x1="110" y1="12" x2="110" y2="88" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0%" stop-color="var(--tamn-cloud-fill)"/>' +
      '<stop offset="100%" stop-color="var(--tamn-cloud-shadow)"/>' +
      '</linearGradient></defs>' +
      '<path d="M36 84 H184 C199 84 210 73 210 60 C210 47 199 37 184 37 C179 21 163 12 145 16 C133 7 114 8 102 19 C88 15 72 23 66 37 C46 37 30 49 30 64 C30 75 32 84 36 84 Z" fill="url(#' + gradId + ')" stroke="var(--tamn-cloud-rim)" stroke-width="1.2"/>' +
      '<path d="M40 84 H180 C193 84 202 78 205 70 C172 78 84 78 35 73 C36 79 38 84 40 84 Z" fill="var(--tamn-cloud-shadow)" opacity="0.45"/>' +
      '</svg>'
    );
  }

  function planeSvg(variant, className) {
    var v = variant || 'jetliner';
    var cls = safeClass(className);
    var wingGrad = uid('tamn-pln-w');

    if (v === 'badge') {
      return (
        '<svg class="tamn-svg-plane tamn-svg-plane--badge' + cls + '" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
        '<path d="M21.5 11.2c.6.3.6 1.3 0 1.6l-6.4 1.6-4.4 6.6c-.2.3-.6.5-1 .5H8.2c-.5 0-.8-.5-.6-1l2.2-5.9-4.5.9-1.6 2.1c-.2.3-.5.4-.8.4H2c-.4 0-.7-.4-.6-.8l1.2-3.6-1.2-3.6c-.1-.4.2-.8.6-.8h.9c.3 0 .6.1.8.4l1.6 2.1 4.5.9-2.2-5.9c-.2-.5.1-1 .6-1h1.5c.4 0 .8.2 1 .5l4.4 6.6 6.4 1.6Z" fill="currentColor"/>' +
        '</svg>'
      );
    }

    if (v === 'paper') {
      return (
        '<svg class="tamn-svg-plane tamn-svg-plane--paper' + cls + '" viewBox="0 0 80 60" fill="none" aria-hidden="true">' +
        '<defs><linearGradient id="' + wingGrad + '" x1="8" y1="10" x2="72" y2="52" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="currentColor" stop-opacity="0.95"/>' +
        '<stop offset="100%" stop-color="var(--color-accent)" stop-opacity="0.72"/>' +
        '</linearGradient></defs>' +
        '<path d="M6 28 L74 8 L48 52 L34 36 L6 28 Z" fill="url(#' + wingGrad + ')"/>' +
        '<path d="M74 8 L34 36 L38 49 L48 52 L74 8 Z" fill="currentColor" opacity="0.55"/>' +
        '<path d="M34 36 L74 8" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" opacity="0.75"/>' +
        '</svg>'
      );
    }

    if (v === 'ascending') {
      return (
        '<svg class="tamn-svg-plane tamn-svg-plane--ascending' + cls + '" viewBox="0 0 64 40" fill="none" aria-hidden="true">' +
        '<defs><linearGradient id="' + wingGrad + '" x1="6" y1="30" x2="60" y2="8" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0%" stop-color="currentColor" stop-opacity="0.88"/>' +
        '<stop offset="100%" stop-color="currentColor"/>' +
        '</linearGradient></defs>' +
        '<g transform="rotate(-18 32 20)">' +
        '<path d="M8 22 L15 12 L19 12 L16 20 L34 18 L27 7 L32 7 L43 17 L55 16 C58.5 16 61 17.6 61 19.6 C61 21.5 58.2 22.8 54.5 23 L41 24 L31 33 L26.5 33 L33 24 L16 25 L12 28 L9 28 L11 24 L8 22 Z" fill="url(#' + wingGrad + ')"/>' +
        '<path d="M51.5 18.2 H56.2" stroke="var(--color-background-surface)" stroke-width="1.5" stroke-linecap="round" opacity="0.9"/>' +
        '<path d="M14 14 L17.5 14 L15.5 19" stroke="var(--color-accent)" stroke-width="1.5" stroke-linecap="round"/>' +
        '</g>' +
        '</svg>'
      );
    }

    /* Default: sleek cruising twin-engine commercial jetliner */
    return (
      '<svg class="tamn-svg-plane tamn-svg-plane--jetliner' + cls + '" viewBox="0 0 64 36" fill="none" aria-hidden="true">' +
      '<defs><linearGradient id="' + wingGrad + '" x1="4" y1="18" x2="62" y2="18" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0%" stop-color="currentColor" stop-opacity="0.85"/>' +
      '<stop offset="100%" stop-color="currentColor"/>' +
      '</linearGradient></defs>' +
      '<path d="M6 19.5 L12 9.5 L16.2 9.5 L14.4 17.5 L32 16.8 L24.5 5.5 L29.5 5.5 L41.5 16.5 L54.5 16.2 C58.2 16.2 61 17.6 61 19.4 C61 21.2 58.2 22.4 54.2 22.4 L40.5 22.5 L30.5 31.5 L26 31.5 L32.2 22.6 L14.8 22.6 L11.4 25.4 L8.4 25.4 L10.2 21.8 L6 19.5 Z" fill="url(#' + wingGrad + ')"/>' +
      '<path d="M52 18.1 H56.6" stroke="var(--color-background-surface)" stroke-width="1.5" stroke-linecap="round" opacity="0.9"/>' +
      '<ellipse cx="36" cy="24.2" rx="3.2" ry="1.3" fill="var(--color-accent)" opacity="0.9"/>' +
      '</svg>'
    );
  }

  function cloudBackdropLayersHtml() {
    var contrailId = uid('tamn-sky-trail');
    return (
      '<div class="tamn-vua-mesh" aria-hidden="true"><i></i><i></i><i></i></div>' +
      '<div class="tamn-sky-layer tamn-sky-layer--cirrus">' +
        cloudSvg('cirrus', 'tamn-sky-cirrus-a') +
        cloudSvg('cirrus', 'tamn-sky-cirrus-b') +
      '</div>' +
      '<div class="tamn-sky-layer tamn-sky-layer--clouds-far">' +
        cloudSvg('cumulus', 'tamn-sky-cloud-far-1') +
        cloudSvg('cumulus-wide', 'tamn-sky-cloud-far-2') +
      '</div>' +
      '<div class="tamn-sky-layer tamn-sky-layer--plane">' +
        '<svg class="tamn-sky-contrail-svg" viewBox="0 0 1440 280" preserveAspectRatio="none" fill="none" aria-hidden="true">' +
          '<defs><linearGradient id="' + contrailId + '" x1="0" y1="160" x2="1440" y2="60" gradientUnits="userSpaceOnUse">' +
            '<stop offset="0%" stop-color="var(--tamn-contrail)" stop-opacity="0"/>' +
            '<stop offset="30%" stop-color="var(--tamn-contrail)" stop-opacity="0.85"/>' +
            '<stop offset="80%" stop-color="var(--tamn-contrail)" stop-opacity="0.55"/>' +
            '<stop offset="100%" stop-color="var(--tamn-contrail)" stop-opacity="0"/>' +
          '</linearGradient></defs>' +
          '<path d="M -40 165 Q 340 42 740 112 T 1500 54" stroke="url(#' + contrailId + ')" stroke-width="2" stroke-dasharray="7 8" stroke-linecap="round"/>' +
        '</svg>' +
        '<div class="tamn-sky-cruise-jet">' + planeSvg('jetliner') + '</div>' +
      '</div>' +
      '<div class="tamn-sky-layer tamn-sky-layer--clouds-near">' +
        cloudSvg('cumulus-wide', 'tamn-sky-cloud-near-1') +
        cloudSvg('cumulus', 'tamn-sky-cloud-near-2') +
      '</div>'
    );
  }

  function cloudBackdropHtml() {
    return (
      '<div id="tamn-sky-backdrop" class="tamn-sky-backdrop" aria-hidden="true">' +
        cloudBackdropLayersHtml() +
      '</div>'
    );
  }

  function skyHeaderHtml(opts) {
    var o = opts || {};
    var kicker = o.kicker ? '<div class="tamn-kicker">' + escHtml(o.kicker) + '</div>' : '';
    var title = '<h1 class="tamn-sky-header__title">' + escHtml(o.title || '') + '</h1>';
    var subtitle = o.subtitle ? '<p class="tamn-sky-header__subtitle">' + escHtml(o.subtitle) + '</p>' : '';
    var stats = o.statsHtml ? '<div class="tamn-sky-header__meta">' + o.statsHtml + '</div>' : '';
    var actions = o.actionsHtml ? '<div class="tamn-sky-header__meta">' + o.actionsHtml + '</div>' : '';
    var planeVar = o.planeVariant || 'ascending';
    var extra = safeClass(o.extraClass);

    return (
      '<header class="tamn-sky-header astryx-card' + extra + '">' +
        '<div class="tamn-sky-header__art" aria-hidden="true">' +
          cloudSvg('cluster', 'tamn-header-cloud') +
          planeSvg(planeVar, 'tamn-header-plane') +
        '</div>' +
        '<div class="tamn-sky-header__body">' +
          kicker +
          title +
          subtitle +
          stats +
        '</div>' +
        actions +
      '</header>'
    );
  }

  function jetProgressHtml(opts) {
    var o = opts || {};
    var max = Number(o.max);
    if (!Number.isFinite(max) || max <= 0) max = 100;
    var val = Number(o.value);
    if (!Number.isFinite(val)) val = 0;
    var clamped = Math.max(0, Math.min(max, val));
    var pct = Math.round((clamped / max) * 100);
    var status = escHtml(o.status || 'accent');
    var idAttr = o.id ? ' id="' + escHtml(o.id) + '"' : '';
    var labelText = o.label ? escHtml(o.label) : '';
    var showHead = (!o.isLabelHidden && labelText) || o.hasValueLabel;

    var headHtml = showHead
      ? '<div class="tamn-jet-progress__head">' +
          '<span>' + (!o.isLabelHidden ? labelText : '') + '</span>' +
          (o.hasValueLabel ? '<span>' + pct + '%</span>' : '') +
        '</div>'
      : '';

    var marksHtml = '';
    if (Array.isArray(o.marks) && o.marks.length) {
      var markItems = [];
      for (var i = 0; i < o.marks.length; i += 1) {
        var m = o.marks[i];
        var mText = typeof m === 'string' ? m : (m && (m.label || m.title)) || '';
        markItems.push('<span class="tamn-jet-mark">' + escHtml(mText) + '</span>');
      }
      marksHtml = '<div class="tamn-jet-marks">' + markItems.join('') + '</div>';
    }

    return (
      '<div' + idAttr + ' class="astryx-progress-bar tamn-jet-progress" data-variant="' + status + '"' +
      ' role="progressbar" aria-valuemin="0" aria-valuemax="' + escHtml(max) + '" aria-valuenow="' + escHtml(clamped) + '"' +
      (labelText ? ' aria-label="' + labelText + '"' : '') +
      ' style="--tamn-progress:' + pct + '%;">' +
        headHtml +
        '<div class="tamn-jet-track-wrap">' +
          '<div class="astryx-progress-bar-track">' +
            '<div class="astryx-progress-bar-fill" style="width:' + pct + '%;"></div>' +
          '</div>' +
          '<span class="tamn-jet-tip" aria-hidden="true">' + planeSvg('badge') + '</span>' +
        '</div>' +
        marksHtml +
      '</div>'
    );
  }

  function flightHeroPassHtml(opts) {
    var o = opts || {};
    var origin = escHtml(o.origin || 'HAN');
    var dest = escHtml(o.dest || o.targetExam || 'IELTS');
    var callsign = escHtml(o.callsign || 'VN-01');
    var userName = escHtml(o.userName || 'Học viên');
    var greeting = o.greeting ? escHtml(o.greeting) : ('Chào mừng ' + userName + ' lên khoang bay');
    var subtitle = escHtml(o.subtitle || 'Cất cánh chinh phục 6 kỹ năng Tiếng Anh mỗi ngày cùng AI.');
    var streak = o.streak === 0 ? '0' : escHtml(o.streak || 0);
    var coins = o.coins != null ? escHtml(o.coins) : (o.xp != null ? escHtml(o.xp) : '0');
    var grindPts = o.grindPts != null ? escHtml(o.grindPts) : (o.xp != null ? escHtml(o.xp) : '0');

    var planHtml = o.planBadgeHtml
      ? o.planBadgeHtml
      : (o.planBadge ? '<span class="astryx-badge" data-variant="info">' + escHtml(o.planBadge) + '</span>' : '');

    var ctaHtml = o.ctaHtml || '';
    if (!ctaHtml && o.ctaLabel) {
      var onclickAttr = o.ctaOnclick ? ' onclick="' + escHtml(o.ctaOnclick) + '"' : '';
      ctaHtml = '<button type="button" class="astryx-button" data-variant="primary" data-size="lg"' + onclickAttr + '>' +
        escHtml(o.ctaLabel) + '</button>';
    }

    var progressHtml = '';
    if (o.progressPct !== undefined && o.progressPct !== null && o.progressPct !== '') {
      progressHtml = jetProgressHtml({
        value: Number(o.progressPct) || 0,
        max: 100,
        label: 'Tiến độ chặng bay',
        hasValueLabel: true,
        status: 'accent'
      });
    }

    var arcGrad = uid('tamn-bp-arc');
    var avatarSlot = o.avatarHtml
      ? o.avatarHtml
      : '<div class="astryx-avatar" data-size="lg">' + escHtml(String(o.userName || 'T').slice(0, 1).toUpperCase()) + '</div>';

    return (
      '<section class="tamn-boarding-pass tamn-t3" aria-label="Thẻ lên máy bay học tập">' +
        '<div class="tamn-bp-stage" data-astryx-media="dark">' +
          '<div class="astryx-vstack" data-gap="2">' +
            '<div class="tamn-kicker" style="color:var(--color-text-accent);">CHUYẾN BAY HỌC TẬP • ' + callsign + ' • ' + origin + ' → ' + dest + '</div>' +
            '<h1 class="astryx-heading" data-level="1" style="color:var(--color-text-primary);font-size:clamp(1.375rem,2.6vw,1.875rem);">' + greeting + '</h1>' +
            '<p class="astryx-text" style="color:var(--color-text-secondary);max-inline-size:52ch;">' + subtitle + '</p>' +
          '</div>' +
          '<div class="tamn-bp-arc-stage">' +
            '<span class="tamn-spark" aria-hidden="true" style="left:6%;top:14%;--sp-size:10px;--sp-c:#fff;--sp-dur:2.6s;--sp-del:.2s;"></span>' +
            '<span class="tamn-spark" aria-hidden="true" style="left:48%;top:10%;--sp-size:13px;--sp-c:var(--tamn-vua-a1);--sp-dur:3.1s;--sp-del:.9s;"></span>' +
            '<span class="tamn-spark" aria-hidden="true" style="left:82%;top:16%;--sp-size:9px;--sp-c:#FFE27A;--sp-dur:2.4s;--sp-del:1.4s;"></span>' +
            '<span class="tamn-spark" aria-hidden="true" style="left:26%;top:72%;--sp-size:11px;--sp-c:#7DD3FC;--sp-dur:3.4s;--sp-del:.5s;"></span>' +
            '<svg class="tamn-bp-arc-svg" viewBox="0 0 360 96" fill="none" aria-hidden="true">' +
              '<defs><linearGradient id="' + arcGrad + '" x1="20" y1="76" x2="330" y2="48" gradientUnits="userSpaceOnUse">' +
                '<stop offset="0%" stop-color="#7DD3FC" stop-opacity="0.25"/>' +
                '<stop offset="60%" stop-color="#FFFFFF" stop-opacity="0.9"/>' +
                '<stop offset="100%" stop-color="#38BDF8" stop-opacity="0.45"/>' +
              '</linearGradient></defs>' +
              '<g opacity="0.45" transform="translate(8 34) scale(0.42)">' + cloudSvg('cumulus') + '</g>' +
              '<g opacity="0.52" transform="translate(232 22) scale(0.48)">' + cloudSvg('cumulus') + '</g>' +
              '<circle cx="20" cy="76" r="4" fill="#7DD3FC"/>' +
              '<circle cx="330" cy="48" r="4" fill="#38BDF8"/>' +
              '<path class="tamn-flight-arc" d="M 20 76 Q 170 10 330 48" stroke="url(#' + arcGrad + ')" stroke-width="2" stroke-dasharray="5 6" stroke-linecap="round"/>' +
            '</svg>' +
            '<div class="tamn-arc-jet" aria-hidden="true">' + planeSvg('jetliner') + '</div>' +
            '<span class="tamn-fl" role="button" tabindex="0" aria-label="Chặng bay London IELTS 8.5" data-fl-title="🇬🇧 LONDON • IELTS 8.5" data-fl-sub="Chặng bay học thuật: Luyện 4 kỹ năng Đọc, Nghe, Nói, Viết chuẩn Cambridge." data-fl-route="exams" style="left:16%;top:28%;--dp:18;--r:-5deg;">' +
              '<span class="tamn-pop" style="--d:.12s;--bt:3.4s;"><span class="tamn-bub">🇬🇧 LONDON • IELTS</span></span>' +
            '</span>' +
            '<span class="tamn-fl" role="button" tabindex="0" data-m="0" aria-label="Chặng bay New York SAT 1550" data-fl-title="🇺🇸 NEW YORK • SAT 1550" data-fl-sub="Kho đề SAT & từ vựng học thuật tăng tốc theo lộ trình." data-fl-route="vocab" style="left:44%;top:20%;--dp:24;--r:3deg;">' +
              '<span class="tamn-pop" style="--d:.18s;--bt:3.9s;"><span class="tamn-bub">🇺🇸 NYC • SAT 1550</span></span>' +
            '</span>' +
            '<span class="tamn-fl" role="button" tabindex="0" aria-label="Chặng bay Tokyo TOEIC 990" data-fl-title="🇯🇵 TOKYO • TOEIC 990" data-fl-sub="700+ đề TOEIC Reading & Listening cùng từ vựng doanh nghiệp." data-fl-route="reading" style="left:72%;top:24%;--dp:22;--r:-3deg;">' +
              '<span class="tamn-pop" style="--d:.24s;--bt:3.6s;"><span class="tamn-bub">🇯🇵 TOKYO • TOEIC</span></span>' +
            '</span>' +
            '<span class="tamn-fl" role="button" tabindex="0" data-m="0" aria-label="Chặng bay Paris Phim CEFR C1-C2" data-fl-title="🇫🇷 PARIS • CEFR C2" data-fl-sub="16 bộ phim kinh điển chuẩn A1 → C2 với phụ đề song ngữ thông minh." data-fl-route="listening" style="left:86%;top:72%;--dp:26;--r:5deg;">' +
              '<span class="tamn-pop" style="--d:.30s;--bt:4.1s;"><span class="tamn-bub">🎬 PARIS • PHIM C2</span></span>' +
            '</span>' +
          '</div>' +
          (ctaHtml ? '<div class="astryx-hstack" data-gap="2" data-wrap="wrap">' + ctaHtml + '</div>' : '') +
        '</div>' +
        '<div class="tamn-bp-stub">' +
          '<div class="astryx-hstack" data-gap="3">' +
            avatarSlot +
            '<div class="astryx-vstack" data-gap="0" style="min-inline-size:0;flex:1;">' +
              '<div class="astryx-heading" data-level="3" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + userName + '</div>' +
              '<div class="astryx-hstack" data-gap="1.5" data-wrap="wrap">' +
                '<span class="astryx-text" data-type="code" data-color="secondary" style="font-size:11px;">' + callsign + '</span>' +
                planHtml +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="tamn-bp-stats">' +
            '<div class="tamn-bp-stat">' +
              '<span class="astryx-text" data-type="supporting" data-color="secondary">Streak</span>' +
              '<strong class="astryx-heading astryx-tabular" data-level="3">' + streak + '</strong>' +
            '</div>' +
            '<div class="tamn-bp-stat">' +
              '<span class="astryx-text" data-type="supporting" data-color="secondary">Xu / XP</span>' +
              '<strong class="astryx-heading astryx-tabular" data-level="3">' + coins + '</strong>' +
            '</div>' +
            '<div class="tamn-bp-stat">' +
              '<span class="astryx-text" data-type="supporting" data-color="secondary">Điểm Top</span>' +
              '<strong class="astryx-heading astryx-tabular" data-level="3">' + grindPts + '</strong>' +
            '</div>' +
          '</div>' +
          progressHtml +
          (o.footerHtml ? '<div>' + o.footerHtml + '</div>' : '') +
        '</div>' +
      '</section>'
    );
  }

  function travelRibbonHtml(items) {
    var list = Array.isArray(items) && items.length ? items : [
      '✈️ CHUYẾN BAY HỌC TẬP A1 → C2',
      '🛂 PASSPORT 56.816 TỪ VỰNG',
      '🎬 16 PHIM ĐIỆN ẢNH CEFR',
      '🎙️ SPEAKING AI SIÊU TỐC',
      '📝 124 ĐỀ IELTS · SAT · TOEIC · THPT',
      '👑 ĐUA TOP NHẬN GÓI ULTRA MIỄN PHÍ'
    ];
    var spans = list.map(function (t) { return '<span>' + escHtml(t) + '</span>'; }).join('');
    return (
      '<div class="tamn-travel-ribbon-wrap" aria-hidden="true">' +
        '<div class="tamn-travel-ribbon">' +
          '<div class="tamn-travel-ribbon__track">' + spans + spans + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function flightStepperHtml(opts) {
    var o = opts || {};
    var steps = Array.isArray(o.steps) ? o.steps : [];
    var activeIdx = Number(o.activeIndex);
    if (!Number.isFinite(activeIdx)) activeIdx = 0;
    var clickFn = safeHandlerExpr(o.onStepClick);
    var label = escHtml(o.label || 'Lộ trình bay');
    var density = escHtml(o.density || 'balanced');

    var cloudDot = '<svg viewBox="0 0 20 14" width="16" height="12" fill="none" aria-hidden="true">' +
      '<path d="M4 12h11.5a3 3 0 0 0 .2-6 4.2 4.2 0 0 0-8-1.1A3.2 3.2 0 0 0 4 12Z" fill="currentColor" opacity="0.82"/>' +
      '</svg>';

    var items = [];
    for (var i = 0; i < steps.length; i += 1) {
      var st = steps[i];
      var text = typeof st === 'string' ? st : (st && (st.label || st.title || ('Chặng ' + (i + 1)))) || ('Chặng ' + (i + 1));
      var isActive = i === activeIdx;
      var isDone = i < activeIdx || Boolean(st && st.done);
      var stateAttr = isActive ? 'active' : isDone ? 'done' : 'upcoming';
      var currentAttr = isActive ? ' aria-current="step"' : '';
      var ico = isActive ? '<span style="display:inline-flex;inline-size:16px;block-size:16px;">' + planeSvg('badge') + '</span>' : cloudDot;
      var node = clickFn
        ? '<button type="button" class="tamn-step-node" onclick="' + clickFn + '(' + i + ')">' + ico + '<span>' + escHtml(text) + '</span></button>'
        : '<span class="tamn-step-node">' + ico + '<span>' + escHtml(text) + '</span></span>';
      var conn = i < steps.length - 1 ? '<span class="tamn-step-runway" aria-hidden="true"></span>' : '';
      items.push('<li class="tamn-step-item" data-step-state="' + stateAttr + '"' + currentAttr + '>' + node + conn + '</li>');
    }

    return (
      '<ol class="astryx-stepper tamn-flight-stepper" data-density="' + density + '" aria-label="' + label + '">' +
        items.join('') +
      '</ol>'
    );
  }

  function radarVisualizerMarkup(opts) {
    var o = opts || {};
    var canvasId = escHtml(o.canvasId || 'sp-voice-canvas');
    var width = Number(o.width) || 560;
    var height = Number(o.height) || 44;
    var showRings = o.showRings !== false;
    var statusHtml = o.statusId || o.statusText
      ? '<div' + (o.statusId ? ' id="' + escHtml(o.statusId) + '"' : '') + ' class="tamn-radar-status">' + escHtml(o.statusText || '') + '</div>'
      : '';
    var ringsHtml = showRings
      ? '<svg class="tamn-radar-rings" viewBox="0 0 560 56" preserveAspectRatio="none" fill="none" aria-hidden="true">' +
          '<path d="M0 28 H560" stroke="var(--color-accent)" stroke-width="1" stroke-dasharray="4 6"/>' +
          '<ellipse cx="280" cy="56" rx="220" ry="42" stroke="var(--color-accent)" stroke-width="1"/>' +
          '<ellipse cx="280" cy="56" rx="120" ry="26" stroke="var(--color-info)" stroke-width="1"/>' +
        '</svg>'
      : '';

    return (
      '<div class="tamn-radar-box">' +
        ringsHtml +
        '<canvas id="' + canvasId + '" class="sp-voice-bars tamn-radar-canvas" width="' + width + '" height="' + height + '"></canvas>' +
        statusHtml +
      '</div>'
    );
  }

  function emptyStateFlightHtml(opts) {
    var o = opts || {};
    var title = escHtml(o.title || 'Chưa có chuyến bay nào');
    var subtitle = o.subtitle ? '<p class="astryx-text" data-color="secondary" style="max-inline-size:44ch;">' + escHtml(o.subtitle) + '</p>' : '';
    var actionHtml = o.actionHtml ? '<div style="margin-block-start:var(--spacing-2);">' + o.actionHtml + '</div>' : '';
    var variant = o.variant || 'paper';

    return (
      '<div class="tamn-empty-flight">' +
        '<div class="tamn-empty-flight__art" aria-hidden="true">' +
          cloudSvg('cluster', 'tamn-empty-cloud') +
          planeSvg(variant, 'tamn-empty-plane') +
        '</div>' +
        '<h3 class="astryx-heading" data-level="3">' + title + '</h3>' +
        subtitle +
        actionHtml +
      '</div>'
    );
  }

  /* === 4. Focus Mode, Sky Mount & Desktop SideNav Collapse === */
  function setFocusMode(active) {
    if (document.body) {
      document.body.classList.toggle('tamn-focus-mode', Boolean(active));
    }
  }

  function applySideNavCollapse(collapsed) {
    var drawer = document.getElementById('nav-drawer');
    var btn = document.getElementById('sidenav-collapse-btn');
    if (drawer) {
      if (collapsed) drawer.setAttribute('data-rail-collapsed', 'true');
      else drawer.removeAttribute('data-rail-collapsed');
    }
    if (btn) {
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      btn.setAttribute('aria-label', collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng');
      btn.setAttribute('title', collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng');
      btn.textContent = collapsed ? '»' : '«';
    }
  }

  function toggleSideNavCollapse(forceState) {
    var drawer = document.getElementById('nav-drawer');
    var isCurrentlyCollapsed = drawer ? drawer.getAttribute('data-rail-collapsed') === 'true' : false;
    var next = typeof forceState === 'boolean' ? forceState : !isCurrentlyCollapsed;
    applySideNavCollapse(next);
    try {
      localStorage.setItem(RAIL_KEY, next ? '1' : '0');
    } catch (e) {}
    return next;
  }

  function mountSkyBackdrop() {
    if (!document.body) return;
    var existing = document.getElementById('tamn-sky-backdrop');
    if (existing) {
      existing.classList.add('tamn-sky-backdrop');
      existing.setAttribute('aria-hidden', 'true');
      existing.innerHTML = cloudBackdropLayersHtml();
    } else {
      document.body.insertAdjacentHTML('afterbegin', cloudBackdropHtml());
    }
  }

  /* === 5. Interactive Travel FX Engine === */
  var TRAVEL_SKIN_KEY = 'tamn_travel_skin_v23';
  var TRAVEL_SKINS = [
    { id: 'sky', name: 'Bầu Trời Xanh', grad: 'radial-gradient(circle at 30% 30%, #BAE6FD, #0284C7 58%, #075985)' },
    { id: 'sun', name: 'Bình Minh Vàng', grad: 'radial-gradient(circle at 30% 30%, #FFF3B0, #FFC132 55%, #FF8A00)' },
    { id: 'ocean', name: 'Đại Dương Xanh', grad: 'radial-gradient(circle at 30% 30%, #B8F4FF, #00B8D9 55%, #0284C7)' },
    { id: 'sunset', name: 'Hoàng Hôn Đỏ', grad: 'radial-gradient(circle at 30% 30%, #FFD1A8, #FF5A3C 55%, #E11D48)' },
    { id: 'mint', name: 'Đảo Ngọc Mint', grad: 'radial-gradient(circle at 30% 30%, #D1FAE5, #22D38A 55%, #0D9488)' }
  ];
  var _fxInited = false;
  var _fxLayer = null;
  var _fxLive = 0;
  var _flbxEl = null;
  var _hubSetFn = function () {};

  function getSavedTravelSkin() {
    try {
      var s = localStorage.getItem(TRAVEL_SKIN_KEY);
      if (s && TRAVEL_SKINS.some(function (k) { return k.id === s; })) return s;
    } catch (e) {}
    return 'sky';
  }

  function setTravelSkin(skinId, save) {
    var ok = TRAVEL_SKINS.some(function (k) { return k.id === skinId; }) ? skinId : 'sky';
    document.documentElement.setAttribute('data-travel-skin', ok);
    if (save) {
      try { localStorage.setItem(TRAVEL_SKIN_KEY, ok); } catch (e) {}
    }
    var btns = document.querySelectorAll('#tamn-skin-dock .tamn-sk');
    for (var i = 0; i < btns.length; i += 1) {
      btns[i].classList.toggle('on', btns[i].getAttribute('data-skin') === ok);
    }
    return ok;
  }

  function isMotionReducedNow() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    } catch (e) {}
    return Boolean(document.body && (document.body.classList.contains('reduce-motion') || document.body.classList.contains('tamn-focus-mode')));
  }

  function burstTravelParticles(x, y) {
    if (isMotionReducedNow() || typeof Element === 'undefined' || !Element.prototype.animate || _fxLive > 36) return;
    if (!document.body) return;
    if (!_fxLayer || !_fxLayer.isConnected) {
      _fxLayer = document.getElementById('tamn-fx-layer');
      if (!_fxLayer) {
        _fxLayer = document.createElement('div');
        _fxLayer.id = 'tamn-fx-layer';
        _fxLayer.setAttribute('aria-hidden', 'true');
        _fxLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:97;overflow:hidden;';
        document.body.appendChild(_fxLayer);
      }
    }
    var ring = document.createElement('i');
    ring.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:2.5px solid var(--tamn-vua-a1,#38BDF8);box-sizing:border-box;';
    _fxLayer.appendChild(ring);
    ring.animate(
      [{ transform: 'scale(.3)', opacity: 0.9 }, { transform: 'scale(4)', opacity: 0 }],
      { duration: 500, easing: 'cubic-bezier(.16,1,.3,1)' }
    ).onfinish = function () { ring.remove(); };

    var glyphs = (typeof window.getSeasonBurstGlyphsV24 === 'function' && window.getSeasonBurstGlyphsV24()) || ['✈️', '☁️', '🛂', '🧳', '🌍', '🎫', '🧭', '⭐'];
    var count = 6;
    for (var i = 0; i < count; i += 1) {
      (function () {
        var isPlaneSvg = Math.random() < 0.35;
        var el = document.createElement('span');
        var size = isPlaneSvg ? 18 + Math.random() * 8 : 16 + Math.random() * 10;
        if (isPlaneSvg) {
          el.innerHTML = planeSvg('badge');
          el.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:' + size + 'px;height:' + size + 'px;color:var(--tamn-vua-a1,#38BDF8);margin:' + (-size / 2) + 'px 0 0 ' + (-size / 2) + 'px;will-change:transform,opacity;';
        } else {
          el.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
          el.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;font-size:' + size + 'px;line-height:1;margin:' + (-size / 2) + 'px 0 0 ' + (-size / 2) + 'px;will-change:transform,opacity;';
        }
        _fxLayer.appendChild(el);
        _fxLive += 1;
        var ang = (-165 + Math.random() * 150) * Math.PI / 180;
        var dist = 55 + Math.random() * 90;
        var dx = Math.cos(ang) * dist;
        var dy = Math.sin(ang) * dist;
        var rot = -60 + Math.random() * 120;
        var fall = 75 + Math.random() * 110;
        var dur = 750 + Math.random() * 450;
        var anim = el.animate([
          { transform: 'translate(0,0) scale(.25) rotate(0deg)', opacity: 0 },
          { transform: 'translate(' + (dx * 0.55) + 'px,' + (dy * 0.55) + 'px) scale(1.12) rotate(' + (rot * 0.5) + 'deg)', opacity: 1, offset: 0.25 },
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1) rotate(' + rot + 'deg)', opacity: 1, offset: 0.55 },
          { transform: 'translate(' + (dx * 1.15) + 'px,' + (dy + fall) + 'px) scale(.6) rotate(' + (rot * 1.4) + 'deg)', opacity: 0 }
        ], { duration: dur, easing: 'cubic-bezier(.2,.7,.3,1)' });
        anim.onfinish = function () { el.remove(); _fxLive = Math.max(0, _fxLive - 1); };
      })();
    }
  }

  function closeTravelPostcardLightbox() {
    if (_flbxEl) _flbxEl.hidden = true;
  }

  function openTravelPostcardLightbox(fl) {
    if (!fl || !document.body) return;
    if (!_flbxEl) {
      _flbxEl = document.getElementById('tamn-flbx');
      if (!_flbxEl) {
        _flbxEl = document.createElement('div');
        _flbxEl.id = 'tamn-flbx';
        _flbxEl.className = 'tamn-flbx';
        _flbxEl.setAttribute('role', 'dialog');
        _flbxEl.setAttribute('aria-modal', 'true');
        _flbxEl.setAttribute('aria-label', 'Chi tiết chặng bay');
        _flbxEl.hidden = true;
        _flbxEl.innerHTML =
          '<div class="tamn-flbx-bg" data-flbx-close></div>' +
          '<div class="tamn-flbx-card">' +
            '<button type="button" class="tamn-flbx-x" data-flbx-close aria-label="Đóng">✕</button>' +
            '<div class="tamn-kicker" style="margin-bottom:8px;">CHẶNG BAY QUỐC TẾ • BOARDING STAMP</div>' +
            '<div id="tamn-flbx-title" style="font-size:20px;font-weight:900;margin-bottom:8px;"></div>' +
            '<p id="tamn-flbx-sub" style="font-size:13.5px;line-height:1.5;color:var(--color-text-secondary);margin-bottom:16px;"></p>' +
            '<div class="astryx-hstack" data-gap="2" style="justify-content:center;">' +
              '<button type="button" id="tamn-flbx-go" class="astryx-button tamn-btn-3d" data-variant="primary" data-size="md">✈️ Cất cánh ngay</button>' +
              '<button type="button" class="astryx-button" data-variant="secondary" data-size="md" data-flbx-close>Đóng</button>' +
            '</div>' +
          '</div>';
        document.body.appendChild(_flbxEl);
        _flbxEl.addEventListener('click', function (e) {
          if (e.target && e.target.closest && e.target.closest('[data-flbx-close]')) closeTravelPostcardLightbox();
        });
      }
    }
    var title = fl.getAttribute('data-fl-title') || 'CHẶNG BAY HỌC TẬP';
    var sub = fl.getAttribute('data-fl-sub') || 'Khám phá lộ trình luyện thi chuẩn quốc tế.';
    var route = fl.getAttribute('data-fl-route') || 'exams';
    var tEl = document.getElementById('tamn-flbx-title');
    var sEl = document.getElementById('tamn-flbx-sub');
    var gEl = document.getElementById('tamn-flbx-go');
    if (tEl) tEl.textContent = title;
    if (sEl) sEl.textContent = sub;
    if (gEl) {
      gEl.onclick = function () {
        closeTravelPostcardLightbox();
        if (typeof window.go === 'function') window.go(route);
      };
    }
    _flbxEl.hidden = false;
    var card = _flbxEl.querySelector('.tamn-flbx-card');
    if (card && !isMotionReducedNow() && card.animate) {
      card.animate(
        [{ transform: 'scale(.78) translateY(20px)', opacity: 0 }, { transform: 'scale(1.03) translateY(0)', opacity: 1, offset: 0.72 }, { transform: 'none', opacity: 1 }],
        { duration: 380, easing: 'cubic-bezier(.2,.9,.25,1.12)' }
      );
    }
  }

  function initTravelVuaEffects() {
    if (!document.body) return;

    /* 1. Top scroll progress bar (#tamn-scroll-prog) */
    var prog = document.getElementById('tamn-scroll-prog');
    if (!prog) {
      prog = document.createElement('div');
      prog.id = 'tamn-scroll-prog';
      prog.className = 'tamn-scroll-prog';
      prog.setAttribute('aria-hidden', 'true');
      document.body.appendChild(prog);
    }

    /* 2. Bottom-left Travel Atmosphere Skin Dock (#tamn-skin-dock) */
    var dock = document.getElementById('tamn-skin-dock');
    if (!dock) {
      dock = document.createElement('div');
      dock.id = 'tamn-skin-dock';
      dock.className = 'tamn-dock';
      dock.setAttribute('aria-label', 'Chọn màu sắc hành trình');
      dock.innerHTML = TRAVEL_SKINS.map(function (sk) {
        return '<button type="button" class="tamn-sk" data-skin="' + sk.id + '" data-n="' + escHtml(sk.name) + '" style="--bgc:' + sk.grad + ';" aria-label="' + escHtml(sk.name) + '"></button>';
      }).join('');
      document.body.appendChild(dock);
      dock.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('.tamn-sk') : null;
        if (!b) return;
        if (!dock.classList.contains('open')) {
          dock.classList.add('open');
          return;
        }
        setTravelSkin(b.getAttribute('data-skin'), true);
        dock.classList.remove('open');
      });
    }
    setTravelSkin(getSavedTravelSkin(), false);

    /* 3. Bottom-right Radial Fan Travel Control Tower Hub (#tamn-travel-hub) */
    var hub = document.getElementById('tamn-travel-hub');
    var hubBg = document.getElementById('tamn-travel-hub-bg');
    if (!hub) {
      hub = document.createElement('div');
      hub.id = 'tamn-travel-hub';
      hub.className = 'tamn-hub';
      hub.setAttribute('aria-label', 'Tháp điều khiển bay nhanh');
      hub.innerHTML = '<button type="button" class="tamn-hub-main" id="tamn-hub-main" aria-label="Mở tháp điều khiển du lịch" aria-expanded="false"><span class="tamn-hub-main__ico" aria-hidden="true">✈️</span></button>';
      document.body.appendChild(hub);

      if (!hubBg) {
        hubBg = document.createElement('div');
        hubBg.id = 'tamn-travel-hub-bg';
        hubBg.className = 'tamn-hub-bg';
        hubBg.setAttribute('aria-hidden', 'true');
        document.body.appendChild(hubBg);
      }

      var hubMain = document.getElementById('tamn-hub-main');
      var shortcuts = [
        { ring: 1, ang: 192, ico: '📝', lbl: 'Thi thử', c: '#0284c7', act: 'go:exams' },
        { ring: 1, ang: 226, ico: '🎬', lbl: 'Rạp Phim', c: '#0d9488', act: 'go:listening' },
        { ring: 1, ang: 260, ico: '🗣️', lbl: 'Nói AI', c: '#0064e0', act: 'go:speaking' },
        { ring: 2, ang: 184, ico: '🛫', lbl: 'Từ vựng', c: '#16a34a', act: 'go:vocab' },
        { ring: 2, ang: 204, ico: '🕹️', lbl: '24 Game', c: '#f59e0b', act: 'go:games' },
        { ring: 2, ang: 224, ico: '🏆', lbl: 'BXH Top', c: '#ea580c', act: 'go:leaderboard' },
        { ring: 2, ang: 244, ico: '🎨', lbl: 'Sắc trời', c: '#0284c7', act: 'skin' },
        { ring: 2, ang: 264, ico: '💬', lbl: 'Zalo AD', c: '#0068ff', act: 'zalo' }
      ];

      function layoutHub() {
        var cs = getComputedStyle(hub);
        var r1 = parseFloat(cs.getPropertyValue('--r1')) || 112;
        var r2 = parseFloat(cs.getPropertyValue('--r2')) || 198;
        var items = hub.querySelectorAll('.tamn-hi');
        for (var i = 0; i < items.length; i += 1) {
          var d = shortcuts[i];
          if (!d) continue;
          var r = d.ring === 1 ? r1 : r2;
          var rad = d.ang * Math.PI / 180;
          items[i].style.setProperty('--x', (r * Math.cos(rad)).toFixed(1) + 'px');
          items[i].style.setProperty('--y', (r * Math.sin(rad)).toFixed(1) + 'px');
        }
      }

      shortcuts.forEach(function (d, idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'tamn-hi';
        b.style.setProperty('--hc', d.c);
        b.style.setProperty('--dl', (idx * 0.03) + 's');
        b.setAttribute('aria-label', d.lbl);
        b.innerHTML = '<span class="tamn-hi-b">' + d.ico + '</span><small>' + escHtml(d.lbl) + '</small>';
        b.addEventListener('click', function () {
          if (d.act.indexOf('go:') === 0) {
            _hubSetFn(false);
            if (typeof window.go === 'function') window.go(d.act.slice(3));
          } else if (d.act === 'skin') {
            var cur = document.documentElement.getAttribute('data-travel-skin') || 'sky';
            var curIdx = 0;
            TRAVEL_SKINS.forEach(function (sk, k) { if (sk.id === cur) curIdx = k; });
            var next = TRAVEL_SKINS[(curIdx + 1) % TRAVEL_SKINS.length];
            setTravelSkin(next.id, true);
            var sm = b.querySelector('small');
            if (sm) sm.textContent = next.name;
          } else if (d.act === 'zalo') {
            _hubSetFn(false);
            if (typeof window.openZaloModal === 'function') window.openZaloModal();
          }
        });
        hub.appendChild(b);
      });

      _hubSetFn = function (on) {
        hub.classList.toggle('open', Boolean(on));
        document.body.classList.toggle('tamn-hub-open', Boolean(on));
        if (hubMain) hubMain.setAttribute('aria-expanded', on ? 'true' : 'false');
      };

      layoutHub();
      window.addEventListener('resize', layoutHub, { passive: true });
      if (hubMain) hubMain.addEventListener('click', function () { _hubSetFn(!hub.classList.contains('open')); });
      if (hubBg) hubBg.addEventListener('click', function () { _hubSetFn(false); });
    }

    if (_fxInited) return;
    _fxInited = true;

    /* 4. Global Delegated Listeners (Bubble phase only: 3D tilt, scroll prog, particle burst, postcard FLIP) */
    var sRaf = 0;
    function updateScrollEffects() {
      sRaf = 0;
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      var max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      var pEl = document.getElementById('tamn-scroll-prog');
      if (pEl) pEl.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max).toFixed(4) : '0') + ')';
      var heroStage = document.querySelector('.tamn-bp-stage');
      if (heroStage) {
        var h = heroStage.offsetHeight || 360;
        if (y < h * 1.4) {
          heroStage.style.setProperty('--sy', y.toFixed(1));
          heroStage.style.setProperty('--p', Math.min(1, y / Math.max(120, h)).toFixed(4));
        }
      }
    }
    window.addEventListener('scroll', function () {
      if (!sRaf) sRaf = requestAnimationFrame(updateScrollEffects);
    }, { passive: true });

    document.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      if (isMotionReducedNow()) return;
      var heroStage = document.querySelector('.tamn-bp-stage');
      if (heroStage && window.innerHeight > 0 && window.innerWidth > 0) {
        heroStage.style.setProperty('--mx', (((e.clientX / window.innerWidth) - 0.5) * 2).toFixed(3));
        heroStage.style.setProperty('--my', (((e.clientY / window.innerHeight) - 0.5) * 2).toFixed(3));
      }
      var card = e.target && e.target.closest ? e.target.closest('.tamn-t3, .travel-card') : null;
      if (!card) return;
      var r = card.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var x = (e.clientX - r.left) / r.width;
      var y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--ry', ((x - 0.5) * 10).toFixed(2) + 'deg');
      card.style.setProperty('--rx', ((0.5 - y) * 8).toFixed(2) + 'deg');
      card.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      card.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    }, { passive: true });

    document.addEventListener('pointerout', function (e) {
      var card = e.target && e.target.closest ? e.target.closest('.tamn-t3, .travel-card') : null;
      if (card && (!e.relatedTarget || !card.contains(e.relatedTarget))) {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      }
    });

    document.addEventListener('click', function (e) {
      var tgt = e.target;
      var dockEl = document.getElementById('tamn-skin-dock');
      if (dockEl && (!tgt || !tgt.closest || !tgt.closest('#tamn-skin-dock'))) {
        dockEl.classList.remove('open');
      }
      var fl = tgt && tgt.closest ? tgt.closest('.tamn-fl') : null;
      if (fl) {
        e.preventDefault();
        openTravelPostcardLightbox(fl);
      }
      if (!e.isTrusted && !e.clientX && !e.clientY) return;
      if (e.detail === 0 && !e.clientX && !e.clientY) return;
      if (tgt && tgt.closest && tgt.closest('input,textarea,select,[contenteditable="true"],dialog,#auth-modal,#tamn-sys-gate-v20,#tamn-flbx')) return;
      burstTravelParticles(e.clientX, e.clientY);
    });

    document.addEventListener('keydown', function (e) {
      if (window.isImeKeyEvent(e)) return;
      if (e.key === 'Escape') {
        _hubSetFn(false);
        closeTravelPostcardLightbox();
      } else if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.closest) {
        var fl = e.target.closest('.tamn-fl');
        if (fl) {
          e.preventDefault();
          openTravelPostcardLightbox(fl);
        }
      }
    });
  }

  window.TamnAviation = {
    version: '23.0',
    cloudSvg: cloudSvg,
    planeSvg: planeSvg,
    cloudBackdropHtml: cloudBackdropHtml,
    skyHeaderHtml: skyHeaderHtml,
    flightHeroPassHtml: flightHeroPassHtml,
    travelRibbonHtml: travelRibbonHtml,
    jetProgressHtml: jetProgressHtml,
    flightStepperHtml: flightStepperHtml,
    radarVisualizerMarkup: radarVisualizerMarkup,
    emptyStateFlightHtml: emptyStateFlightHtml,
    setFocusMode: setFocusMode,
    toggleSideNavCollapse: toggleSideNavCollapse,
    cycleThemeMode: function () { return window.cycleTamnThemeMode(); },
    mountSkyBackdrop: mountSkyBackdrop,
    syncThemeUi: function () { syncThemeControls(window.getTamnThemeMode()); }
  };

  window.TamnTravelFx = {
    burst: burstTravelParticles,
    setSkin: setTravelSkin,
    openHub: function (on) { _hubSetFn(on); },
    openPostcard: openTravelPostcardLightbox
  };

  /* === 6. Safe Shell Hydration (Zero Capture Interference, Zero Synthetic Clicks) === */
  function hydrateShell() {
    mountSkyBackdrop();
    initTravelVuaEffects();

    var curMode = window.getTamnThemeMode();
    var root = document.documentElement;
    root.setAttribute('data-astryx-theme', 'aviation');
    if (curMode === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', curMode);
    updateThemeMeta(curMode);
    syncThemeControls(curMode);

    try {
      if (localStorage.getItem(RAIL_KEY) === '1') {
        applySideNavCollapse(true);
      } else {
        applySideNavCollapse(false);
      }
    } catch (e) {}
  }

  if (document.getElementById('tamn-sky-backdrop')) {
    hydrateShell();
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hydrateShell, { once: true });
  } else {
    hydrateShell();
  }

  /* Sync theme-color when OS preference changes in 'system' mode */
  try {
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onMediaChange = function () {
        if (window.getTamnThemeMode() === 'system') {
          updateThemeMeta('system');
        }
      };
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onMediaChange);
      else if (typeof mq.addListener === 'function') mq.addListener(onMediaChange);
    }
  } catch (e) {}

  /* === 6. Global Double-Click Instant Word Lookup & 1-Tap Save === */
  function lookupWordQuickV23(rawWord) {
    var w = String(rawWord || '').trim().replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '');
    if (!/^[A-Za-z][A-Za-z'-]{1,28}$/.test(w)) return null;
    var low = w.toLowerCase();
    var stems = [low];
    if (low.endsWith('ies') && low.length > 4) stems.push(low.slice(0, -3) + 'y');
    if (low.endsWith('es') && low.length > 4) stems.push(low.slice(0, -2));
    if (low.endsWith('s') && low.length > 3) stems.push(low.slice(0, -1));
    if (low.endsWith('ed') && low.length > 4) stems.push(low.slice(0, -2), low.slice(0, -1));
    if (low.endsWith('ing') && low.length > 5) stems.push(low.slice(0, -3), low.slice(0, -3) + 'e');

    if (typeof ALL_CURRICULUM_WORDS !== 'undefined' && Array.isArray(ALL_CURRICULUM_WORDS)) {
      for (var i = 0; i < stems.length; i++) {
        var hit = ALL_CURRICULUM_WORDS.find(function (x) {
          return x && String(x.word || '').toLowerCase() === stems[i];
        });
        if (hit) {
          return { word: hit.word || w, ipa: hit.ipa || '', pos: hit.pos || 'vocab', meaning: hit.meaning || '' };
        }
      }
    }
    if (typeof ATLAS_TOPICS !== 'undefined' && Array.isArray(ATLAS_TOPICS)) {
      for (var t = 0; t < ATLAS_TOPICS.length; t++) {
        var bank = ATLAS_TOPICS[t] && ATLAS_TOPICS[t].bank;
        if (!Array.isArray(bank)) continue;
        for (var j = 0; j < bank.length; j++) {
          var row = bank[j];
          if (row && stems.indexOf(String(row[0] || '').toLowerCase()) >= 0) {
            return { word: row[0], ipa: row[1] || '', pos: row[2] || 'vocab', meaning: row[3] || '' };
          }
        }
      }
    }
    var fallbackMeaning = (typeof simpleEnToViTranslate === 'function') ? simpleEnToViTranslate(w) : '';
    return {
      word: w,
      ipa: '',
      pos: 'vocab',
      meaning: (fallbackMeaning && fallbackMeaning.toLowerCase() !== low) ? fallbackMeaning : 'Bấm Nghe hoặc lưu để ôn tập trong Sổ từ'
    };
  }

  function closeQuickDictPopupV23() {
    var old = document.getElementById('tamn-quick-dict-pop');
    if (old && old.parentNode) old.parentNode.removeChild(old);
  }

  function saveQuickDictWordV23(word, meaning, ipa) {
    var w = String(word || '').trim();
    if (!w) return false;
    if (typeof state === 'undefined' || !state.currentUser) {
      if (typeof notify === 'function') notify('🔐 Đăng nhập để lưu từ vào Sổ từ cá nhân!');
      if (typeof openAuth === 'function') openAuth('login');
      return false;
    }
    if (!Array.isArray(state.currentUser.personalWords)) state.currentUser.personalWords = [];
    var exists = state.currentUser.personalWords.some(function (x) {
      return x && String(x.word || '').toLowerCase() === w.toLowerCase();
    });
    if (!exists) {
      state.currentUser.personalWords.unshift({
        word: w,
        ipa: ipa || '',
        pos: 'vocab',
        meaning: meaning || 'Từ vựng đã lưu',
        ex: '',
        savedAt: Date.now()
      });
      if (typeof isAdmin === 'function' && isAdmin() && typeof saveJson === 'function') {
        saveJson('tamn_admin_pwords_v1', state.currentUser.personalWords);
      }
      if (typeof saveUsers === 'function') saveUsers();
      if (typeof saveLearningProgressNow === 'function') saveLearningProgressNow();
    }
    if (typeof notify === 'function') notify('⭐ Đã lưu "' + w + '" vào Sổ từ cá nhân!');
    var btn = document.getElementById('tamn-qd-save-btn');
    if (btn) {
      btn.textContent = '✓ Đã lưu';
      btn.disabled = true;
    }
    return true;
  }

  function openQuickDictPopupV23(rawWord, x, y) {
    var info = lookupWordQuickV23(rawWord);
    if (!info) return null;
    closeQuickDictPopupV23();
    var pop = document.createElement('div');
    pop.id = 'tamn-quick-dict-pop';
    pop.role = 'dialog';
    pop.ariaLabel = 'Tra từ nhanh';
    var px = Math.max(8, Math.min((window.innerWidth || 390) - 280, (Number(x) || 120) - 120));
    var py = Math.max(12, Math.min((window.innerHeight || 700) - 170, (Number(y) || 120) + 14));
    pop.style.cssText = 'position:fixed;z-index:65;width:272px;left:' + px + 'px;top:' + py + 'px;padding:12px;border-radius:16px;background:var(--color-background-popover,#ffffff);color:var(--color-text-primary,#0f172a);border:1px solid var(--color-border-emphasized,#cbd5e1);box-shadow:0 16px 36px -12px rgba(0,0,0,0.45);font-size:12px;';
    var esc = function (s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    pop.innerHTML =
      '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:6px;">' +
        '<div style="min-width:0;">' +
          '<div style="font-weight:900;font-size:15px;line-height:1.2;">' + esc(info.word) + (info.pos ? ' <span style="font-size:10px;opacity:0.7;font-weight:700;">(' + esc(info.pos) + ')</span>' : '') + '</div>' +
          (info.ipa ? '<div style="font-family:monospace;font-size:11px;color:var(--color-text-accent,#0284c7);margin-top:2px;">' + esc(info.ipa) + '</div>' : '') +
        '</div>' +
        '<button type="button" id="tamn-qd-close-btn" aria-label="Đóng" style="border:0;background:transparent;color:inherit;font-weight:900;cursor:pointer;padding:2px 6px;border-radius:8px;">✕</button>' +
      '</div>' +
      '<div style="font-weight:600;line-height:1.45;margin-bottom:10px;opacity:0.92;">' + esc(info.meaning) + '</div>' +
      '<div style="display:flex;gap:8px;">' +
        '<button type="button" id="tamn-qd-speak-btn" style="flex:1;padding:7px 10px;border-radius:10px;border:1px solid var(--color-border-emphasized,#cbd5e1);background:var(--content,#f1f5f9);color:var(--color-text-primary,#0f172a);font-weight:800;cursor:pointer;font-size:11px;">🔊 Nghe</button>' +
        '<button type="button" id="tamn-qd-save-btn" style="flex:1;padding:7px 10px;border-radius:10px;border:0;background:#0f766e;color:#ffffff;font-weight:800;cursor:pointer;font-size:11px;">⭐ Lưu Sổ Từ</button>' +
      '</div>';
    document.body.appendChild(pop);
    document.getElementById('tamn-qd-close-btn').onclick = closeQuickDictPopupV23;
    document.getElementById('tamn-qd-speak-btn').onclick = function () {
      if (typeof speak === 'function') speak(info.word, 'en-US', 0.9);
    };
    document.getElementById('tamn-qd-save-btn').onclick = function () {
      saveQuickDictWordV23(info.word, info.meaning, info.ipa);
    };
    return info;
  }

  window.lookupWordQuickV23 = lookupWordQuickV23;
  window.openQuickDictPopupV23 = openQuickDictPopupV23;
  window.saveQuickDictWordV23 = saveQuickDictWordV23;

  if (!window._tamnQuickDictBound) {
    window._tamnQuickDictBound = true;
    document.addEventListener('dblclick', function (e) {
      var vw = document.getElementById('view');
      if (!vw || !vw.contains(e.target)) return;
      if (typeof state !== 'undefined' && state.nav === 'reading') return;
      var t = e.target;
      if (t && (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].indexOf(t.tagName) >= 0 || t.isContentEditable)) return;
      var sel = (window.getSelection && String(window.getSelection().toString() || '').trim()) || '';
      if (!sel || /\s/.test(sel)) return;
      openQuickDictPopupV23(sel, e.clientX, e.clientY);
    });
    document.addEventListener('click', function (e) {
      var pop = document.getElementById('tamn-quick-dict-pop');
      if (pop && !pop.contains(e.target)) closeQuickDictPopupV23();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeQuickDictPopupV23();
    });
  }

  /* Bubble-phase Escape closes mobile drawer safely without touching session_integrity_v20.js capture hooks */
  document.addEventListener('keydown', function (e) {
    if (window.isImeKeyEvent(e)) return;
    if (e.key === 'Escape' && window.innerWidth < 1024) {
      var drawer = document.getElementById('nav-drawer');
      if (drawer && drawer.classList.contains('drawer-open') && typeof window.closeDrawer === 'function') {
        window.closeDrawer();
      }
    }
  });
})();
